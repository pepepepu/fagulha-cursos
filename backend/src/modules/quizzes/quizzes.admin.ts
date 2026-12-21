import type { FastifyInstance } from "fastify";
import { NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { orNotFound } from "../../lib/prisma-errors";
import { courseQuery, idParams } from "../../lib/schemas";
import { assertCourseExists, assertLessonsInCourse } from "../content/content.queries";
import { assertPublishable, createQuizzes, listQuizzes, loadFullQuiz, patchQuiz, replaceQuiz } from "./quizzes.repository";
import { quizBulkSchema, quizCreateSchema, quizPatchSchema, quizSchema } from "./quizzes.schemas";

async function findQuizMeta(id: string) {
  const quiz = await prisma.quiz.findUnique({
    where: { id },
    select: { courseId: true, _count: { select: { questions: true } } },
  });
  if (!quiz) throw new NotFoundError("Questionário");
  return { courseId: quiz.courseId, questionCount: quiz._count.questions };
}

export async function quizAdminRoutes(app: FastifyInstance) {
  app.get("/", async (request) => {
    const { courseId } = courseQuery.parse(request.query);
    return { quizzes: await listQuizzes(courseId) };
  });

  app.get("/:id", async (request) => loadFullQuiz(idParams.parse(request.params).id));

  app.post("/", async (request, reply) => {
    const { courseId, ...input } = quizCreateSchema.parse(request.body);
    await assertCourseExists(courseId);
    await assertLessonsInCourse(courseId, [input.lessonId]);
    const [created] = await createQuizzes(courseId, [input]);
    if (!created) throw new NotFoundError("Questionário");
    return reply.status(201).send(await loadFullQuiz(created.id));
  });

  app.post("/bulk", async (request, reply) => {
    const { courseId, items } = quizBulkSchema.parse(request.body);
    await assertCourseExists(courseId);
    await assertLessonsInCourse(courseId, items.map((item) => item.lessonId));
    const created = await createQuizzes(courseId, items);
    return reply.status(201).send({
      created: created.length,
      questions: items.reduce((total, item) => total + item.questions.length, 0),
    });
  });

  app.put("/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const input = quizSchema.parse(request.body);
    const { courseId } = await findQuizMeta(id);
    await assertLessonsInCourse(courseId, [input.lessonId]);
    return replaceQuiz(id, input);
  });

  app.patch("/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const input = quizPatchSchema.parse(request.body);
    const { courseId, questionCount } = await findQuizMeta(id);
    await assertLessonsInCourse(courseId, [input.lessonId]);
    assertPublishable(input.isPublished, questionCount);
    return patchQuiz(id, input);
  });

  app.delete("/:id", async (request, reply) => {
    const { id } = idParams.parse(request.params);
    await prisma.quiz.delete({ where: { id } }).catch(orNotFound("Questionário"));
    return reply.status(204).send();
  });
}
