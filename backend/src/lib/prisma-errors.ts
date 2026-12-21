import { Prisma } from "../generated/prisma/client";
import { AppError, ConflictError, NotFoundError } from "./errors";

const UNAVAILABLE = new Set(["P1001", "P1002", "P1008", "P1017", "P2024"]);

const codeOf = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError ? error.code : null;

export const orNotFound = (resource: string) => (error: unknown): never => {
  throw codeOf(error) === "P2025" ? new NotFoundError(resource) : error;
};

export const orConflict = (message: string) => (error: unknown): never => {
  throw codeOf(error) === "P2002" ? new ConflictError(message) : error;
};

export function fromPrismaError(error: unknown): AppError | null {
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return new AppError("Banco de dados indisponível. Tente de novo em instantes.", 503, "DATABASE_UNAVAILABLE");
  }
  const code = codeOf(error);
  if (code === null) return null;
  if (code === "P2025") return new NotFoundError();
  if (code === "P2002") return new ConflictError("Já existe um registro com esses dados. Atualize a página e tente de novo.");
  if (code === "P2003") return new AppError("Um item relacionado não existe mais. Atualize a página.", 409, "INVALID_REFERENCE");
  if (code === "P2034") return new ConflictError("Outra alteração aconteceu ao mesmo tempo. Tente de novo.");
  if (code === "P2007" || code === "P2023") return new AppError("Dados inválidos", 400, "VALIDATION_ERROR");
  if (UNAVAILABLE.has(code)) {
    return new AppError("Banco de dados indisponível. Tente de novo em instantes.", 503, "DATABASE_UNAVAILABLE");
  }
  return null;
}
