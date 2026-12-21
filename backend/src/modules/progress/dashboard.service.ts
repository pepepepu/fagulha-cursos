import { prisma } from "../../lib/prisma";
import { ACTIVE_LESSON, VISIBLE, categoriesSelect, flattenCategories } from "../content/content.queries";
import { loadEnrollmentScope } from "./enrollment.scope";
import { evaluateFormation } from "./learn.service";
import { courseCompletion, nextPendingLesson, summarize } from "./progress.engine";
import { evaluateModuleForUser, getCourseAccess, passedQuizSet, requiredQuizzesSelect } from "./progress.repository";

const RESUME_LIMIT = 6;

function latestActivity(
  progress: { completedAt: Date; lesson: { courseId: string } }[],
  views: { lastViewedAt: Date; lesson: { courseId: string } }[],
) {
  const latest = new Map<string, Date>();
  const bump = (courseId: string, at: Date) => {
    const previous = latest.get(courseId);
    if (!previous || at > previous) latest.set(courseId, at);
  };
  progress.forEach((item) => bump(item.lesson.courseId, item.completedAt));
  views.forEach((item) => bump(item.lesson.courseId, item.lastViewedAt));
  return latest;
}

export async function getDashboard(userId: string) {
  const scope = await loadEnrollmentScope(userId);
  const courseIds = [...scope.courseIds];
  const ownLessons = { userId, lesson: { ...ACTIVE_LESSON, courseId: { in: courseIds }, course: VISIBLE } };

  const [enrolledCourses, progress, views, enrolledModules, enrolledFormations] = await Promise.all([
    prisma.course.findMany({
      where: { id: { in: courseIds }, ...VISIBLE },
      select: {
        id: true,
        title: true,
        ...categoriesSelect,
        lessons: { where: ACTIVE_LESSON, orderBy: { orderIndex: "asc" }, select: { id: true, title: true } },
        ...requiredQuizzesSelect,
      },
    }),
    prisma.lessonProgress.findMany({
      where: ownLessons,
      select: { lessonId: true, completedAt: true, lesson: { select: { courseId: true } } },
    }),
    prisma.lessonView.findMany({
      where: ownLessons,
      select: { lastViewedAt: true, lesson: { select: { courseId: true } } },
    }),
    prisma.module.findMany({
      where: { id: { in: [...scope.direct.modules] }, ...VISIBLE },
      select: { id: true, title: true, ...categoriesSelect },
    }),
    prisma.formation.findMany({
      where: { id: { in: [...scope.direct.formations] }, ...VISIBLE },
      select: { id: true, title: true, ...categoriesSelect },
    }),
  ]);

  const lastActivity = latestActivity(progress, views);
  const done = new Set(progress.map((item) => item.lessonId));
  const passed = await passedQuizSet(userId, enrolledCourses.flatMap((course) => course.quizzes.map((quiz) => quiz.id)));

  const cards = enrolledCourses
    .map((course) => {
      const lessonIds = course.lessons.map((lesson) => lesson.id);
      const requiredIds = course.quizzes.map((quiz) => quiz.id);
      const nextId = nextPendingLesson(lessonIds, done);
      return {
        id: course.id,
        title: course.title,
        categories: flattenCategories(course),
        ...courseCompletion(lessonIds, done, { requiredIds, passed }),
        isDirect: scope.direct.courses.has(course.id),
        lastActivity: lastActivity.get(course.id) ?? null,
        next: course.lessons.find((lesson) => lesson.id === nextId) ?? null,
      };
    })
    .sort(
      (a, b) =>
        (b.lastActivity?.getTime() ?? 0) - (a.lastActivity?.getTime() ?? 0) || a.title.localeCompare(b.title, "pt-BR"),
    );

  const completed = cards.filter((card) => card.isCompleted);
  const inProgress = cards.filter((card) => !card.isCompleted && card.completedLessons > 0);

  const lessonIdsOf = new Map(enrolledCourses.map((course) => [course.id, course.lessons.map((lesson) => lesson.id)]));
  const resume = [];
  for (const card of inProgress) {
    if (resume.length >= RESUME_LIMIT) break;
    const access = await getCourseAccess(card.id, userId, lessonIdsOf.get(card.id) ?? []);
    if (!access.isAccessible) continue;
    resume.push({
      courseId: card.id,
      courseTitle: card.title,
      lesson: card.next,
      completedLessons: card.completedLessons,
      totalLessons: card.totalLessons,
      pendingQuizzes: card.requiredQuizzes - card.passedQuizzes,
    });
  }

  const [modules, formations] = await Promise.all([
    Promise.all(
      enrolledModules.map(async (mod) => ({
        id: mod.id,
        title: mod.title,
        categories: flattenCategories(mod),
        progress: summarize((await evaluateModuleForUser(mod.id, userId))?.results ?? []),
      })),
    ),
    Promise.all(
      enrolledFormations.map(async (formation) => ({
        id: formation.id,
        title: formation.title,
        categories: flattenCategories(formation),
        progress: (await evaluateFormation(formation.id, userId)).progress,
      })),
    ),
  ]);
  const courses = cards.filter((card) => card.isDirect);

  return {
    stats: {
      completedLessons: done.size,
      completedCourses: completed.length,
      inProgressCourses: inProgress.length,
      enrollments: formations.length + modules.length + courses.length,
    },
    enrollments: { formations, modules, courses },
    resume,
    inProgress,
    completed,
  };
}
