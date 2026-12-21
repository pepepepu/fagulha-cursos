import type { FastifyError, FastifyInstance } from "fastify";
import { ZodError } from "zod";
import { AppError, TooManyRequestsError } from "../lib/errors";
import { fromPrismaError } from "../lib/prisma-errors";

const HTTP_MESSAGES: Record<number, string> = {
  400: "Requisição inválida",
  413: "O conteúdo enviado é grande demais",
  415: "Formato de conteúdo não suportado",
};

export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler<FastifyError>((error, request, reply) => {
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: "VALIDATION_ERROR",
        message: "Dados inválidos",
        issues: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const known = error instanceof AppError ? error : fromPrismaError(error);
    if (known) {
      if (known.statusCode >= 500) request.log.error(error);
      if (known instanceof TooManyRequestsError) reply.header("retry-after", known.retryAfterSeconds);
      return reply.status(known.statusCode).send({ error: known.code, message: known.message });
    }

    const statusCode = typeof error.statusCode === "number" ? error.statusCode : 500;
    if (statusCode >= 500) {
      request.log.error(error);
      return reply.status(500).send({ error: "INTERNAL_ERROR", message: "Erro interno do servidor" });
    }

    return reply.status(statusCode).send({
      error: error.code ?? "ERROR",
      message: HTTP_MESSAGES[statusCode] ?? error.message,
    });
  });

  app.setNotFoundHandler((request, reply) =>
    reply.status(404).send({
      error: "NOT_FOUND",
      message: `Rota ${request.method} ${request.url} não existe`,
    }),
  );
}
