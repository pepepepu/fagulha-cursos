import { z } from "zod";
import { AppError } from "./errors";
import { cleanMarkdown } from "./sanitize";

export const idParams = z.object({ id: z.uuid("ID inválido") });
export const courseQuery = z.object({ courseId: z.uuid("Curso inválido") });
export const courseIdField = z.uuid("Curso inválido");
export const lessonIdField = z.uuid("Aula inválida").nullable().optional();

export const requiredMarkdown = (label: string, max: number) =>
  z
    .string({ error: `${label} é obrigatório` })
    .transform(cleanMarkdown)
    .pipe(z.string().min(1, `${label} é obrigatório`).max(max, `${label} muito longo`));

export const hasUniqueItems = (ids: string[]) => new Set(ids).size === ids.length;

export function assertCompleteOrder(currentIds: string[], nextIds: string[], message: string) {
  const current = new Set(currentIds);
  const complete =
    nextIds.length === current.size && hasUniqueItems(nextIds) && nextIds.every((id) => current.has(id));
  if (!complete) throw new AppError(message, 400, "INVALID_ORDER");
}
