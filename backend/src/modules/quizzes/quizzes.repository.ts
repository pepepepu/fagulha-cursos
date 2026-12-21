import type { Prisma } from "../../generated/prisma/client";
import { AppError, NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import type { QuizInput } from "./quizzes.schemas";

const DEFAULTS = { isRequired: true, passPercent: 70, shuffleQuestions: false, isPublished: false } as const;

export const questionsInclude = {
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
} as const satisfies Prisma.QuizSelect;

const toListItem = ({ _count, ...quiz }: Prisma.QuizGetPayload<{ select: typeof listSelect }>) => ({
  ...quiz,
  questionCount: _count.questions,
  attemptCount: _count.attempts,
});

const questionCreates = (questions: QuizInput["questions"]) =>
  questions.map((question, orderIndex) => ({
    type: question.type,
    promptMd: question.promptMd,
    explanationMd: question.explanationMd ?? null,
    orderIndex,
    options: {
      create: question.options.map((option, index) => ({
        text: option.text,
        isCorrect: option.isCorrect,
        orderIndex: index,
      })),
    },
  }));

type ComparableQuestion = Pick<QuizInput["questions"][number], "type" | "promptMd" | "explanationMd" | "options">;

const fingerprint = (questions: ComparableQuestion[]) =>
  JSON.stringify(
    questions.map((q) => [q.type, q.promptMd, q.explanationMd ?? null, q.options.map((o) => [o.text, o.isCorrect])]),
  );

export function assertPublishable(isPublished: boolean | undefined, questionCount: number) {
  if (isPublished && questionCount === 0) {
    throw new AppError("Adicione pelo menos uma questão antes de publicar", 400, "EMPTY_QUIZ");
  }
}

export async function listQuizzes(courseId: string) {
  const quizzes = await prisma.quiz.findMany({ where: { courseId }, orderBy: { orderIndex: "asc" }, select: listSelect });
  return quizzes.map(toListItem);
}

export async function loadFullQuiz(id: string) {
  const quiz = await prisma.quiz.findUnique({
    where: { id },
    include: { ...questionsInclude, lesson: { select: { id: true, title: true } } },
  });
  if (!quiz) throw new NotFoundError("Questionário");
  return quiz;
}

export async function createQuizzes(courseId: string, items: QuizInput[]) {
  items.forEach((item) => assertPublishable(item.isPublished, item.questions.length));
  const last = await prisma.quiz.aggregate({ where: { courseId }, _max: { orderIndex: true } });
  const start = (last._max.orderIndex ?? -1) + 1;
  return prisma.$transaction(
    items.map(({ questions, ...settings }, index) =>
      prisma.quiz.create({
        data: { ...DEFAULTS, ...settings, courseId, orderIndex: start + index, questions: { create: questionCreates(questions) } },
        select: { id: true },
      }),
    ),
  );
}

export async function replaceQuiz(id: string, { questions, ...settings }: QuizInput) {
  const current = await loadFullQuiz(id);
  assertPublishable(settings.isPublished ?? current.isPublished, questions.length);
  const questionsChanged = fingerprint(questions) !== fingerprint(current.questions);

  await prisma.$transaction([
    ...(questionsChanged ? [prisma.quizQuestion.deleteMany({ where: { quizId: id } })] : []),
    prisma.quiz.update({
      where: { id },
      data: { ...settings, ...(questionsChanged && { questions: { create: questionCreates(questions) } }) },
    }),
  ]);
  return loadFullQuiz(id);
}

export async function patchQuiz(id: string, settings: Partial<Omit<QuizInput, "questions">>) {
  return toListItem(await prisma.quiz.update({ where: { id }, data: settings, select: listSelect }));
}
