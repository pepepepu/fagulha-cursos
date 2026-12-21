import { ForbiddenError, NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { ENROLL_MESSAGE, loadEnrollmentScope } from "./enrollment";
import { ACTIVE_LESSON, VISIBLE, getCourseAccess } from "./progress.repository";

export const LOCKED_MESSAGE = "Conclua os cursos anteriores do módulo para desbloquear este curso";

export async function assertCourseStudyAccess(courseId: string, userId: string) {
  const course = await prisma.course.findFirst({
    where: { id: courseId, ...VISIBLE },
    select: { id: true, lessons: { where: ACTIVE_LESSON, orderBy: { orderIndex: "asc" }, select: { id: true } } },
  });
  if (!course) throw new NotFoundError("Curso");
  const scope = await loadEnrollmentScope(userId);
  if (!scope.courseIds.has(courseId)) throw new ForbiddenError(ENROLL_MESSAGE);
  const access = await getCourseAccess(courseId, userId, course.lessons.map((l) => l.id));
  if (!access.isAccessible) throw new ForbiddenError(LOCKED_MESSAGE);
  return access;
}
