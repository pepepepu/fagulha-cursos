import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ForbiddenError, NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { flashcardLearnRoutes } from "../flashcards/flashcards.routes";
import { quizLearnRoutes } from "../quizzes/quizzes.routes";
import { ENROLL_MESSAGE, enrollmentRoutes, loadEnrollmentScope } from "./enrollment";
import { courseCompletion, nextPendingLesson, summarize } from "./progress.engine";
import {
  ACTIVE_LESSON,
  VISIBLE,
  categoriesSelect,
  completedSet,
  courseQuizRequirement,
  evaluateModuleForUser,
  passedQuizSet,
  requiredQuizzesSelect,
  flat,
  getCourseAccess,
} from "./progress.repository";

const idParams = z.object({ id: z.uuid("ID inválido") });

const LOCKED_MESSAGE = "Conclua os cursos anteriores do módulo para desbloquear este curso";

const enrollmentOf = (direct: boolean, covered: boolean) => ({
  isEnrolled: covered,
  isDirect: direct,
});

export async function learnRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);
  await app.register(enrollmentRoutes);
  await app.register(flashcardLearnRoutes);
  await app.register(quizLearnRoutes);

  const assertCanStudy = async (courseId: string, userId: string, lessonIds: string[]) => {
    const scope = await loadEnrollmentScope(userId);
    if (!scope.courseIds.has(courseId)) throw new ForbiddenError(ENROLL_MESSAGE);
    const access = await getCourseAccess(courseId, userId, lessonIds);
    if (!access.isAccessible) throw new ForbiddenError(LOCKED_MESSAGE);
    return access;
  };

  app.get("/modules/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const userId = request.user.sub;
    const [evaluated, scope] = await Promise.all([evaluateModuleForUser(id, userId), loadEnrollmentScope(userId)]);
    if (!evaluated) throw new NotFoundError("Módulo");
    const { module: mod, courses, results } = evaluated;

    const items = results.map((r) => {
      const course = courses.find((c) => c.id === r.courseId)!;
      return {
        ...r,
        id: course.id,
        title: course.title,
        description: course.description,
        categories: flat(course),
        isEnrolled: scope.courseIds.has(course.id),
        nextLessonId: nextPendingLesson(
          course.lessons.map((c) => c.id),
          evaluated.done,
        ),
      };
    });

    return {
      id: mod.id,
      title: mod.title,
      description: mod.description,
      categories: flat(mod),
      enrollment: enrollmentOf(scope.direct.modules.has(mod.id), scope.moduleIds.has(mod.id)),
      progress: summarize(results),
      courses: items,
      currentCourseId: items.find((c) => c.status === "AVAILABLE")?.id ?? null,
    };
  });

  app.get("/formations/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const userId = request.user.sub;
    const formation = await prisma.formation.findFirst({
      where: { id, ...VISIBLE },
      select: {
        id: true,
        title: true,
        description: true,
        ...categoriesSelect,
        modules: { where: { module: VISIBLE }, orderBy: { orderIndex: "asc" }, select: { moduleId: true } },
      },
    });
    if (!formation) throw new NotFoundError("Formação");
    const scope = await loadEnrollmentScope(userId);

    const modules = [];
    const allResults = [];
    for (const { moduleId } of formation.modules) {
      const evaluated = await evaluateModuleForUser(moduleId, userId);
      if (!evaluated) continue;
      allResults.push(...evaluated.results);
      modules.push({
        id: evaluated.module.id,
        title: evaluated.module.title,
        description: evaluated.module.description,
        categories: flat(evaluated.module),
        isEnrolled: scope.moduleIds.has(evaluated.module.id),
        progress: summarize(evaluated.results),
      });
    }

    const direct = scope.direct.formations.has(formation.id);
    return {
      id: formation.id,
      title: formation.title,
      description: formation.description,
      categories: flat(formation),
      enrollment: enrollmentOf(direct, direct),
      progress: summarize(allResults),
      modules,
    };
  });

  app.get("/courses/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const userId = request.user.sub;
    const course = await prisma.course.findFirst({
      where: { id, ...VISIBLE },
      select: {
        id: true,
        title: true,
        description: true,
        ...categoriesSelect,
        lessons: { where: ACTIVE_LESSON, orderBy: { orderIndex: "asc" }, select: { id: true, title: true } },
        _count: { select: { flashcards: true, quizzes: { where: { isPublished: true } } } },
      },
    });
    if (!course) throw new NotFoundError("Curso");

    const lessonIds = course.lessons.map((c) => c.id);
    const [access, scope] = await Promise.all([
      getCourseAccess(course.id, userId, lessonIds),
      loadEnrollmentScope(userId),
    ]);
    const completion = courseCompletion(lessonIds, access.done, access.quizzes);
    const isEnrolled = scope.courseIds.has(course.id);

    return {
      id: course.id,
      title: course.title,
      description: course.description,
      categories: flat(course),
      ...completion,
      enrollment: enrollmentOf(scope.direct.courses.has(course.id), isEnrolled),
      isUnlocked: access.isUnlocked,
      isAccessible: isEnrolled && access.isAccessible,
      modules: access.modules,
      nextLessonId: nextPendingLesson(lessonIds, access.done),
      flashcardCount: course._count.flashcards,
      quizCount: course._count.quizzes,
      lessons: course.lessons.map((c, index) => ({
        id: c.id,
        title: c.title,
        position: index + 1,
        isCompleted: access.done.has(c.id),
      })),
    };
  });

  app.get("/lessons/:id", async (request) => {
    const { id } = idParams.parse(request.params);
    const userId = request.user.sub;
    const lesson = await prisma.lesson.findFirst({
      where: { id, ...ACTIVE_LESSON, course: VISIBLE },
      select: { id: true, title: true, contentMd: true, courseId: true, course: { select: { id: true, title: true } } },
    });
    if (!lesson) throw new NotFoundError("Aula");

    const siblings = await prisma.lesson.findMany({
      where: { courseId: lesson.courseId, ...ACTIVE_LESSON },
      orderBy: { orderIndex: "asc" },
      select: { id: true },
    });
    const ids = siblings.map((s) => s.id);
    const access = await assertCanStudy(lesson.courseId, userId, ids);

    await prisma.lessonView.upsert({
      where: { userId_lessonId: { userId, lessonId: id } },
      create: { userId, lessonId: id },
      update: { lastViewedAt: new Date() },
    });

    const index = ids.indexOf(id);
    return {
      id: lesson.id,
      title: lesson.title,
      contentMd: lesson.contentMd,
      course: lesson.course,
      position: index + 1,
      total: ids.length,
      prevId: ids[index - 1] ?? null,
      nextId: ids[index + 1] ?? null,
      isCompleted: access.done.has(id),
    };
  });

  const toggleCompletion = async (lessonId: string, userId: string, complete: boolean) => {
    const lesson = await prisma.lesson.findFirst({
      where: { id: lessonId, ...ACTIVE_LESSON, course: VISIBLE },
      select: { courseId: true },
    });
    if (!lesson) throw new NotFoundError("Aula");

    const siblings = await prisma.lesson.findMany({
      where: { courseId: lesson.courseId, ...ACTIVE_LESSON },
      orderBy: { orderIndex: "asc" },
      select: { id: true },
    });
    const ids = siblings.map((s) => s.id);
    await assertCanStudy(lesson.courseId, userId, ids);

    if (complete) {
      await prisma.lessonProgress.upsert({
        where: { userId_lessonId: { userId, lessonId } },
        create: { userId, lessonId },
        update: {},
      });
    } else {
      await prisma.lessonProgress.deleteMany({ where: { userId, lessonId } });
    }

    const [done, quizzes] = await Promise.all([completedSet(userId, ids), courseQuizRequirement(lesson.courseId, userId)]);
    return {
      lessonId,
      isCompleted: done.has(lessonId),
      course: { id: lesson.courseId, ...courseCompletion(ids, done, quizzes) },
      nextLessonId: nextPendingLesson(ids, done),
    };
  };

  app.post("/lessons/:id/complete", async (request) =>
    toggleCompletion(idParams.parse(request.params).id, request.user.sub, true),
  );
  app.delete("/lessons/:id/complete", async (request) =>
    toggleCompletion(idParams.parse(request.params).id, request.user.sub, false),
  );

  app.get("/dashboard", async (request) => {
    const userId = request.user.sub;
    const scope = await loadEnrollmentScope(userId);

    const [enrolledCourses, progress, views, enrolledModules, enrolledFormations] = await Promise.all([
      prisma.course.findMany({
        where: { id: { in: [...scope.courseIds] }, ...VISIBLE },
        select: {
          id: true,
          title: true,
          ...categoriesSelect,
          lessons: { where: ACTIVE_LESSON, orderBy: { orderIndex: "asc" }, select: { id: true, title: true } },
          ...requiredQuizzesSelect,
        },
      }),
      prisma.lessonProgress.findMany({
        where: { userId, lesson: { ...ACTIVE_LESSON, courseId: { in: [...scope.courseIds] }, course: VISIBLE } },
        select: { lessonId: true, completedAt: true, lesson: { select: { courseId: true, title: true } } },
        orderBy: { completedAt: "desc" },
      }),
      prisma.lessonView.findMany({
        where: { userId, lesson: { ...ACTIVE_LESSON, courseId: { in: [...scope.courseIds] }, course: VISIBLE } },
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

    const lastActivity = new Map<string, Date>();
    const bump = (courseId: string, at: Date) => {
      const prev = lastActivity.get(courseId);
      if (!prev || at > prev) lastActivity.set(courseId, at);
    };
    progress.forEach((p) => bump(p.lesson.courseId, p.completedAt));
    views.forEach((v) => bump(v.lesson.courseId, v.lastViewedAt));

    const done = new Set(progress.map((p) => p.lessonId));
    const passedQuizzes = await passedQuizSet(
      userId,
      enrolledCourses.flatMap((c) => c.quizzes.map((q) => q.id)),
    );
    const cards = enrolledCourses
      .map((course) => {
        const ids = course.lessons.map((c) => c.id);
        const completion = courseCompletion(ids, done, {
          requiredIds: course.quizzes.map((q) => q.id),
          passed: passedQuizzes,
        });
        const nextId = nextPendingLesson(ids, done);
        return {
          id: course.id,
          title: course.title,
          categories: flat(course),
          ...completion,
          isDirect: scope.direct.courses.has(course.id),
          lastActivity: lastActivity.get(course.id) ?? null,
          next: nextId ? { id: nextId, title: course.lessons.find((c) => c.id === nextId)?.title ?? "" } : null,
        };
      })
      .sort(
        (a, b) =>
          (b.lastActivity?.getTime() ?? 0) - (a.lastActivity?.getTime() ?? 0) || a.title.localeCompare(b.title, "pt-BR"),
      );

    const completed = cards.filter((c) => c.isCompleted);
    const inProgress = cards.filter((c) => !c.isCompleted && c.completedLessons > 0);
    const notStarted = cards.filter((c) => !c.isCompleted && c.completedLessons === 0);

    // "Continue de onde parou": só cursos com pelo menos uma aula concluída.
    const resume = [];
    for (const c of inProgress) {
      if (resume.length >= 6 || !c.next) continue;
      const course = enrolledCourses.find((x) => x.id === c.id)!;
      const access = await getCourseAccess(c.id, userId, course.lessons.map((l) => l.id));
      if (!access.isAccessible) continue;
      resume.push({
        courseId: c.id,
        courseTitle: c.title,
        lesson: c.next,
        completedLessons: c.completedLessons,
        totalLessons: c.totalLessons,
        isStarted: c.completedLessons > 0 || c.lastActivity !== null,
      });
    }

    const moduleProgress = async (moduleId: string) => {
      const evaluated = await evaluateModuleForUser(moduleId, userId);
      return evaluated ? summarize(evaluated.results) : null;
    };
    const modules = await Promise.all(
      enrolledModules.map(async (m) => ({ id: m.id, title: m.title, categories: flat(m), progress: await moduleProgress(m.id) })),
    );
    const formations = await Promise.all(
      enrolledFormations.map(async (f) => {
        const links = await prisma.formationModule.findMany({
          where: { formationId: f.id, module: VISIBLE },
          select: { moduleId: true },
        });
        const results = [];
        for (const { moduleId } of links) {
          const evaluated = await evaluateModuleForUser(moduleId, userId);
          if (evaluated) results.push(...evaluated.results);
        }
        return { id: f.id, title: f.title, categories: flat(f), progress: summarize(results) };
      }),
    );

    const titleOf = new Map(enrolledCourses.map((c) => [c.id, c.title]));
    const startedIds = cards.filter((c) => c.completedLessons > 0 || c.lastActivity !== null).map((c) => c.id);
    const now = new Date();
    const [deck, scheduled] = startedIds.length
      ? await Promise.all([
          prisma.flashcard.findMany({ where: { courseId: { in: startedIds } }, select: { id: true, courseId: true } }),
          prisma.flashcardReview.findMany({
            where: { userId, dueAt: { gt: now }, flashcard: { courseId: { in: startedIds } } },
            select: { flashcardId: true },
          }),
        ])
      : [[], []];
    const notDue = new Set(scheduled.map((r) => r.flashcardId));
    const duePerCourse = new Map<string, number>();
    deck.forEach((card) => {
      if (!notDue.has(card.id)) duePerCourse.set(card.courseId, (duePerCourse.get(card.courseId) ?? 0) + 1);
    });
    const flashcards = {
      due: [...duePerCourse.values()].reduce((sum, n) => sum + n, 0),
      courses: [...duePerCourse.entries()]
        .map(([id, due]) => ({ id, title: titleOf.get(id) ?? "", due }))
        .sort((a, b) => b.due - a.due)
        .slice(0, 4),
    };
    return {
      flashcards,
      stats: {
        completedLessons: done.size,
        completedCourses: completed.length,
        inProgressCourses: inProgress.length,
        enrollments: scope.direct.courses.size + scope.direct.modules.size + scope.direct.formations.size,
      },
      enrollments: {
        formations,
        modules,
        courses: cards.filter((c) => c.isDirect),
      },
      resume,
      inProgress,
      notStarted,
      completed,
      recent: progress.slice(0, 8).map((p) => ({
        lessonId: p.lessonId,
        lessonTitle: p.lesson.title,
        courseId: p.lesson.courseId,
        courseTitle: titleOf.get(p.lesson.courseId) ?? "",
        completedAt: p.completedAt,
      })),
    };
  });
}

