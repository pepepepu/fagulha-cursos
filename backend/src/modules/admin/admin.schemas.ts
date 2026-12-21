import { z } from "zod";
import { markdownText, multilineText, plainText } from "../../lib/sanitize";
import { hasUniqueItems } from "../../lib/schemas";
import { slugify } from "./admin.shared";

export const MAX_CATEGORIES = { formations: 3, modules: 5, courses: 3 } as const;

const categoryIdsUpTo = (max: number) =>
  z
    .array(z.uuid("Categoria inválida"))
    .max(max, `Escolha no máximo ${max} categorias`)
    .refine(hasUniqueItems, "Categoria repetida");

const title = plainText({ min: 2, max: 140, label: "Título" });
const description = multilineText({ max: 2000, label: "Descrição" })
  .nullable()
  .transform((value) => (value ? value : null));
const slug = z
  .string()
  .transform(slugify)
  .pipe(z.string().max(160, "Slug muito longo"));

export const containerCreateSchema = (maxCategories: number) =>
  z.object({
    title,
    slug: slug.optional(),
    description: description.optional(),
    categoryIds: categoryIdsUpTo(maxCategories).optional(),
    isPublished: z.boolean().optional(),
  });

export const containerUpdateSchema = (maxCategories: number) =>
  z.object({
    title: title.optional(),
    slug: slug.optional(),
    description: description.optional(),
    categoryIds: categoryIdsUpTo(maxCategories).optional(),
    isPublished: z.boolean().optional(),
    isArchived: z.boolean().optional(),
  });

export const orderedIdsSchema = z.object({
  ids: z.array(z.uuid("ID inválido")).max(500).refine(hasUniqueItems, "Item repetido na lista"),
});

export const lessonCreateSchema = z.object({
  courseId: z.uuid("Curso inválido"),
  title,
  contentMd: markdownText(),
});

export const lessonUpdateSchema = z.object({
  title: title.optional(),
  contentMd: markdownText().optional(),
  isArchived: z.boolean().optional(),
});

const categoryIcon = z
  .string()
  .trim()
  .regex(/^[A-Z][A-Za-z0-9]{1,39}$/, "Ícone inválido")
  .nullable();

const categoryColor = z
  .string()
  .trim()
  .regex(/^[a-z][a-z-]{1,23}$/, "Cor inválida")
  .nullable();

export const categoryCreateSchema = z.object({
  name: plainText({ min: 2, max: 40, label: "Nome" }),
  icon: categoryIcon.optional(),
  color: categoryColor.optional(),
});

export const categoryUpdateSchema = z.object({
  name: plainText({ min: 2, max: 40, label: "Nome" }).optional(),
  icon: categoryIcon.optional(),
  color: categoryColor.optional(),
});
