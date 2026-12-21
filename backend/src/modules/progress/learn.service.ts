import { NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import {
  ACTIVE_LESSON,
  PUBLISHED_QUIZ,
  VISIBLE,
  categoriesSelect,
  flattenCategories,
} from "../content/content.queries";
import { loadEnrollmentScope } from "./enrollment.scope";
import { courseCompletion, nextPendingLesson, summarize } from "./progress.engine";
import { completedSet, evaluateModulesForUser, getCourseAccess } from "./progress.repository";
import { assertCourseStudyAccess } from "./study-access";

const enrollmentOf = (isDirect: boolean, isEnrolled: boolean) => ({ isEnrolled, isDirect });

export async function getModuleTrack(id: string, userId: string) {
  const [[evaluated], scope] = await Promise.all([evaluateModulesForUser([id], userId), loadEnrollmentScope(userId)]);
  if (!evaluated) throw new NotFoundError("Módulo");
  const { module: mod, courses, results, done } = evaluated;
  const resultOf = new Map(results.map((result) => [result.courseId, result]));

  const items = courses.flatMap((course) => {
    const result = resultOf.get(course.id);
    if (!result) return [];
    return {
      ...result,
      id: course.id,
      title: course.title,
      description: course.description,
      categories: flattenCategories(course),
      isEnrolled: scope.courseIds.has(course.id),
      nextLessonId: nextPendingLesson(course.lessons.map((lesson) => lesson.id), done),
    };
  });

  return {
    id: mod.id,
    title: mod.title,
    description: mod.description,
    categories: flattenCategories(mod),
    enrollment: enrollmentOf(scope.direct.modules.has(mod.id), scope.moduleIds.has(mod.id)),
    progress: summarize(results),
    courses: items,
    currentCourseId: items.find((course) => course.status === "AVAILABLE")?.id ?? null,
  };
}

export async function evaluateFormations(formationIds: string[], userId: string) {
  const links = await prisma.formationModule.findMany({
    where: { formationId: { in: formationIds }, module: VISIBLE },
    orderBy: { orderIndex: "asc" },
    select: { formationId: true, moduleId: true },
  });
  const evaluated = await evaluateModulesForUser(links.map((link) => link.moduleId), userId);
  const moduleOf = new Map(evaluated.map((item) => [item.module.id, item]));
  return new Map(
    formationIds.map((id) => {
      const modules = links.flatMap((link) => (link.formationId === id ? (moduleOf.get(link.moduleId) ?? []) : []));
      return [id, { modules, progress: summarize(modules.flatMap((item) => item.results)) }];
    }),
  );
}

export async function getFormationTrack(id: string, userId: string) {
  const formation = await prisma.formation.findFirst({
    where: { id, ...VISIBLE },
    select: { id: true, title: true, description: true, ...categoriesSelect },
  });
  if (!formation) throw new NotFoundError("Formação");
  const [scope, tracks] = await Promise.all([loadEnrollmentScope(userId), evaluateFormations([id], userId)]);
  const track = tracks.get(id);
  const direct = scope.direct.formations.has(formation.id);

  return {
    id: formation.id,
    title: formation.title,
    description: formation.description,
    categories: flattenCategories(formation),
    enrollment: enrollmentOf(direct, direct),
    progress: track?.progress ?? summarize([]),
    modules: (track?.modules ?? []).map(({ module: mod, results }) => ({
      id: mod.id,
      title: mod.title,
      description: mod.description,
      categories: flattenCategories(mod),
      isEnrolled: scope.moduleIds.has(mod.id),
      progress: summarize(results),
    })),
  };
}

export async function getCourseOverview(id: string, userId: string) {
  const course = await prisma.course.findFirst({
    where: { id, ...VISIBLE },
    select: {
      id: true,
      title: true,
      description: true,
      ...categoriesSelect,
      lessons: { where: ACTIVE_LESSON, orderBy: { orderIndex: "asc" }, select: { id: true, title: true } },
      _count: { select: { flashcards: true, quizzes: { where: PUBLISHED_QUIZ } } },
    },
  });
  if (!course) throw new NotFoundError("Curso");

  const lessonIds = course.lessons.map((lesson) => lesson.id);
  const [access, scope] = await Promise.all([
    getCourseAccess(course.id, userId, lessonIds),
    loadEnrollmentScope(userId),
  ]);
  const isEnrolled = scope.courseIds.has(course.id);

  return {
    id: course.id,
    title: course.title,
    description: course.description,
    categories: flattenCategories(course),
    ...access.completion,
    enrollment: enrollmentOf(scope.direct.courses.has(course.id), isEnrolled),
    isUnlocked: access.isUnlocked,
    isAccessible: isEnrolled && access.isAccessible,
    modules: access.modules,
    nextLessonId: nextPendingLesson(lessonIds, access.done),
    flashcardCount: course._count.flashcards,
    quizCount: course._count.quizzes,
    lessons: course.lessons.map((lesson, index) => ({
      id: lesson.id,
      title: lesson.title,
      position: index + 1,
      isCompleted: access.done.has(lesson.id),
    })),
  };
}

async function findVisibleLesson(id: string) {
  const lesson = await prisma.lesson.findFirst({
    where: { id, ...ACTIVE_LESSON, course: VISIBLE },
    select: { id: true, title: true, contentMd: true, courseId: true, course: { select: { id: true, title: true } } },
  });
  if (!lesson) throw new NotFoundError("Aula");
  return lesson;
}

export async function openLesson(id: string, userId: string) {
  const lesson = await findVisibleLesson(id);
  const { lessonIds, done } = await assertCourseStudyAccess(lesson.courseId, userId);

  await prisma.lessonView.upsert({
    where: { userId_lessonId: { userId, lessonId: id } },
    create: { userId, lessonId: id },
    update: { lastViewedAt: new Date() },
  });

  const index = lessonIds.indexOf(id);
  return {
    id: lesson.id,
    title: lesson.title,
    contentMd: lesson.contentMd,
    course: lesson.course,
    position: index + 1,
    total: lessonIds.length,
    prevId: lessonIds[index - 1] ?? null,
    nextId: lessonIds[index + 1] ?? null,
    isCompleted: done.has(id),
  };
}

export async function setLessonCompletion(lessonId: string, userId: string, complete: boolean) {
  const { courseId } = await findVisibleLesson(lessonId);
  const { lessonIds, quizzes } = await assertCourseStudyAccess(courseId, userId);

  if (complete) {
    await prisma.lessonProgress.createMany({ data: { userId, lessonId }, skipDuplicates: true });
  } else {
    await prisma.lessonProgress.deleteMany({ where: { userId, lessonId } });
  }

  const done = await completedSet(userId, lessonIds);
  return {
    lessonId,
    isCompleted: done.has(lessonId),
    course: { id: courseId, ...courseCompletion(lessonIds, done, quizzes) },
    nextLessonId: nextPendingLesson(lessonIds, done),
  };
}
