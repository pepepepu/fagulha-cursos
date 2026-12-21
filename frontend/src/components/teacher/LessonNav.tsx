import { ArrowLeft, Plus } from "@phosphor-icons/react";
import { Link, NavLink } from "react-router";
import type { ChildRef } from "../../api/admin";
import { useShell } from "../../layout/AppShell";
import { ListPane } from "../ScrollPane";
import { StatusPill } from "./StatusPill";

export function LessonNav({
  courseId,
  courseTitle = "Curso",
  lessons,
  selectedId,
}: {
  courseId: string;
  courseTitle?: string;
  lessons: ChildRef[];
  selectedId: string;
}) {
  const { showContent } = useShell();
  const lessonPath = (id: string) => `/teacher/courses/${courseId}/lessons/${id}`;

  return (
    <ListPane
      head={
        <div className="panel-header">
          <div>
            <Link to={`/teacher/courses/${courseId}`} className="back-link">
              <ArrowLeft size={16} /> Voltar ao curso
            </Link>
            <h2>{courseTitle}</h2>
          </div>
        </div>
      }
    >
      <div className="admin-list">
        {lessons.map((lesson, index) => (
          <NavLink
            key={lesson.id}
            to={lessonPath(lesson.id)}
            className="admin-list__item"
            aria-current={lesson.id === selectedId ? "page" : undefined}
            onClick={showContent}
          >
            <span className="order-list__pos">{index + 1}</span>
            <span className="admin-list__text">
              <span className="admin-list__title">{lesson.title}</span>
              {lesson.isArchived && <StatusPill item={{ isPublished: false, isArchived: true }} />}
            </span>
          </NavLink>
        ))}
        <Link
          to={lessonPath("new")}
          className="admin-list__item admin-list__item--new"
          aria-current={selectedId === "new" ? "page" : undefined}
          onClick={showContent}
        >
          <Plus size={18} weight="bold" /> Nova aula
        </Link>
      </div>
    </ListPane>
  );
}
