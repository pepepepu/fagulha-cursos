import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { AppError, NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { cleanMarkdown } from "../../lib/sanitize";
import { assertCourseStudyAccess } from "../progress/study-access";
import { INITIAL_STATE, isHard, masteryLevel, schedule, statusOf, type Rating } from "./flashcards.engine";

const idParams = z.object({ id: z.uuid("ID inválido") });
const courseQuery = z.object({ courseId: z.uuid("Curso inválido") });
const side = (label: string) =>
  z
    .string({ error: `${label} é obrigatório` })
    .transform(cleanMarkdown)
    .pipe(z.string().min(1, `${label} é obrigatório`).max(20_000, `${label} muito longo`));
const cardFields = {
  front: side("Frente"),
  back: side("Verso"),
  lessonId: z.uuid("Aula inválida").nullable().optional(),
};
const createSchema = z.object({ courseId: z.uuid("Curso inválido"), ...cardFields });
const updateSchema = z.object(cardFields).partial();
const orderSchema = z.object({ courseId: z.uuid(), ids: z.array(z.uuid()).max(5000) });
const bulkSchema = z.object({
  courseId: z.uuid("Curso inválido"),
  items: z.array(z.object(cardFields)).min(1, "Nenhum card para importar").max(500, "Importe no máximo 500 cards por vez"),
});
const reviewSchema = z.object({ rating: z.enum(["AGAIN", "HARD", "GOOD", "EASY"]) });

const cardSelect = {
  id: true,
  courseId: true,
  lessonId: true,
  front: true,
  back: true,
  orderIndex: true,
  updatedAt: true,
  lesson: { select: { id: true, title: true } },
} as const;

async function assertLessonsInCourse(courseId: string, lessonIds: (string | null | undefined)[]) {
  const ids = [...new Set(lessonIds.filter((id): id is string => typeof id === "string"))];
  if (ids.length === 0) return;
  const found = await prisma.lesson.count({ where: { courseId, id: { in: ids } } });
  if (found !== ids.length) throw new AppError("A aula escolhida não pertence a este curso", 400, "INVALID_LESSON");
}

export async function flashcardAdminRoutes(app: FastifyInstance) {
  app.get("/", async (request) => {
    const { courseId } = courseQuery.parse(request.query);
    const cards = await prisma.flashcard.findMany({ where: { courseId }, orderBy: { orderIndex: "asc" }, select: cardSelect });
    return { flashcards: cards };
  });

  app.post("/", async (request, reply) => {
    const input = createSchema.parse(request.body);
    const course = await prisma.course.findUnique({ where: { id: input.courseId }, select: { id: true } });
    if (!course) throw new NotFoundError("Curso");
    await assertLessonsInCourse(course.id, [input.lessonId]);
    const last = await prisma.flashcard.aggregate({ where: { courseId: course.id }, _max: { orderIndex: true } });
    const card = await prisma.flashcard.create({
      data: {
        courseId: course.id,
        lessonId: input.lessonId ?? null,
        front: input.front,
        back: input.back,
        orderIndex: (last._max.orderIndex ?? -1) + 1,
      },
      select: cardSelect,
    });
    return reply.status(201).send(card);
  });

  app.post("/bulk", async (request, reply) => {
    const input = bulkSchema.parse(request.body);
    const course = await prisma.course.findUnique({ where: { id: input.courseId }, select: { id: true } });
    if (!course) throw new NotFoundError("Curso");
    await assertLessonsInCourse(course.id, input.items.map((i) => i.lessonId));
    const last = await prisma.flashcard.aggregate({ where: { courseId: course.id }, _max: { orderIndex: true } });
    const start = (last._max.orderIndex ?? -1) + 1;
    const result = await prisma.flashcard.createMany({
      data: input.items.map((item, index) => ({
        courseId: course.id,
        lessonId: item.lessonId ?? null,
        front: item.front,
        back: item.back,
        orderIndex: start + index,
      })),
    });
    return reply.status(201).send({ created: result.count });
  });

  app.put("/order", async (request) => {
    const { courseId, ids } = orderSchema.parse(request.body);
    const total = await prisma.flashcard.count({ where: { courseId } });
    const owned = await prisma.flashcard.count({ where: { courseId, id: { in: ids } } });
    if (total !== ids.length || owned !== ids.length || new Set(ids).size !== ids.length) {
      throw new AppError("A lista precisa conter todos os flashcards do curso", 400, "INVALID_ORDER");
    }
    await prisma.$transaction(ids.map((id, orderIndex) => prisma.flashcard.update({ where: { id }, data: { orderIndex } })));
    return { ok: true };
  });

  app.patch("/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const input = updateSchema.parse(request.body);
    const current = await prisma.flashcard.findUnique({ where: { id }, select: { courseId: true } });
    if (!current) throw new NotFoundError("Flashcard");
    await assertLessonsInCourse(current.courseId, [input.lessonId]);
    return prisma.flashcard.update({ where: { id }, data: input, select: cardSelect });
  });

  app.delete("/:id", async (request, reply) => {
    const { id } = idParams.parse(request.params);
    const current = await prisma.flashcard.findUnique({ where: { id }, select: { id: true } });
    if (!current) throw new NotFoundError("Flashcard");
    await prisma.flashcard.delete({ where: { id } });
    return reply.status(204).send();
  });
}

