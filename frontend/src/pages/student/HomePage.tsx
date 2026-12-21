import {
  BookOpenText,
  CheckCircle,
  Lightning,
  PlayCircle,
  SealCheck,
  TrendUp,
  Trophy,
  type Icon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { learnApi, type Dashboard } from "../../api/learn";
import { useAuth } from "../../auth/useAuth";
import { FormErrors } from "../../components/FormErrors";
import { LevelShape } from "../../components/LevelShape";
import { OverviewStat } from "../../components/OverviewStat";
import { PageHeader } from "../../components/PageHeader";
import { StaggerList } from "../../components/StaggerList";
import { LoadingState } from "../../components/StateViews";
import { useQuery } from "../../hooks/useQuery";
import { AppShell } from "../../layout/AppShell";
import { firstName } from "../../lib/format";
import { pluralize } from "../../lib/plural";
import { CourseEnrollmentCard, CourseProgressCard, ResumeCard, TrackEnrollmentCard } from "./HomeCards";

export function HomePage() {
  const { user } = useAuth();
  const dash = useQuery("learn:dashboard", () => learnApi.dashboard());
  const data = dash.data;
  const name = firstName(user?.name);
  const noEnrollments = data?.stats.enrollments === 0;

  return (
    <AppShell>
      <div className="page page--wide dashboard">
        <PageHeader
          eyebrow="Início"
          title={name ? `Olá, ${name}.` : "Olá."}
          subtitle={noEnrollments ? "Escolha por onde começar a estudar." : "Retome seus estudos de onde parou."}
        />

        {!data && dash.error !== null && <FormErrors error={dash.error} onRetry={() => void dash.reload()} />}
        {!data && dash.error === null && <LoadingState label={["Carregando seus estudos…", "Calculando seu progresso…"]} />}
        {data && (noEnrollments ? <FirstSteps /> : <Overview data={data} />)}
      </div>
    </AppShell>
  );
}

function FirstSteps() {
  return (
    <div className="empty card">
      <LevelShape level="formation" size={64} />
      <h2>Você ainda não tem nenhuma matrícula</h2>
      <p className="muted">
        Explore o catálogo e use <strong>Matricule-se</strong> numa formação, num módulo ou num curso. É a matrícula que
        salva o seu progresso.
      </p>
      <div className="form-actions form-actions--center">
        <Link to="/formations" className="btn btn--primary">
          Ver formações
        </Link>
        <Link to="/modules" className="btn">
          Ver módulos
        </Link>
        <Link to="/courses" className="btn">
          Ver cursos
        </Link>
      </div>
    </div>
  );
}

function Overview({ data }: { data: Dashboard }) {
  const { stats, enrollments, inProgress, completed } = data;
  const resume = data.resume.filter((item) => item.completedLessons > 0);

  return (
    <>
      <StaggerList animationKey="dash-stats" className="stat-grid stat-grid--four">
        <OverviewStat
          icon={SealCheck}
          value={stats.enrollments}
          label={pluralize(stats.enrollments, "matrícula", "matrículas")}
        />
        <OverviewStat
          icon={Lightning}
          value={stats.inProgressCourses}
          label={pluralize(stats.inProgressCourses, "curso em andamento", "cursos em andamento")}
        />
        <OverviewStat
          icon={BookOpenText}
          value={stats.completedLessons}
          label={pluralize(stats.completedLessons, "aula concluída", "aulas concluídas")}
        />
        <OverviewStat
          icon={Trophy}
          value={stats.completedCourses}
          label={pluralize(stats.completedCourses, "curso concluído", "cursos concluídos")}
        />
      </StaggerList>

      {resume.length > 0 && (
        <Section id="resume" title="Continue de onde parou" icon={PlayCircle} className="resume-grid">
          {resume.map((item) => (
            <ResumeCard key={item.courseId} item={item} />
          ))}
        </Section>
      )}

      <Section id="enrollments" title="Minhas matrículas" icon={SealCheck}>
        {enrollments.formations.map((item) => (
          <TrackEnrollmentCard key={item.id} level="formation" item={item} />
        ))}
        {enrollments.modules.map((item) => (
          <TrackEnrollmentCard key={item.id} level="module" item={item} />
        ))}
        {enrollments.courses.map((course) => (
          <CourseEnrollmentCard key={course.id} course={course} />
        ))}
      </Section>

      {inProgress.length > 0 && (
        <Section id="in-progress" title="Em andamento" icon={TrendUp}>
          {inProgress.map((course) => (
            <CourseProgressCard key={course.id} course={course} />
          ))}
        </Section>
      )}
      {completed.length > 0 && (
        <Section id="completed" title="Concluídos" icon={CheckCircle}>
          {completed.map((course) => (
            <CourseProgressCard key={course.id} course={course} />
          ))}
        </Section>
      )}
    </>
  );
}

function Section({
  id,
  title,
  icon: Glyph,
  className = "catalog-grid",
  children,
}: {
  id: string;
  title: string;
  icon: Icon;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className="dash-section">
      <h2 className="dash-section__title">
        <Glyph size={22} weight="duotone" aria-hidden="true" /> {title}
      </h2>
      <StaggerList animationKey={`dash-${id}`} className={className}>
        {children}
      </StaggerList>
    </section>
  );
}
