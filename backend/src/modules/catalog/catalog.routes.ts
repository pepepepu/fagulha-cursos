import type { FastifyInstance } from "fastify";
import { prisma } from "../../lib/prisma";
import { ACTIVE_LESSON, VISIBLE, categoriesSelect, flattenCategories } from "../content/content.queries";
import { loadEnrollmentScope } from "../progress/enrollment.scope";

export async function catalogRoutes(app: FastifyInstance) {
  app.get("/", { preHandler: app.authenticate }, async (request) => {
    const [scope, categories, formations, modules, courses] = await Promise.all([
      loadEnrollmentScope(request.user.sub),
      prisma.category.findMany({ select: { slug: true, name: true, icon: true, color: true }, orderBy: { name: "asc" } }),

      prisma.formation.findMany({
        where: VISIBLE,
        orderBy: { title: "asc" },
        select: {
          id: true,
          slug: true,
          title: true,
          description: true,
          ...categoriesSelect,
          _count: { select: { modules: { where: { module: VISIBLE } } } },
        },
      }),

      prisma.module.findMany({
        where: VISIBLE,
        orderBy: { title: "asc" },
        select: {
          id: true,
          slug: true,
          title: true,
          description: true,
          ...categoriesSelect,
          formations: {
            where: { formation: VISIBLE },
            select: { formation: { select: { id: true, title: true } } },
          },
          _count: { select: { courses: { where: { course: VISIBLE } } } },
        },
      }),

      prisma.course.findMany({
        where: VISIBLE,
        orderBy: { title: "asc" },
        select: {
          id: true,
          slug: true,
          title: true,
          description: true,
          ...categoriesSelect,
          modules: {
            where: { module: VISIBLE },
            select: { module: { select: { id: true, title: true } } },
          },
          _count: { select: { lessons: { where: ACTIVE_LESSON } } },
        },
      }),
    ]);

    return {
      categories,
      formations: formations.map(({ _count, ...f }) => ({
        ...f,
        categories: flattenCategories(f),
        moduleCount: _count.modules,
        isEnrolled: scope.direct.formations.has(f.id),
      })),
      modules: modules.map(({ _count, formations: parents, ...m }) => ({
        ...m,
        categories: flattenCategories(m),
        formations: parents.map((p) => p.formation),
        courseCount: _count.courses,
        isEnrolled: scope.moduleIds.has(m.id),
      })),
      courses: courses.map(({ _count, modules: parents, ...c }) => ({
        ...c,
        categories: flattenCategories(c),
        modules: parents.map((p) => p.module),
        lessonCount: _count.lessons,
        isEnrolled: scope.courseIds.has(c.id),
      })),
    };
  });
}
