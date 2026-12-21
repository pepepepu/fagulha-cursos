import type { CourseCompletion } from "../api/learn";
import { plural, pluralize } from "./plural";

export const ratioOf = (done: number, total: number) => (total > 0 ? done / total : 0);

export const pendingQuizzes = (course: CourseCompletion) => Math.max(0, course.requiredQuizzes - course.passedQuizzes);

export const pendingLessons = (course: CourseCompletion) => Math.max(0, course.totalLessons - course.completedLessons);

export const onlyQuizzesLeft = (course: CourseCompletion) =>
  !course.isCompleted && pendingLessons(course) === 0 && pendingQuizzes(course) > 0;

export function pendingSummary(course: CourseCompletion) {
  const lessons = pendingLessons(course);
  const quizzes = pendingQuizzes(course);
  return [
    lessons > 0 && plural(lessons, "aula pendente", "aulas pendentes"),
    quizzes > 0 &&
      `${quizzes} ${pluralize(quizzes, "questionário obrigatório pendente", "questionários obrigatórios pendentes")}`,
  ]
    .filter(Boolean)
    .join(" e ");
}
