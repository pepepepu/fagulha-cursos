import type { FastifyInstance } from "fastify";
import { ConflictError, NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { idParams } from "../../lib/schemas";
import { ACTIVE_LESSON, assertCourseExists } from "../content/content.queries";
import { lessonCreateSchema, lessonUpdateSchema } from "./admin.schemas";
import { slugify, uniqueSlug } from "./admin.shared";

const lessonDto = (c: {
  id: string;
  courseId: string;
  title: string;
  slug: string;
  contentMd: string;
  orderIndex: number;
  isArchived: boolean;
  updatedAt: Date;
  course: { id: string; title: string };
}) => ({
  id: c.id,
  courseId: c.courseId,
  course: c.course,
  title: c.title,
  slug: c.slug,
  contentMd: c.contentMd,
  orderIndex: c.orderIndex,
  isArchived: c.isArchived,
  updatedAt: c.updatedAt,
});

const include = { course: { select: { id: true, title: true } } } as const;

const slugExistsIn = (courseId: string) => async (slug: string) =>
  (await prisma.lesson.count({ where: { courseId, slug } })) > 0;

async function findWithCourse(id: string) {
  const lesson = await prisma.lesson.findUnique({
    where: { id },
    select: { slug: true, courseId: true, isArchived: true, course: { select: { isPublished: true } } },
  });
  if (!lesson) throw new NotFoundError("Aula");
  return lesson;
}

async function assertNotLastActive(lesson: Awaited<ReturnType<typeof findWithCourse>>) {
  if (lesson.isArchived || !lesson.course.isPublished) return;
  const active = await prisma.lesson.count({ where: { courseId: lesson.courseId, ...ACTIVE_LESSON } });
  if (active <= 1) {
    throw new ConflictError("Esta é a última aula ativa de um curso publicado. Despublique o curso antes.");
  }
}

export async function lessonAdminRoutes(app: FastifyInstance) {
  app.get("/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const lesson = await prisma.lesson.findUnique({ where: { id }, include });
    if (!lesson) throw new NotFoundError("Aula");
    return lessonDto(lesson);
  });

  app.post("/", async (request, reply) => {
    const input = lessonCreateSchema.parse(request.body);
    const { courseId } = input;
    await assertCourseExists(courseId);

    const last = await prisma.lesson.aggregate({ where: { courseId }, _max: { orderIndex: true } });
    const slug = await uniqueSlug(input.title, slugExistsIn(courseId));

    const lesson = await prisma.lesson.create({
      data: {
        courseId,
        title: input.title,
        slug,
        contentMd: input.contentMd,
        orderIndex: (last._max.orderIndex ?? -1) + 1,
      },
      include,
    });
    return reply.status(201).send(lessonDto(lesson));
  });

  app.patch("/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const input = lessonUpdateSchema.parse(request.body);
    const current = await findWithCourse(id);

    if (input.isArchived) await assertNotLastActive(current);

    const slug =
      input.title && slugify(input.title) !== current.slug
        ? await uniqueSlug(input.title, slugExistsIn(current.courseId), current.slug)
        : undefined;

    const lesson = await prisma.lesson.update({
      where: { id },
      data: { ...input, ...(slug && { slug }) },
      include,
    });
    return lessonDto(lesson);
  });

  app.delete("/:id", async (request, reply) => {
    const { id } = idParams.parse(request.params);
    const current = await findWithCourse(id);
    await assertNotLastActive(current);
    await prisma.lesson.delete({ where: { id } });
    return reply.status(204).send();
  });
}
