import { Lock } from "@phosphor-icons/react";
import { Link } from "react-router";
import type { LearnCourse } from "../../api/learn";
import { useOverviewEnter } from "../../hooks/useOverviewEnter";
import { learnPath } from "../../lib/paths";
import { plural } from "../../lib/plural";
import { BackButton } from "../../components/BackButton";
import { EnrollButton } from "../../components/EnrollButton";
import { LevelShape } from "../../components/LevelShape";
import { OverviewHeader } from "../../components/learn/OverviewHeader";

export function CourseLanding({ course }: { course: LearnCourse }) {
  const ref = useOverviewEnter<HTMLDivElement>(course.id);
  return (
    <div ref={ref} className="page page--choreo">
      <BackButton to="/courses" label="Cursos" />
      <OverviewHeader
        level="course"
        eyebrow={`Curso · ${plural(course.totalLessons, "aula", "aulas")}`}
        title={course.title}
        description={course.description}
        categories={course.categories}
      />

      <EnrollButton type="courses" id={course.id} title={course.title} enrollment={course.enrollment} />

      {course.completedLessons > 0 && (
        <p className="notice">
          Você já tem {course.completedLessons} de {plural(course.totalLessons, "aula concluída", "aulas concluídas")}{" "}
          aqui. Ao se matricular de novo, continua de onde parou.
        </p>
      )}

      {course.modules.length > 0 && (
        <section className="card stack">
          <h2 className="card__title">Este curso faz parte de</h2>
          <p className="muted">Matricular-se no módulo inteiro também libera este curso, na ordem da trilha.</p>
          <ul className="steps">
            {course.modules.map((m) => (
              <li key={m.module.id}>
                <Link to={learnPath("module", m.module.id)}>{m.module.title}</Link> (curso {m.position})
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function LockedCourse({ course }: { course: LearnCourse }) {
  return (
    <div className="page">
      <BackButton to="/courses" label="Cursos" />
      <div className="empty card">
        <LevelShape level="course" icon={Lock} size={64} />
        <h2>{course.title} ainda está bloqueado</h2>
        <p className="muted">
          Sua matrícula está ativa, mas este curso segue a ordem da trilha: conclua os cursos anteriores em um dos
          módulos abaixo para desbloquear.
        </p>
        <EnrollButton type="courses" id={course.id} title={course.title} enrollment={course.enrollment} />
      </div>
      {course.modules.map((m) => (
        <section key={m.module.id} className="card stack">
          <h3>
            Em <Link to={learnPath("module", m.module.id)}>{m.module.title}</Link> (posição {m.position})
          </h3>
          <ul className="steps">
            {m.missing.map((missing) => (
              <li key={missing.id}>
                Concluir <Link to={learnPath("course", missing.id)}>{missing.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
