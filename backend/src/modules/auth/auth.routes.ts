import type { FastifyInstance } from "fastify";
import type { User } from "../../generated/prisma/client";
import { UnauthorizedError } from "../../lib/errors";
import { clientAddress, createAuthLimits } from "./auth.limits";
import { loginSchema, registerSchema } from "./auth.schemas";
import { findUserById, login, register, toPublicUser } from "./auth.service";

export async function authRoutes(app: FastifyInstance) {
  const limits = createAuthLimits();
  const issueToken = (user: User) => app.jwt.sign({ sub: user.id, role: user.role });

  app.post("/register", async (request, reply) => {
    const input = registerSchema.parse(request.body);
    limits.register(clientAddress(request));
    const user = await register(input);
    return reply.status(201).send({ token: issueToken(user), user: toPublicUser(user) });
  });

  app.post("/login", async (request) => {
    const input = loginSchema.parse(request.body);
    const user = await limits.login(clientAddress(request), input.email, () => login(input));
    return { token: issueToken(user), user: toPublicUser(user) };
  });

  app.get("/me", { preHandler: app.authenticate }, async (request) => {
    const user = await findUserById(request.user.sub);
    if (!user) throw new UnauthorizedError("Sessão inválida, entre novamente");
    return { user: toPublicUser(user) };
  });
}
