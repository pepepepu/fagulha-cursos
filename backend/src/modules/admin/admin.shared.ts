import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { stripDiacritics } from "../../lib/sanitize";

export function slugify(text: string): string {
  return stripDiacritics(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export async function uniqueSlug(
  base: string,
  exists: (slug: string) => Promise<boolean>,
  currentSlug?: string,
): Promise<string> {
  const root = slugify(base) || "item";
  if (root === currentSlug) return root;
  let candidate = root;
  for (let n = 2; await exists(candidate); n += 1) {
    if (candidate === currentSlug) return candidate;
    candidate = `${root}-${n}`;
  }
  return candidate;
}

export async function assertCategoriesExist(ids: string[] | undefined) {
  if (!ids || ids.length === 0) return;
  const found = await prisma.category.count({ where: { id: { in: ids } } });
  if (found !== ids.length) throw new AppError("Alguma categoria não existe mais", 400, "INVALID_CATEGORY");
}

export function assertAllExist(count: number, expected: number, label: string) {
  if (count !== expected) throw new AppError(`Algum ${label} da lista não existe`, 400, "INVALID_REFERENCE");
}

export const categoryLinks = (ids: string[]) => ids.map((categoryId, orderIndex) => ({ categoryId, orderIndex }));
