import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { VISIBLE } from "../content/content.queries";

const params = z.object({
  type: z.enum(["courses", "modules", "formations"]),
  id: z.uuid("ID inválido"),
});

type EnrollmentHandler = {
  resource: string;
  countVisible: (id: string) => Promise<number>;
  enroll: (userId: string, id: string) => Promise<unknown>;
  unenroll: (userId: string, id: string) => Promise<unknown>;
};

const HANDLERS: Record<z.infer<typeof params>["type"], EnrollmentHandler> = {
  courses: {
    resource: "Curso",
    countVisible: (id) => prisma.course.count({ where: { id, ...VISIBLE } }),
    enroll: (userId, courseId) =>
      prisma.courseEnrollment.createMany({ data: { userId, courseId }, skipDuplicates: true }),
    unenroll: (userId, courseId) => prisma.courseEnrollment.deleteMany({ where: { userId, courseId } }),
  },
  modules: {
    resource: "Módulo",
    countVisible: (id) => prisma.module.count({ where: { id, ...VISIBLE } }),
    enroll: (userId, moduleId) =>
      prisma.moduleEnrollment.createMany({ data: { userId, moduleId }, skipDuplicates: true }),
    unenroll: (userId, moduleId) => prisma.moduleEnrollment.deleteMany({ where: { userId, moduleId } }),
  },
  formations: {
    resource: "Formação",
    countVisible: (id) => prisma.formation.count({ where: { id, ...VISIBLE } }),
    enroll: (userId, formationId) =>
      prisma.formationEnrollment.createMany({ data: { userId, formationId }, skipDuplicates: true }),
    unenroll: (userId, formationId) => prisma.formationEnrollment.deleteMany({ where: { userId, formationId } }),
  },
};

export async function enrollmentRoutes(app: FastifyInstance) {
  app.post("/enrollments/:type/:id", async (request, reply) => {
    const { type, id } = params.parse(request.params);
    const handler = HANDLERS[type];
    if (!(await handler.countVisible(id))) throw new NotFoundError(handler.resource);
    await handler.enroll(request.user.sub, id);
    return reply.status(201).send({ type, id, isEnrolled: true });
  });

  app.delete("/enrollments/:type/:id", async (request) => {
    const { type, id } = params.parse(request.params);
    await HANDLERS[type].unenroll(request.user.sub, id);
    return { type, id, isEnrolled: false };
  });
}
