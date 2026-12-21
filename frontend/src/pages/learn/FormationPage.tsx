import { ArrowRight, BookOpenText, Trophy } from "@phosphor-icons/react";
import { Link, useParams } from "react-router";
import { isNotFoundError } from "../../api/client";
import { learnApi, type LearnFormation } from "../../api/learn";
import { BackButton } from "../../components/BackButton";
import { EnrollButton } from "../../components/EnrollButton";
import { FormErrors } from "../../components/FormErrors";
import { OverviewHeader } from "../../components/learn/OverviewHeader";
import { LEVEL_ICON, LevelShape } from "../../components/LevelShape";
import { OverviewStat } from "../../components/OverviewStat";
import { ProgressBar } from "../../components/Progress";
import { ListPane } from "../../components/ScrollPane";
import { StaggerList } from "../../components/StaggerList";
import { LoadingState } from "../../components/StateViews";
import { useOverviewEnter } from "../../hooks/useOverviewEnter";
import { useQuery } from "../../hooks/useQuery";
import { AppShell, useShell } from "../../layout/AppShell";
import { learnPath } from "../../lib/paths";
import { plural } from "../../lib/plural";
import { NotFoundPage } from "../NotFoundPage";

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
          <ModuleColumn formation={data} />
        ) : formation.error === null ? (
          <LoadingState label="Carregando módulos…" />
        ) : null
      }
    >
      {formation.error !== null && !data && (
        <FormErrors error={formation.error} onRetry={() => void formation.reload()} />
      )}
      {data && <FormationOverview data={data} />}
    </AppShell>
  );
}

function ModuleColumn({ formation }: { formation: LearnFormation }) {
  return (
    <ListPane
      head={
        <div className="panel-header">
          <div>
            <span className="eyebrow">Módulos da formação</span>
            <h2>{formation.title}</h2>
          </div>
        </div>
      }
    >
      <StaggerList animationKey={formation.id}>
        {formation.modules.map(({ id, title, categories, progress }, index) => (
          <Link key={id} to={learnPath("module", id)} className="section-card section-card--link">
            <LevelShape level="module" icon={LEVEL_ICON.module} size={42} category={categories[0]} />
            <span className="section-card__body">
              <span className="section-card__title">
                {index + 1}. {title}
              </span>
              <ProgressBar value={progress.ratio} label={`Progresso em ${title}`} />
              <span className="section-card__desc">
                {progress.totalCourses === 0
                  ? "Nenhum curso publicado ainda"
                  : `${progress.completedLessons}/${plural(progress.totalLessons, "aula", "aulas")} · ${progress.completedCourses}/${plural(progress.totalCourses, "curso", "cursos")}`}
              </span>
            </span>
          </Link>
        ))}
      </StaggerList>
    </ListPane>
  );
}

function FormationOverview({ data }: { data: LearnFormation }) {
  const { showList } = useShell();
  const ref = useOverviewEnter<HTMLDivElement>(data.id);
  const { progress } = data;
  const next = data.modules.find((m) => m.progress.completedCourses < m.progress.totalCourses);

  return (
    <div ref={ref} className="page page--choreo">
      <BackButton to="/formations" label="Formações">
        <button type="button" className="btn btn--ghost mobile-only" onClick={showList}>
          Ver módulos
        </button>
      </BackButton>
      <OverviewHeader level="formation" {...data} progress={{ value: progress.ratio, label: "Progresso da formação" }} />
      <EnrollButton type="formations" id={data.id} title={data.title} enrollment={data.enrollment} />
      {!data.enrollment.isEnrolled && (
        <p className="notice">Ao se matricular na formação, sua matrícula vale para todos os módulos e cursos dela.</p>
      )}
      <div className="stat-grid">
        <OverviewStat
          icon={BookOpenText}
          value={`${progress.completedLessons}/${plural(progress.totalLessons, "aula", "aulas")}`}
          label="concluídas"
        />
        <OverviewStat
          icon={Trophy}
          value={`${progress.completedCourses}/${plural(progress.totalCourses, "curso", "cursos")}`}
          label={`concluídos, em ${plural(data.modules.length, "módulo", "módulos")}`}
        />
      </div>
      {next && (
        <Link to={learnPath("module", next.id)} className="btn btn--primary btn--lg" title={next.title}>
          <span className="btn__label">Ir para {next.title}</span>
          <ArrowRight size={18} weight="bold" />
        </Link>
      )}
    </div>
  );
}