export async function flashcardLearnRoutes(app: FastifyInstance) {
  app.get("/courses/:id/flashcards", async (request) => {
    const { id } = idParams.parse(request.params);
    const userId = request.user.sub;
    await assertCourseStudyAccess(id, userId);
    const cards = await prisma.flashcard.findMany({
      where: { courseId: id },
      orderBy: { orderIndex: "asc" },
      select: {
        id: true,
        front: true,
        back: true,
        lesson: { select: { id: true, title: true } },
        reviews: { where: { userId }, take: 1 },
      },
    });
    const now = new Date();
    const items = cards.map(({ reviews, ...card }) => {
      const review = reviews[0] ?? null;
      return {
        ...card,
        status: statusOf(review, now),
        isHard: isHard(review),
        mastery: masteryLevel(review),
        reviewCount: review?.reviewCount ?? 0,
        dueAt: review?.dueAt ?? null,
      };
    });
    return {
      flashcards: items,
      summary: {
        total: items.length,
        reviewed: items.filter((c) => c.status !== "NEW").length,
        due: items.filter((c) => c.status === "NEW" || c.status === "DUE").length,
        hard: items.filter((c) => c.isHard).length,
        mastered: items.filter((c) => c.status === "MASTERED").length,
      },
    };
  });

  app.post("/flashcards/:id/review", async (request) => {
    const { id } = idParams.parse(request.params);
    const { rating } = reviewSchema.parse(request.body);
    const userId = request.user.sub;
    const card = await prisma.flashcard.findUnique({ where: { id }, select: { courseId: true } });
    if (!card) throw new NotFoundError("Flashcard");
    await assertCourseStudyAccess(card.courseId, userId);

    const prev = await prisma.flashcardReview.findUnique({ where: { userId_flashcardId: { userId, flashcardId: id } } });
    const now = new Date();
    const { state, dueAt } = schedule(prev ?? INITIAL_STATE, rating as Rating, now);
    const data = { ...state, lastRating: rating, dueAt, lastReviewedAt: now };
    const review = await prisma.flashcardReview.upsert({
      where: { userId_flashcardId: { userId, flashcardId: id } },
      create: { userId, flashcardId: id, ...data },
      update: data,
    });
    return {
      id,
      status: statusOf(review, now),
      isHard: isHard(review),
      mastery: masteryLevel(review),
      reviewCount: review.reviewCount,
      dueAt: review.dueAt,
    };
  });
}
