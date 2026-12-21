import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { orNotFound } from "../../lib/prisma-errors";
import {
  assertCompleteOrder,
  courseIdField,
  courseQuery,
  idParams,
  lessonIdField,
  requiredMarkdown,
} from "../../lib/schemas";
import { assertCourseExists, assertLessonsInCourse } from "../content/content.queries";

const cardFields = {
  front: requiredMarkdown("Frente", 20_000),
  back: requiredMarkdown("Verso", 20_000),
  lessonId: lessonIdField,
};
const createSchema = z.object({ courseId: courseIdField, ...cardFields });
const updateSchema = z.object(cardFields).partial();
const orderSchema = z.object({ courseId: courseIdField, ids: z.array(z.uuid("ID inválido")).max(5000) });
const bulkSchema = z.object({
  courseId: courseIdField,
  items: z.array(z.object(cardFields)).min(1, "Nenhum card para importar").max(500, "Importe no máximo 500 cards por vez"),
});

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

async function nextOrder(courseId: string) {
  const last = await prisma.flashcard.aggregate({ where: { courseId }, _max: { orderIndex: true } });
  return (last._max.orderIndex ?? -1) + 1;
}

export async function flashcardAdminRoutes(app: FastifyInstance) {
  app.get("/", async (request) => {
    const { courseId } = courseQuery.parse(request.query);
    const cards = await prisma.flashcard.findMany({ where: { courseId }, orderBy: { orderIndex: "asc" }, select: cardSelect });
    return { flashcards: cards };
  });

  app.post("/", async (request, reply) => {
    const input = createSchema.parse(request.body);
    await assertCourseExists(input.courseId);
    await assertLessonsInCourse(input.courseId, [input.lessonId]);
    const card = await prisma.flashcard.create({
      data: {
        courseId: input.courseId,
        lessonId: input.lessonId ?? null,
        front: input.front,
        back: input.back,
        orderIndex: await nextOrder(input.courseId),
      },
      select: cardSelect,
    });
    return reply.status(201).send(card);
  });

  app.post("/bulk", async (request, reply) => {
    const input = bulkSchema.parse(request.body);
    await assertCourseExists(input.courseId);
    await assertLessonsInCourse(input.courseId, input.items.map((i) => i.lessonId));
    const start = await nextOrder(input.courseId);
    const result = await prisma.flashcard.createMany({
      data: input.items.map((item, index) => ({
        courseId: input.courseId,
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
    const cards = await prisma.flashcard.findMany({ where: { courseId }, select: { id: true } });
    assertCompleteOrder(cards.map((card) => card.id), ids, "A lista precisa conter todos os flashcards do curso");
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
    await prisma.flashcard.delete({ where: { id } }).catch(orNotFound("Flashcard"));
    return reply.status(204).send();
  });
}
