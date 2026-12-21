import type { User } from "../../generated/prisma/client";
import { ConflictError, UnauthorizedError } from "../../lib/errors";
import { hashPassword, verifyPassword } from "../../lib/hash";
import { prisma } from "../../lib/prisma";
import { orConflict } from "../../lib/prisma-errors";
import type { LoginInput, RegisterInput } from "./auth.schemas";

export type PublicUser = Pick<User, "id" | "name" | "email" | "role" | "createdAt">;

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword("senha-ficticia-para-equalizar-tempo"));

const EMAIL_TAKEN = "Este e-mail já está cadastrado";
const INVALID_CREDENTIALS = "E-mail ou senha incorretos";

export async function register(input: RegisterInput): Promise<User> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw new ConflictError(EMAIL_TAKEN);

  const passwordHash = await hashPassword(input.password);
  return prisma.user
    .create({ data: { name: input.name, email: input.email, passwordHash, role: "STUDENT" } })
    .catch(orConflict(EMAIL_TAKEN));
}

export async function login(input: LoginInput): Promise<User> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });

  if (!user) {
    await verifyPassword(await getDummyHash(), input.password);
    throw new UnauthorizedError(INVALID_CREDENTIALS);
  }

  const valid = await verifyPassword(user.passwordHash, input.password);
  if (!valid) throw new UnauthorizedError(INVALID_CREDENTIALS);

  return user;
}

export function findUserById(id: string): Promise<User | null> {
  return prisma.user.findUnique({ where: { id } });
}
