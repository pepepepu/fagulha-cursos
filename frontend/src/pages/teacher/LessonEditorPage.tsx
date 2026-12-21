import { useParams } from "react-router";
import { adminApi } from "../../api/admin";
import { isNotFoundError } from "../../api/client";
import { LessonNav } from "../../components/teacher/LessonNav";
import { useQuery } from "../../hooks/useQuery";
import { AppShell } from "../../layout/AppShell";
import { NotFoundPage } from "../NotFoundPage";
import { LessonEditor } from "./LessonEditor";

export function LessonEditorPage() {
  const { courseId = "", lessonId = "new" } = useParams();
  const course = useQuery(`admin:detail:courses:${courseId}`, () => adminApi.get("courses", courseId));

  if (isNotFoundError(course.error))
    return (
      <NotFoundPage what={{ singular: "curso", article: "o" }} back={{ to: "/teacher/courses", label: "Voltar para cursos" }} />
    );

  return (
    <AppShell
      initialMobilePane="content"
      listScroll="content"
      list={
        <LessonNav
          courseId={courseId}
          courseTitle={course.data?.title}
          lessons={course.data?.children ?? []}
          selectedId={lessonId}
        />
      }
    >
      <LessonEditor
        key={lessonId}
        courseId={courseId}
        lessonId={lessonId}
        courseTitle={course.data?.title}
        onChanged={() => void course.reload()}
      />
    </AppShell>
  );
}
