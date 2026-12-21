import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { AppError, NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { cleanMarkdown, multilineText, plainText } from "../../lib/sanitize";
import { courseCompletion } from "../progress/progress.engine";
import { ACTIVE_LESSON } from "../progress/progress.repository";
import { assertCourseStudyAccess } from "../progress/study-access";
import { gradeQuiz, quizStatus, shuffle } from "./quizzes.engine";

const idParams = z.object({ id: z.uuid("ID inválido") });
const courseQuery = z.object({ courseId: z.uuid("Curso inválido") });

const markdown = (label: string, max: number) =>
  z
    .string({ error: `${label} é obrigatório` })
    .transform(cleanMarkdown)
    .pipe(z.string().min(1, `${label} é obrigatório`).max(max, `${label} muito longo`));

const optionalMarkdown = (max: number) =>
  z
    .string()
    .transform(cleanMarkdown)
    .pipe(z.string().max(max))
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

const questionSchema = z
  .object({
    type: z.enum(["MULTIPLE_CHOICE", "TRUE_FALSE"]),
    promptMd: markdown("Enunciado", 20_000),
    explanationMd: optionalMarkdown(20_000),
    options: z
      .array(z.object({ text: markdown("Texto da alternativa", 2_000), isCorrect: z.boolean() }))
      .min(2, "Cada questão precisa de pelo menos 2 alternativas")
      .max(10, "Cada questão pode ter no máximo 10 alternativas"),
  })
  .superRefine((q, ctx) => {
    if (q.options.filter((o) => o.isCorrect).length !== 1) {
      ctx.addIssue({ code: "custom", message: "Marque exatamente uma alternativa correta em cada questão", path: ["options"] });
    }
    if (q.type === "TRUE_FALSE" && q.options.length !== 2) {
      ctx.addIssue({ code: "custom", message: "Questões de Verdadeiro ou Falso têm 2 alternativas", path: ["options"] });
    }
  });

const settingsFields = {
  title: plainText({ max: 200, label: "Título" }),
  description: multilineText({ max: 2_000, label: "Descrição" })
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
  isRequired: z.boolean().optional(),
  passPercent: z.number().int().min(0, "A nota mínima vai de 0 a 100").max(100, "A nota mínima vai de 0 a 100").optional(),
  shuffleQuestions: z.boolean().optional(),
  isPublished: z.boolean().optional(),
  lessonId: z.uuid("Aula inválida").nullable().optional(),
};

const quizSchema = z.object({
  ...settingsFields,
  questions: z.array(questionSchema).max(200, "Um questionário pode ter no máximo 200 questões"),
});
const createSchema = quizSchema.extend({ courseId: z.uuid("Curso inválido") });
const patchSchema = z.object(settingsFields).partial();
const bulkSchema = z.object({
  courseId: z.uuid("Curso inválido"),
  items: z.array(quizSchema).min(1, "Nenhum questionário para importar").max(50, "Importe no máximo 50 questionários por vez"),
});
const attemptSchema = z.object({
  answers: z.array(z.object({ questionId: z.uuid(), optionId: z.uuid() })).max(200),
});

type QuizInput = z.infer<typeof quizSchema>;

const questionsInclude = {
  questions: {
    orderBy: { orderIndex: "asc" as const },
    include: { options: { orderBy: { orderIndex: "asc" as const } } },
  },
};

const listSelect = {
  id: true,
  courseId: true,
  lessonId: true,
  title: true,
  description: true,
  isRequired: true,
  passPercent: true,
  shuffleQuestions: true,
  isPublished: true,
  orderIndex: true,
  updatedAt: true,
  lesson: { select: { id: true, title: true } },
  _count: { select: { questions: true, attempts: true } },
} as const;

function assertPublishable(isPublished: boolean | undefined, questionCount: number) {
  if (isPublished && questionCount === 0) {
    throw new AppError("Adicione pelo menos uma questão antes de publicar", 400, "EMPTY_QUIZ");
  }
}

async function assertLessonInCourse(courseId: string, lessonIds: (string | null | undefined)[]) {
  const ids = [...new Set(lessonIds.filter((id): id is string => typeof id === "string"))];
  if (ids.length === 0) return;
  const found = await prisma.lesson.count({ where: { courseId, id: { in: ids } } });
  if (found !== ids.length) throw new AppError("A aula escolhida não pertence a este curso", 400, "INVALID_LESSON");
}

const questionCreates = (questions: QuizInput["questions"]) =>
  questions.map((q, index) => ({
    type: q.type,
    promptMd: q.promptMd,
    explanationMd: q.explanationMd ?? null,
    orderIndex: index,
    options: { create: q.options.map((o, i) => ({ text: o.text, isCorrect: o.isCorrect, orderIndex: i })) },
  }));

const settingsData = (input: Partial<QuizInput>) => ({
  ...(input.title !== undefined && { title: input.title }),
  ...(input.description !== undefined && { description: input.description }),
  ...(input.isRequired !== undefined && { isRequired: input.isRequired }),
  ...(input.passPercent !== undefined && { passPercent: input.passPercent }),
  ...(input.shuffleQuestions !== undefined && { shuffleQuestions: input.shuffleQuestions }),
  ...(input.isPublished !== undefined && { isPublished: input.isPublished }),
  ...(input.lessonId !== undefined && { lessonId: input.lessonId }),
});

const toListItem = ({ _count, ...quiz }: { _count: { questions: number; attempts: number } } & Record<string, unknown>) => ({
  ...quiz,
  questionCount: _count.questions,
  attemptCount: _count.attempts,
});

async function createQuiz(courseId: string, input: QuizInput, orderIndex: number) {
  assertPublishable(input.isPublished, input.questions.length);
  return prisma.quiz.create({
    data: {
      courseId,
      orderIndex,
      title: input.title,
      description: input.description ?? null,
      isRequired: input.isRequired ?? true,
      passPercent: input.passPercent ?? 70,
      shuffleQuestions: input.shuffleQuestions ?? false,
      isPublished: input.isPublished ?? false,
      lessonId: input.lessonId ?? null,
      questions: { create: questionCreates(input.questions) },
    },
    select: { id: true },
  });
}

async function nextOrder(courseId: string) {
  const last = await prisma.quiz.aggregate({ where: { courseId }, _max: { orderIndex: true } });
  return (last._max.orderIndex ?? -1) + 1;
}

async function loadFullQuiz(id: string) {
  const quiz = await prisma.quiz.findUnique({ where: { id }, include: { ...questionsInclude, lesson: { select: { id: true, title: true } } } });
  if (!quiz) throw new NotFoundError("Questionário");
  return quiz;
}

export async function quizAdminRoutes(app: FastifyInstance) {
  app.get("/", async (request) => {
    const { courseId } = courseQuery.parse(request.query);
    const quizzes = await prisma.quiz.findMany({ where: { courseId }, orderBy: { orderIndex: "asc" }, select: listSelect });
    return { quizzes: quizzes.map(toListItem) };
  });

  app.get("/:id", async (request) => loadFullQuiz(idParams.parse(request.params).id));

  app.post("/", async (request, reply) => {
    const input = createSchema.parse(request.body);
    const course = await prisma.course.findUnique({ where: { id: input.courseId }, select: { id: true } });
    if (!course) throw new NotFoundError("Curso");
    await assertLessonInCourse(course.id, [input.lessonId]);
    const created = await createQuiz(course.id, input, await nextOrder(course.id));
    return reply.status(201).send(await loadFullQuiz(created.id));
  });

  app.post("/bulk", async (request, reply) => {
    const input = bulkSchema.parse(request.body);
    const course = await prisma.course.findUnique({ where: { id: input.courseId }, select: { id: true } });
    if (!course) throw new NotFoundError("Curso");
    await assertLessonInCourse(course.id, input.items.map((i) => i.lessonId));
    input.items.forEach((item) => assertPublishable(item.isPublished, item.questions.length));
    const start = await nextOrder(course.id);
    await prisma.$transaction(async (tx) => {
      for (const [index, item] of input.items.entries()) {
        await tx.quiz.create({
          data: {
            courseId: course.id,
            orderIndex: start + index,
            title: item.title,
            description: item.description ?? null,
            isRequired: item.isRequired ?? true,
            passPercent: item.passPercent ?? 70,
            shuffleQuestions: item.shuffleQuestions ?? false,
            isPublished: item.isPublished ?? false,
            lessonId: item.lessonId ?? null,
            questions: { create: questionCreates(item.questions) },
          },
        });
      }
    });
    return reply.status(201).send({
      created: input.items.length,
      questions: input.items.reduce((n, i) => n + i.questions.length, 0),
    });
  });

  app.put("/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const input = quizSchema.parse(request.body);
    const current = await prisma.quiz.findUnique({ where: { id }, select: { courseId: true } });
    if (!current) throw new NotFoundError("Questionário");
    await assertLessonInCourse(current.courseId, [input.lessonId]);
    assertPublishable(input.isPublished, input.questions.length);
    await prisma.$transaction([
      prisma.quizQuestion.deleteMany({ where: { quizId: id } }),
      prisma.quiz.update({
        where: { id },
        data: { ...settingsData(input), questions: { create: questionCreates(input.questions) } },
      }),
    ]);
    return loadFullQuiz(id);
  });

  app.patch("/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const input = patchSchema.parse(request.body);
    const current = await prisma.quiz.findUnique({
      where: { id },
      select: { courseId: true, _count: { select: { questions: true } } },
    });
    if (!current) throw new NotFoundError("Questionário");
    await assertLessonInCourse(current.courseId, [input.lessonId]);
    assertPublishable(input.isPublished, current._count.questions);
    const quiz = await prisma.quiz.update({ where: { id }, data: settingsData(input), select: listSelect });
    return toListItem(quiz);
  });

  app.delete("/:id", async (request, reply) => {
    const { id } = idParams.parse(request.params);
    const current = await prisma.quiz.findUnique({ where: { id }, select: { id: true } });
    if (!current) throw new NotFoundError("Questionário");
    await prisma.quiz.delete({ where: { id } });
    return reply.status(204).send();
  });
}

