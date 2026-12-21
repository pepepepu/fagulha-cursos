import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ForbiddenError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { orNotFound } from "../../lib/prisma-errors";
import { idParams } from "../../lib/schemas";
import { toPublicUser } from "../auth/auth.service";

const roleSchema = z.object({ role: z.enum(["STUDENT", "TEACHER"]) });

export async function usersRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.requireRole("TEACHER"));

  app.get("/", async () => {
    const users = await prisma.user.findMany({ orderBy: { createdAt: "desc" } });
    return { users: users.map(toPublicUser) };
  });

  app.patch("/:id/role", async (request) => {
    const { id } = idParams.parse(request.params);
    const { role } = roleSchema.parse(request.body);

    if (id === request.user.sub && role !== "TEACHER") {
      throw new ForbiddenError("Você não pode remover o seu próprio perfil de professor");
    }

    const user = await prisma.user.update({ where: { id }, data: { role } }).catch(orNotFound("Usuário"));
    return { user: toPublicUser(user) };
  });
}
