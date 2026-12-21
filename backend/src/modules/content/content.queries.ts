import { AppError, NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";

export const VISIBLE = { isPublished: true, isArchived: false } as const;
export const ACTIVE_LESSON = { isArchived: false } as const;

export const REQUIRED_QUIZ = { isPublished: true, isRequired: true, questions: { some: {} } } as const;
export const PUBLISHED_QUIZ = { isPublished: true, questions: { some: {} } } as const;

const categoryFields = { slug: true, name: true, icon: true, color: true } as const;

export const categoriesSelect = {
  categories: {
    select: { category: { select: categoryFields } },
    orderBy: { orderIndex: "asc" as const },
  },
};

export const categoriesWithIdSelect = {
  categories: {
    select: { category: { select: { id: true, ...categoryFields } } },
    orderBy: { orderIndex: "asc" as const },
  },
};

export const flattenCategories = <T>(item: { categories: { category: T }[] }): T[] =>
  item.categories.map((link) => link.category);

export const lessonRefSelect = { select: { id: true, title: true, isArchived: true } } as const;

type LessonRefRow = { id: string; title: string; isArchived: boolean } | null;

export const activeLessonRef = (lesson: LessonRefRow) =>
  lesson && !lesson.isArchived ? { id: lesson.id, title: lesson.title } : null;

export async function assertCourseExists(courseId: string) {
  if (!(await prisma.course.count({ where: { id: courseId } }))) throw new NotFoundError("Curso");
}

export async function assertLessonsInCourse(courseId: string, lessonIds: (string | null | undefined)[]) {
  const ids = [...new Set(lessonIds.filter((id) => typeof id === "string"))];
  if (ids.length === 0) return;
  const found = await prisma.lesson.count({ where: { courseId, id: { in: ids } } });
  if (found !== ids.length) throw new AppError("A aula escolhida não pertence a este curso", 400, "INVALID_LESSON");
}