const attemptSummary = { id: true, scorePercent: true, correctCount: true, totalCount: true, passed: true, createdAt: true } as const;

export async function quizLearnRoutes(app: FastifyInstance) {
  app.get("/courses/:id/quizzes", async (request) => {
    const { id } = idParams.parse(request.params);
    const userId = request.user.sub;
    await assertCourseStudyAccess(id, userId);
    const quizzes = await prisma.quiz.findMany({
      where: { courseId: id, isPublished: true },
      orderBy: { orderIndex: "asc" },
      select: {
        id: true,
        title: true,
        description: true,
        isRequired: true,
        passPercent: true,
        lesson: { select: { id: true, title: true } },
        _count: { select: { questions: true } },
        attempts: { where: { userId }, orderBy: { createdAt: "desc" }, select: attemptSummary },
      },
    });
    return {
      quizzes: quizzes.map(({ _count, attempts, ...quiz }) => ({
        ...quiz,
        questionCount: _count.questions,
        status: quizStatus(attempts),
        bestScore: attempts.length ? Math.max(...attempts.map((a) => a.scorePercent)) : null,
        attempts,
      })),
    };
  });

  app.get("/quizzes/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const userId = request.user.sub;
    const quiz = await prisma.quiz.findFirst({ where: { id, isPublished: true }, include: questionsInclude });
    if (!quiz) throw new NotFoundError("Questionário");
    await assertCourseStudyAccess(quiz.courseId, userId);
    const questions = quiz.questions.map((q) => ({
      id: q.id,
      type: q.type,
      promptMd: q.promptMd,
      options: q.options.map((o) => ({ id: o.id, text: o.text })),
    }));
    return {
      id: quiz.id,
      courseId: quiz.courseId,
      title: quiz.title,
      description: quiz.description,
      isRequired: quiz.isRequired,
      passPercent: quiz.passPercent,
      questions: quiz.shuffleQuestions ? shuffle(questions) : questions,
    };
  });

  app.post("/quizzes/:id/attempts", async (request, reply) => {
    const { id } = idParams.parse(request.params);
    const { answers } = attemptSchema.parse(request.body);
    const userId = request.user.sub;
    const quiz = await prisma.quiz.findFirst({ where: { id, isPublished: true }, include: questionsInclude });
    if (!quiz) throw new NotFoundError("Questionário");
    const access = await assertCourseStudyAccess(quiz.courseId, userId);

    const answerMap = new Map(answers.map((a) => [a.questionId, a.optionId]));
    const graded = gradeQuiz(quiz.questions, answerMap, quiz.passPercent);
    const attempt = await prisma.quizAttempt.create({
      data: {
        quizId: quiz.id,
        userId,
        scorePercent: graded.scorePercent,
        correctCount: graded.correctCount,
        totalCount: graded.totalCount,
        passed: graded.passed,
        answers: graded.results.map((r) => ({ questionId: r.questionId, optionId: r.selectedOptionId })),
      },
      select: attemptSummary,
    });

    const lessons = await prisma.lesson.findMany({
      where: { courseId: quiz.courseId, ...ACTIVE_LESSON },
      select: { id: true },
    });
    const lessonIds = lessons.map((l) => l.id);
    const requirement = {
      requiredIds: access.quizzes.requiredIds,
      passed: graded.passed ? new Set([...access.quizzes.passed, quiz.id]) : access.quizzes.passed,
    };
    const done = access.done;

    const byId = new Map(graded.results.map((r) => [r.questionId, r]));
    return reply.status(201).send({
      attempt,
      passPercent: quiz.passPercent,
      course: { id: quiz.courseId, ...courseCompletion(lessonIds, done, requirement) },
      review: quiz.questions.map((q) => {
        const result = byId.get(q.id);
        return {
          id: q.id,
          type: q.type,
          promptMd: q.promptMd,
          explanationMd: q.explanationMd,
          options: q.options.map((o) => ({ id: o.id, text: o.text, isCorrect: o.isCorrect })),
          selectedOptionId: result?.selectedOptionId ?? null,
          isCorrect: result?.isCorrect ?? false,
        };
      }),
    });
  });
}
