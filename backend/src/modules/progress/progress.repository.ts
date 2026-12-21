import { prisma } from "../../lib/prisma";
import { ACTIVE_LESSON, REQUIRED_QUIZ, VISIBLE, categoriesSelect } from "../content/content.queries";
import { courseAccess, courseCompletion, evaluateTrack, type QuizRequirement, type TrackCourseInput } from "./progress.engine";

export const requiredQuizzesSelect = {
  quizzes: { where: REQUIRED_QUIZ, select: { id: true } },
} as const;

export async function passedQuizSet(userId: string, quizIds: string[]): Promise<Set<string>> {
  if (quizIds.length === 0) return new Set();
  const rows = await prisma.quizAttempt.findMany({
    where: { userId, quizId: { in: quizIds }, passed: true },
    distinct: ["quizId"],
    select: { quizId: true },
  });
  return new Set(rows.map((r) => r.quizId));
}

export async function courseQuizRequirement(courseId: string, userId: string): Promise<QuizRequirement> {
  const quizzes = await prisma.quiz.findMany({
    where: { courseId, ...REQUIRED_QUIZ },
    select: { id: true },
  });
  const requiredIds = quizzes.map((q) => q.id);
  return { requiredIds, passed: await passedQuizSet(userId, requiredIds) };
}

export async function completedSet(userId: string, lessonIds: string[]): Promise<Set<string>> {
  if (lessonIds.length === 0) return new Set();
  const rows = await prisma.lessonProgress.findMany({
    where: { userId, lessonId: { in: lessonIds } },
    select: { lessonId: true },
  });
  return new Set(rows.map((r) => r.lessonId));
}

async function loadModuleTracks(moduleIds: string[]) {
  const modules = await prisma.module.findMany({
    where: { id: { in: moduleIds }, ...VISIBLE },
    select: {
      id: true,
      title: true,
      description: true,
      ...categoriesSelect,
      courses: {
        where: { course: VISIBLE },
        orderBy: { orderIndex: "asc" },
        select: {
          course: {
            select: {
              id: true,
              title: true,
              description: true,
              ...categoriesSelect,
              lessons: { where: ACTIVE_LESSON, orderBy: { orderIndex: "asc" }, select: { id: true } },
              ...requiredQuizzesSelect,
            },
          },
        },
      },
    },
  });
  return modules.map((mod) => {
    const courses = mod.courses.map((link) => link.course);
    const track: TrackCourseInput[] = courses.map((course) => ({
      courseId: course.id,
      lessonIds: course.lessons.map((lesson) => lesson.id),
      requiredQuizIds: course.quizzes.map((quiz) => quiz.id),
    }));
    return { module: mod, courses, track };
  });
}

const unique = (ids: string[]) => [...new Set(ids)];

export async function evaluateModulesForUser(moduleIds: string[], userId: string) {
  if (moduleIds.length === 0) return [];
  const loaded = await loadModuleTracks(unique(moduleIds));
  const courses = loaded.flatMap((item) => item.track);
  const [done, passed] = await Promise.all([
    completedSet(userId, unique(courses.flatMap((course) => course.lessonIds))),
    passedQuizSet(userId, unique(courses.flatMap((course) => course.requiredQuizIds ?? []))),
  ]);
  const evaluated = new Map(
    loaded.map((item) => [item.module.id, { ...item, results: evaluateTrack(item.track, done, passed), done }]),
  );
  return moduleIds.flatMap((id) => evaluated.get(id) ?? []);
}

export async function getCourseAccess(courseId: string, userId: string, activeLessonIds: string[]) {
  const [done, quizzes] = await Promise.all([
    completedSet(userId, activeLessonIds),
    courseQuizRequirement(courseId, userId),
  ]);
  const completion = courseCompletion(activeLessonIds, done, quizzes);

  const memberships = await prisma.moduleCourse.findMany({
    where: { courseId, module: VISIBLE },
    select: { moduleId: true },
  });

  const perModule = [];
  for (const evaluated of await evaluateModulesForUser(memberships.map((link) => link.moduleId), userId)) {
    const index = evaluated.results.findIndex((r) => r.courseId === courseId);
    const me = evaluated.results[index];
    if (!me) continue;
    perModule.push({
      module: { id: evaluated.module.id, title: evaluated.module.title },
      isUnlocked: me.isUnlocked,
      position: me.position,
      missing: evaluated.results
        .slice(0, index)
        .filter((r) => !r.isCompleted)
        .map((r) => ({
          id: r.courseId,
          title: evaluated.courses.find((c) => c.id === r.courseId)?.title ?? "",
        })),
    });
  }

  return {
    ...courseAccess(completion, perModule.map((m) => m.isUnlocked)),
    completion,
    done,
    quizzes,
    modules: perModule,
  };
}
