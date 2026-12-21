import { Navigate, useParams, useSearchParams } from "react-router";
import { isNotFoundError } from "../../api/client";
import { learnApi, type LearnCourse } from "../../api/learn";
import { FormErrors } from "../../components/FormErrors";
import { EmptyState, LoadingState } from "../../components/StateViews";
import { useQuery } from "../../hooks/useQuery";
import { AppShell } from "../../layout/AppShell";
import { coursePath, type CourseSection } from "../../lib/paths";
import { onlyQuizzesLeft } from "../../lib/progress";
import { NotFoundPage } from "../NotFoundPage";
import { CourseLanding, LockedCourse } from "./CourseAccess";
import { FlashcardsStudy } from "./FlashcardsStudy";
import { LessonColumn } from "./LessonColumn";
import { LessonReader } from "./LessonReader";
import { QuizList } from "./QuizList";
import { QuizTaker } from "./QuizTaker";

type View = { section?: CourseSection; lessonId?: string; quizId?: string; fromModule: string | null };

const entryTarget = (course: LearnCourse) =>
  course.nextLessonId ?? (onlyQuizzesLeft(course) ? "quizzes" : course.lessons[0]?.id);

export function CoursePage({ section }: { section?: CourseSection }) {
  const { courseId = "", lessonId, quizId } = useParams();
  const [params] = useSearchParams();
  const fromModule = params.get("from");
  const course = useQuery(`learn:course:${courseId}`, () => learnApi.course(courseId));
  const data = course.data;

  if (isNotFoundError(course.error)) return <NotFoundPage what={{ singular: "curso", article: "o" }} />;

  if (data?.isAccessible && !lessonId && !section) {
    const target = entryTarget(data);
    if (target) return <Navigate to={coursePath(courseId, { target, from: fromModule })} replace />;
  }

  return (
    <AppShell
      initialMobilePane="content"
      listScroll="content"
      list={
        data ? (
          <LessonColumn course={data} selectedId={lessonId} section={section} fromModule={fromModule} />
        ) : course.error === null ? (
          <LoadingState label="Carregando aulas…" />
        ) : null
      }
    >
      {course.error !== null && !data && <FormErrors error={course.error} onRetry={() => void course.reload()} />}
      {data && <CourseContent course={data} view={{ section, lessonId, quizId, fromModule }} />}
    </AppShell>
  );
}

function CourseContent({ course, view }: { course: LearnCourse; view: View }) {
  const { section, lessonId, quizId, fromModule } = view;

  if (!course.enrollment.isEnrolled) return <CourseLanding course={course} />;
  if (!course.isAccessible) return <LockedCourse course={course} />;

  if (section === "flashcards")
    return <FlashcardsStudy key={course.id} courseId={course.id} courseTitle={course.title} />;

  if (section === "quizzes")
    return quizId ? (
      <QuizTaker key={quizId} quizId={quizId} backTo={coursePath(course.id, { target: "quizzes", from: fromModule })} />
    ) : (
      <QuizList courseId={course.id} courseTitle={course.title} fromModule={fromModule} />
    );

  if (!lessonId) return <EmptyState title="Este curso ainda não tem aulas" description="Quando houver, elas aparecem aqui." />;

  if (!course.lessons.some((lesson) => lesson.id === lessonId))
    return (
      <NotFoundPage
        inline
        what={{ singular: "aula", article: "a" }}
        back={{ to: coursePath(course.id, { from: fromModule }), label: "Ir para o curso" }}
      />
    );

  return <LessonReader key={lessonId} course={course} lessonId={lessonId} fromModule={fromModule} />;
}
