import { ArrowRight, BookOpenText, GraduationCap, Stack, Trophy } from "@phosphor-icons/react";
import { Link, useParams } from "react-router";
import { learnApi } from "../../api/learn";
import { CategoryBadges } from "../../components/CategoryBadge";
import { EnrollButton } from "../../components/EnrollButton";
import { FormErrors } from "../../components/FormErrors";
import { LevelShape } from "../../components/LevelShape";
import { ProgressBar, ProgressRing } from "../../components/Progress";
import { StaggerList } from "../../components/StaggerList";
import { useQuery } from "../../hooks/useQuery";
import { AppShell, useShell } from "../../layout/AppShell";
import { LoadingState } from "../../components/StateViews";
import { isNotFoundError } from "../../api/client";
import { NotFoundPage } from "../NotFoundPage";
import { BackButton } from "../../components/BackButton";
import { ListPane } from "../../components/ScrollPane";
import { OverviewStat } from "../../components/OverviewStat";
import { plural } from "../../lib/plural";
import { useOverviewEnter } from "../../hooks/useOverviewEnter";

export function FormationPage() {
  const { id = "" } = useParams();
  const formation = useQuery(`learn:formation:${id}`, () => learnApi.formation(id));
  if (isNotFoundError(formation.error)) return <NotFoundPage what={{ singular: "formação", article: "a" }} />;
  const data = formation.data;

  return (
    <AppShell
      initialMobilePane="content"
      listScroll="content"
      list={
        data ? (
          <ListPane
            head={
              <div className="panel-header">
                <div>
                  <span className="eyebrow">Módulos da formação</span>
                  <h2>{data.title}</h2>
                </div>
              </div>
            }
          >
            <StaggerList animationKey={data.id}>
              {data.modules.map((m, index) => (
                <Link key={m.id} to={`/learn/modules/${m.id}`} className="section-card" style={{ textDecoration: "none" }}>
                  <LevelShape level="module" icon={Stack} size={42} category={m.categories[0]} />
                  <span style={{ flex: 1, minWidth: 0, display: "grid", gap: 6 }}>
                    <span className="section-card__title">
                      {index + 1}. {m.title}
                    </span>
                    <ProgressBar value={m.progress.ratio} label={`Progresso em ${m.title}`} />
                    <span className="section-card__desc">
                      {m.progress.totalCourses === 0
                        ? "Nenhum curso publicado ainda"
                        : `${m.progress.completedLessons}/${plural(m.progress.totalLessons, "aula", "aulas")} · ${m.progress.completedCourses}/${plural(m.progress.totalCourses, "curso", "cursos")}`}
                    </span>
                  </span>
                </Link>
              ))}
            </StaggerList>
          </ListPane>
        ) : (
          <LoadingState label="Carregando módulos…" />
        )
      }
    >
      {formation.error !== null && <FormErrors error={formation.error} onRetry={() => void formation.reload()} />}
      {data && <FormationOverview data={data} onEnrollmentChange={() => void formation.reload()} />}
    </AppShell>
  );
}

function FormationOverview({
  data,
  onEnrollmentChange,
}: {
  data: Awaited<ReturnType<typeof learnApi.formation>>;
  onEnrollmentChange: () => void;
}) {
  const { showList } = useShell();
  const next = data.modules.find((m) => m.progress.ratio < 1);
  const ref = useOverviewEnter<HTMLDivElement>(data.id);
  return (
    <div ref={ref} className="page page--choreo">
      <BackButton to="/formations" label="Formações">
        <button type="button" className="btn btn--ghost mobile-only" onClick={showList}>
          Ver módulos
        </button>
      </BackButton>
      <header className="course-header" style={{ margin: 0 }}>
        <LevelShape level="formation" icon={GraduationCap} size={60} category={data.categories[0]} />
        <div className="course-header__text">
          <span className="eyebrow">Formação</span>
          <h1>{data.title}</h1>
          <CategoryBadges categories={data.categories} />
        </div>
        <ProgressRing value={data.progress.ratio} label="Progresso da formação" />
      </header>
      {data.description && <p className="muted">{data.description}</p>}
      <EnrollButton
        type="formations"
        id={data.id}
        title={data.title}
        enrollment={data.enrollment}
        onChange={onEnrollmentChange}
      />
      {!data.enrollment.isEnrolled && (
        <p className="notice" style={{ margin: 0 }}>
          Ao se matricular na formação, você fica matriculado em todos os módulos e cursos dela.
        </p>
      )}
      <div className="stat-grid">
        <OverviewStat
          icon={BookOpenText}
          value={`${data.progress.completedLessons}/${plural(data.progress.totalLessons, "aula", "aulas")}`}
          label="concluídas"
        />
        <OverviewStat
          icon={Trophy}
          value={`${data.progress.completedCourses}/${plural(data.progress.totalCourses, "curso", "cursos")}`}
          label={`concluídos, em ${plural(data.modules.length, "módulo", "módulos")}`}
        />
      </div>
      {next && (
        <Link to={`/learn/modules/${next.id}`} className="btn btn--primary btn--lg" title={next.title}>
          <span className="btn__label">Ir para {next.title}</span>
          <ArrowRight size={18} weight="bold" />
        </Link>
      )}
    </div>
  );
}
