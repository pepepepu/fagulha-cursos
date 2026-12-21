import { prisma } from "../../lib/prisma";
import { VISIBLE } from "../content/content.queries";

export const ENROLL_MESSAGE =
  "Matricule-se neste curso (ou em um módulo/formação que o inclua) para estudar e salvar seu progresso";

export type EnrollmentScope = {
  direct: { formations: Set<string>; modules: Set<string>; courses: Set<string> };
  moduleIds: Set<string>;
  courseIds: Set<string>;
};

export async function loadEnrollmentScope(userId: string): Promise<EnrollmentScope> {
  const [courses, modules, formations] = await Promise.all([
    prisma.courseEnrollment.findMany({ where: { userId }, select: { courseId: true } }),
    prisma.moduleEnrollment.findMany({ where: { userId }, select: { moduleId: true } }),
    prisma.formationEnrollment.findMany({ where: { userId }, select: { formationId: true } }),
  ]);

  const direct = {
    courses: new Set(courses.map((c) => c.courseId)),
    modules: new Set(modules.map((m) => m.moduleId)),
    formations: new Set(formations.map((f) => f.formationId)),
  };

  const fromFormations =
    direct.formations.size === 0
      ? []
      : await prisma.formationModule.findMany({
          where: { formationId: { in: [...direct.formations] }, formation: VISIBLE, module: VISIBLE },
          select: { moduleId: true },
        });
  const moduleIds = new Set([...direct.modules, ...fromFormations.map((m) => m.moduleId)]);

  const fromModules =
    moduleIds.size === 0
      ? []
      : await prisma.moduleCourse.findMany({
          where: { moduleId: { in: [...moduleIds] }, module: VISIBLE, course: VISIBLE },
          select: { courseId: true },
        });
  const courseIds = new Set([...direct.courses, ...fromModules.map((c) => c.courseId)]);

  return { direct, moduleIds, courseIds };
}
