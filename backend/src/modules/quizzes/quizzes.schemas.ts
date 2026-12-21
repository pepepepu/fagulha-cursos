import { z } from "zod";
import { cleanMarkdown, multilineText, plainText } from "../../lib/sanitize";
import { courseIdField, lessonIdField, requiredMarkdown } from "../../lib/schemas";

const optionalMarkdown = (max: number) =>
  z
    .string()
    .transform(cleanMarkdown)
    .pipe(z.string().max(max, "Explicação muito longa"))
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

const questionSchema = z
  .object({
    type: z.enum(["MULTIPLE_CHOICE", "TRUE_FALSE"]),
    promptMd: requiredMarkdown("Enunciado", 20_000),
    explanationMd: optionalMarkdown(20_000),
    options: z
      .array(z.object({ text: requiredMarkdown("Texto da alternativa", 2_000), isCorrect: z.boolean() }))
      .min(2, "Cada questão precisa de pelo menos 2 alternativas")
      .max(10, "Cada questão pode ter no máximo 10 alternativas"),
  })
  .superRefine((q, ctx) => {
    if (q.options.filter((o) => o.isCorrect).length !== 1) {
      ctx.addIssue({ code: "custom", message: "Marque exatamente uma alternativa correta em cada questão", path: ["options"] });
    }
    if (q.type === "TRUE_FALSE" && q.options.length !== 2) {
      ctx.addIssue({ code: "custom", message: "Questões de Verdadeiro ou Falso têm 2 alternativas", path: ["options"] });
    }
  });

const settingsFields = {
  title: plainText({ max: 200, label: "Título" }),
  description: multilineText({ max: 2_000, label: "Descrição" })
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
  isRequired: z.boolean().optional(),
  passPercent: z.number().int().min(0, "A nota mínima vai de 0 a 100").max(100, "A nota mínima vai de 0 a 100").optional(),
  shuffleQuestions: z.boolean().optional(),
  isPublished: z.boolean().optional(),
  lessonId: lessonIdField,
};

export const quizSchema = z.object({
  ...settingsFields,
  questions: z.array(questionSchema).max(200, "Um questionário pode ter no máximo 200 questões"),
});
export const quizCreateSchema = quizSchema.extend({ courseId: courseIdField });
export const quizPatchSchema = z.object(settingsFields).partial();
export const quizBulkSchema = z.object({
  courseId: courseIdField,
  items: z.array(quizSchema).min(1, "Nenhum questionário para importar").max(50, "Importe no máximo 50 questionários por vez"),
});
export const attemptSchema = z.object({
  answers: z.array(z.object({ questionId: z.uuid("Questão inválida"), optionId: z.uuid("Alternativa inválida") })).max(200),
});

export type QuizInput = z.infer<typeof quizSchema>;
