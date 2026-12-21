import { ArrowRight, PlayCircle } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import type { CategoryRef } from "../../api/catalog";
import type { Dashboard, DashboardCourse, DashboardEnrollment } from "../../api/learn";
import { CategoryBadges } from "../../components/CategoryBadge";
import { LEVEL_LABEL, LevelShape, type Level } from "../../components/LevelShape";
import { ProgressBar, ProgressRing } from "../../components/Progress";
import { coursePath, learnPath } from "../../lib/paths";
import { plural } from "../../lib/plural";
import { onlyQuizzesLeft, ratioOf } from "../../lib/progress";

const QUIZZES_LEFT = "Faltam os questionários obrigatórios";

function ProgressCard({
  to,
  level,
  title,
  categories,
  ratio,
  above,
  below,
  pill,
  note,
  aside,
}: {
  to: string;
  level: Level;
  title: string;
  categories: CategoryRef[];
  ratio: number;
  above?: ReactNode;
  below?: ReactNode;
  pill: string;
  note: string | null;
  aside?: ReactNode;
}) {
  return (
    <Link to={to} className="catalog-card catalog-card--link">
      <LevelShape level={level} category={categories[0]} size={48} />
      <span className="catalog-card__body">
        {above}
        <span className="catalog-card__title">{title}</span>
        {below}
        <ProgressBar value={ratio} label={`Progresso em ${title}`} />
        <span className="catalog-card__meta">
          <span className="pill">{pill}</span>
          {note && <span>{note}</span>}
        </span>
      </span>
      {aside}
    </Link>
  );
}

const percent = (ratio: number) => `${Math.round(ratio * 100)}%`;

export function TrackEnrollmentCard({ level, item }: { level: "formation" | "module"; item: DashboardEnrollment }) {
  const { progress } = item;
  const ratio = progress?.ratio ?? 0;
  return (
    <ProgressCard
      to={learnPath(level, item.id)}
      level={level}
      title={item.title}
      categories={item.categories}
      ratio={ratio}
      above={<span className="eyebrow">{LEVEL_LABEL[level]}</span>}
      pill={`${percent(ratio)} das aulas`}
      note={
        progress &&
        `${progress.completedCourses}/${plural(progress.totalCourses, "curso concluído", "cursos concluídos")}`
      }
    />
  );
}

export function CourseEnrollmentCard({ course }: { course: DashboardCourse }) {
  const ratio = ratioOf(course.completedLessons, course.totalLessons);
  return (
    <ProgressCard
      to={learnPath("course", course.id)}
      level="course"
      title={course.title}
      categories={course.categories}
      ratio={ratio}
      above={<span className="eyebrow">{LEVEL_LABEL.course}</span>}
      pill={percent(ratio)}
      note={`${course.completedLessons}/${plural(course.totalLessons, "aula", "aulas")}`}
    />
  );
}

export function CourseProgressCard({ course }: { course: DashboardCourse }) {
  const note = course.isCompleted
    ? "Concluído"
    : course.next
      ? `Próxima: ${course.next.title}`
      : onlyQuizzesLeft(course)
        ? QUIZZES_LEFT
        : null;
  return (
    <ProgressCard
      to={coursePath(course.id, { target: course.next?.id })}
      level="course"
      title={course.title}
      categories={course.categories}
      ratio={ratioOf(course.completedLessons, course.totalLessons)}
      below={<CategoryBadges categories={course.categories} />}
      pill={`${course.completedLessons}/${course.totalLessons}`}
      note={note}
      aside={course.isCompleted && <ProgressRing value={1} size={44} stroke={5} label="Concluído" />}
    />
  );
}

export function ResumeCard({ item }: { item: Dashboard["resume"][number] }) {
  const { courseId, courseTitle, lesson, completedLessons, totalLessons, pendingQuizzes } = item;
  return (
    <Link to={coursePath(courseId, { target: lesson?.id ?? "quizzes" })} className="resume-card">
      <span className="resume-card__head">
        <span className="resume-card__icon" aria-hidden="true">
          <PlayCircle size={22} weight="duotone" />
        </span>
        <span className="resume-card__heading">
          <span className="eyebrow">{courseTitle}</span>
          <span className="resume-card__title">{lesson?.title ?? QUIZZES_LEFT}</span>
        </span>
      </span>
      <ProgressBar value={ratioOf(completedLessons, totalLessons)} label={`Progresso em ${courseTitle}`} />
      <span className="resume-card__foot">
        <span className="muted">
          {lesson
            ? `${completedLessons}/${plural(totalLessons, "aula", "aulas")}`
            : plural(pendingQuizzes, "questionário pendente", "questionários pendentes")}
        </span>
        <span className="resume-card__cta">
          Retomar <ArrowRight size={16} weight="bold" />
        </span>
      </span>
    </Link>
  );
}
