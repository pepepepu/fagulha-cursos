import { Cards, CheckCircle, Circle, ListChecks, Lock, type Icon } from "@phosphor-icons/react";
import { Link, NavLink } from "react-router";
import type { LearnCourse } from "../../api/learn";
import { useShell } from "../../layout/AppShell";
import { coursePath, learnPath, type CourseSection } from "../../lib/paths";
import { ListPane } from "../../components/ScrollPane";
import { ProgressTally, TallyRow } from "../../components/learn/ProgressTally";

export function LessonColumn({
  course,
  selectedId,
  section,
  fromModule,
}: {
  course: LearnCourse;
  selectedId?: string;
  section?: CourseSection;
  fromModule: string | null;
}) {
  const { showContent } = useShell();
  const parent = course.modules.find((m) => m.module.id === fromModule) ?? course.modules[0];
  const practice: { id: CourseSection; label: string; icon: Icon; count: number }[] = [
    { id: "quizzes", label: "Questionários", icon: ListChecks, count: course.quizCount },
    { id: "flashcards", label: "Flashcards", icon: Cards, count: course.flashcardCount },
  ];
  const availablePractice = course.isAccessible ? practice.filter((item) => item.count > 0) : [];

  return (
    <ListPane
      head={
        <>
          <div className="panel-header">
            <div>
              {parent && (
                <Link to={learnPath("module", parent.module.id)} className="eyebrow eyebrow--link">
                  {parent.module.title}
                </Link>
              )}
              <h2>{course.title}</h2>
            </div>
          </div>

          <div className="card stack">
            <ProgressTally
              label={course.isCompleted ? "Curso concluído" : "Progresso do curso"}
              done={course.completedLessons}
              total={course.totalLessons}
              barLabel="Progresso do curso"
            />
            {course.requiredQuizzes > 0 && (
              <TallyRow label="Questionários obrigatórios" value={`${course.passedQuizzes}/${course.requiredQuizzes}`} />
            )}
          </div>
        </>
      }
    >
      <ol className="lesson-list">
        {course.lessons.map((lesson) => (
          <li key={lesson.id}>
            {course.isAccessible ? (
              <NavLink
                to={coursePath(course.id, { target: lesson.id, from: fromModule })}
                className="lesson-list__item"
                aria-current={lesson.id === selectedId ? "page" : undefined}
                data-done={lesson.isCompleted}
                onClick={showContent}
              >
                {lesson.isCompleted ? <CheckCircle size={20} weight="fill" /> : <Circle size={20} />}
                <span>
                  {lesson.position}. {lesson.title}
                </span>
              </NavLink>
            ) : (
              <span className="lesson-list__item" aria-disabled="true">
                <Lock size={18} weight="duotone" />
                <span>
                  {lesson.position}. {lesson.title}
                </span>
              </span>
            )}
          </li>
        ))}
      </ol>
      {availablePractice.length > 0 && (
        <nav className="practice-nav" aria-label="Prática do curso">
          <span className="practice-nav__title">Praticar</span>
          {availablePractice.map(({ id, label, icon: Glyph, count }) => (
            <NavLink
              key={id}
              to={coursePath(course.id, { target: id, from: fromModule })}
              className="lesson-list__item"
              aria-current={section === id ? "page" : undefined}
              onClick={showContent}
            >
              <Glyph size={20} />
              <span>{label}</span>
              <span className="pill">{count}</span>
            </NavLink>
          ))}
        </nav>
      )}
    </ListPane>
  );
}
