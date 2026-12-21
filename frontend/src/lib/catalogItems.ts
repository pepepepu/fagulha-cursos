import type { Catalog, CategoryRef, ParentRef } from "../api/catalog";
import type { Level } from "../components/LevelShape";
import { plural } from "./plural";

export type CatalogItem = {
  id: string;
  title: string;
  description: string | null;
  categories: CategoryRef[];
  meta: string;
  parents: ParentRef[];
  isEnrolled: boolean;
};

type CatalogLists = Pick<Catalog, "formations" | "modules" | "courses">;

export const CATALOG_ITEMS: Record<Level, (lists: CatalogLists) => CatalogItem[]> = {
  formation: ({ formations }) =>
    formations.map((f) => ({ ...f, meta: plural(f.moduleCount, "módulo", "módulos"), parents: [] })),
  module: ({ modules }) =>
    modules.map((m) => ({ ...m, meta: plural(m.courseCount, "curso", "cursos"), parents: m.formations })),
  course: ({ courses }) =>
    courses.map((c) => ({ ...c, meta: plural(c.lessonCount, "aula", "aulas"), parents: c.modules })),
};
