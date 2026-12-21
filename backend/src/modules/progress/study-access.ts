import { ForbiddenError, NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { ACTIVE_LESSON, VISIBLE } from "../content/content.queries";
import { ENROLL_MESSAGE, loadEnrollmentScope } from "./enrollment.scope";
import { getCourseAccess } from "./progress.repository";

const LOCKED_MESSAGE = "Conclua os cursos anteriores do módulo para desbloquear este curso";

export async function assertCourseStudyAccess(courseId: string, userId: string) {
  const course = await prisma.course.findFirst({
    where: { id: courseId, ...VISIBLE },
    select: { id: true, lessons: { where: ACTIVE_LESSON, orderBy: { orderIndex: "asc" }, select: { id: true } } },
  });
  if (!course) throw new NotFoundError("Curso");
  const scope = await loadEnrollmentScope(userId);
  if (!scope.courseIds.has(courseId)) throw new ForbiddenError(ENROLL_MESSAGE);
  const lessonIds = course.lessons.map((lesson) => lesson.id);
  const access = await getCourseAccess(courseId, userId, lessonIds);
  if (!access.isAccessible) throw new ForbiddenError(LOCKED_MESSAGE);
  return { ...access, lessonIds };
}
