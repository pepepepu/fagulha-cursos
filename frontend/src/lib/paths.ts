import type { Level } from "../components/LevelShape";

export type CourseSection = "flashcards" | "quizzes";

const LEARN_ROOT: Record<Level, string> = {
  formation: "/learn/formations",
  module: "/learn/modules",
  course: "/learn/courses",
};

export const learnPath = (level: Level, id: string) => `${LEARN_ROOT[level]}/${id}`;

export function coursePath(
  courseId: string,
  { target, from }: { target?: CourseSection | (string & {}) | null; from?: string | null } = {},
) {
  const path = [learnPath("course", courseId), target].filter(Boolean).join("/");
  return from ? `${path}?from=${from}` : path;
}
