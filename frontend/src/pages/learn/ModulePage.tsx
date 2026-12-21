import { ArrowRight, BookOpenText, Trophy } from "@phosphor-icons/react";
import { Link, useNavigate, useParams } from "react-router";
import { isNotFoundError } from "../../api/client";
import { learnApi, type LearnModule } from "../../api/learn";
import { BackButton } from "../../components/BackButton";
import { EnrollButton } from "../../components/EnrollButton";
import { FormErrors } from "../../components/FormErrors";
import { OverviewHeader } from "../../components/learn/OverviewHeader";
import { TallyRow } from "../../components/learn/ProgressTally";
import { OverviewStat } from "../../components/OverviewStat";
import { ProgressBar } from "../../components/Progress";
import { ListPane } from "../../components/ScrollPane";
import { LoadingState } from "../../components/StateViews";
import { TrackPath } from "../../components/TrackPath";
import { useOverviewEnter } from "../../hooks/useOverviewEnter";
import { useQuery } from "../../hooks/useQuery";
import { AppShell, useShell } from "../../layout/AppShell";
import { coursePath } from "../../lib/paths";
import { plural } from "../../lib/plural";
import { NotFoundPage } from "../NotFoundPage";

export function ModulePage() {
  const { id = "" } = useParams();
  const mod = useQuery(`learn:module:${id}`, () => learnApi.module(id));
  if (isNotFoundError(mod.error)) return <NotFoundPage what={{ singular: "módulo", article: "o" }} />;
  const data = mod.data;

  return (
    <AppShell
      initialMobilePane={mod.error !== null && !data ? "content" : "list"}
      listScroll="content"
      list={
        data ? (
          <TrackColumn module={data} />
        ) : mod.error === null ? (
          <LoadingState label={["Carregando a trilha…", "Calculando seu progresso…"]} />
        ) : (
          <FormErrors error={mod.error} onRetry={() => void mod.reload()} />
        )
      }
    >
      {mod.error !== null && !data && <FormErrors error={mod.error} onRetry={() => void mod.reload()} />}
      {data && <ModuleOverview data={data} />}
    </AppShell>
  );
}

function TrackColumn({ module }: { module: LearnModule }) {
  const navigate = useNavigate();
  const { ratio } = module.progress;

  return (
    <ListPane
      head={
        <>
          <div className="panel-header">
            <div>
              <span className="eyebrow">Trilha do módulo</span>
              <h2>{module.title}</h2>
            </div>
          </div>
          <div className="card stack">
            <TallyRow label="Progresso do módulo" value={`${Math.round(ratio * 100)}%`} />
            <ProgressBar value={ratio} label="Progresso do módulo" />
          </div>
        </>
      }
    >
      {module.courses.length === 0 ? (
        <p className="muted">Este módulo ainda não tem cursos publicados.</p>
      ) : (
        <TrackPath
          animationKey={module.id}
          courses={module.courses}
          onSelect={(courseId) => navigate(coursePath(courseId, { from: module.id }))}
        />
      )}
    </ListPane>
  );
}

function ModuleOverview({ data }: { data: LearnModule }) {
  const { showList } = useShell();
  const ref = useOverviewEnter<HTMLDivElement>(data.id);
  const { progress, enrollment } = data;
  const current = enrollment.isEnrolled ? data.courses.find((c) => c.id === data.currentCourseId) : undefined;
  const isFinished = progress.totalCourses > 0 && progress.completedCourses === progress.totalCourses;

  return (
    <div ref={ref} className="page page--choreo">
      <BackButton to="/modules" label="Módulos">
        <button type="button" className="btn btn--ghost mobile-only" onClick={showList}>
          Ver trilha
        </button>
      </BackButton>

      <OverviewHeader level="module" {...data} progress={{ value: progress.ratio, label: "Progresso do módulo" }} />
      <EnrollButton type="modules" id={data.id} title={data.title} enrollment={enrollment} />
      {!enrollment.isEnrolled && (
        <p className="notice">
          Veja a trilha à vontade. Para estudar as aulas e salvar seu progresso, matricule-se no módulo (ou em cursos
          dele, um a um).
        </p>
      )}

      <div className="stat-grid">
        <OverviewStat
          icon={Trophy}
          value={`${progress.completedCourses}/${plural(progress.totalCourses, "curso", "cursos")}`}
          label="concluídos neste módulo"
        />
        <OverviewStat
          icon={BookOpenText}
          value={`${progress.completedLessons}/${plural(progress.totalLessons, "aula", "aulas")}`}
          label="concluídas"
        />
      </div>

      {current && (
        <Link
          to={coursePath(current.id, { target: current.nextLessonId, from: data.id })}
          className="btn btn--primary btn--lg"
          title={current.title}
        >
          <span className="btn__label">
            {current.completedLessons > 0 ? "Continuar" : "Começar"}: {current.title}
          </span>
          <ArrowRight size={18} weight="bold" />
        </Link>
      )}
      {enrollment.isEnrolled && isFinished && (
        <p className="notice">Módulo concluído. Você pode revisar qualquer curso pela trilha.</p>
      )}
    </div>
  );
}
