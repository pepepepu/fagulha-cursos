import { ArrowRight, BookOpenText, Stack, Trophy } from "@phosphor-icons/react";
import { Link, useNavigate, useParams } from "react-router";
import { learnApi, type LearnModule } from "../../api/learn";
import { CategoryBadges } from "../../components/CategoryBadge";
import { EnrollButton } from "../../components/EnrollButton";
import { FormErrors } from "../../components/FormErrors";
import { LevelShape } from "../../components/LevelShape";
import { ProgressBar, ProgressRing } from "../../components/Progress";
import { TrackPath } from "../../components/TrackPath";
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

export function ModulePage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const mod = useQuery(`learn:module:${id}`, () => learnApi.module(id));
  if (isNotFoundError(mod.error)) return <NotFoundPage what={{ singular: "módulo", article: "o" }} />;
  const data = mod.data;

  return (
    <AppShell
      initialMobilePane="list"
      listScroll="content"
      list={
        data ? (
          <TrackColumn
            title={data.title}
            ratio={data.progress.ratio}
            courses={data.courses}
            moduleId={data.id}
            onOpen={(courseId) => navigate(`/learn/courses/${courseId}?from=${data.id}`)}
          />
        ) : (
          <LoadingState label={["Carregando a trilha…", "Calculando seu progresso…"]} />
        )
      }
    >
      {mod.error !== null && <FormErrors error={mod.error} onRetry={() => void mod.reload()} />}
      {data && <ModuleOverview data={data} onEnrollmentChange={() => void mod.reload()} />}
    </AppShell>
  );
}

function TrackColumn({
  title,
  ratio,
  courses,
  moduleId,
  onOpen,
}: {
  title: string;
  ratio: number;
  courses: Parameters<typeof TrackPath>[0]["courses"];
  moduleId: string;
  onOpen: (courseId: string) => void;
}) {
  return (
    <ListPane
      head={
        <>
          <div className="panel-header">
            <div>
              <span className="eyebrow">Trilha do módulo</span>
              <h2>{title}</h2>
            </div>
          </div>
          <div className="card stack">
            <div className="course-card__meta">
              <span>Progresso do módulo</span>
              <span className="pill">{Math.round(ratio * 100)}%</span>
            </div>
            <ProgressBar value={ratio} label="Progresso do módulo" />
          </div>
        </>
      }
    >
      {courses.length === 0 ? (
        <p className="muted">Este módulo ainda não tem cursos publicados.</p>
      ) : (
        <TrackPath animationKey={moduleId} courses={courses} onSelect={onOpen} />
      )}
    </ListPane>
  );
}

function ModuleOverview({ data, onEnrollmentChange }: { data: LearnModule; onEnrollmentChange: () => void }) {
  const { showList } = useShell();
  const current = data.courses.find((c) => c.id === data.currentCourseId);
  const p = data.progress;
  const ref = useOverviewEnter<HTMLDivElement>(data.id);

  return (
    <div ref={ref} className="page page--choreo">
      <BackButton to="/modules" label="Módulos">
        <button type="button" className="btn btn--ghost mobile-only" onClick={showList}>
          Ver trilha
        </button>
      </BackButton>

      <header className="course-header" style={{ margin: 0 }}>
        <LevelShape level="module" icon={Stack} size={56} category={data.categories[0]} />
        <div className="course-header__text">
          <span className="eyebrow">Módulo</span>
          <h1>{data.title}</h1>
          <CategoryBadges categories={data.categories} />
        </div>
        <ProgressRing value={p.ratio} label="Progresso do módulo" />
      </header>

      {data.description && <p className="muted">{data.description}</p>}

      <EnrollButton
        type="modules"
        id={data.id}
        title={data.title}
        enrollment={data.enrollment}
        onChange={onEnrollmentChange}
      />
      {!data.enrollment.isEnrolled && (
        <p className="notice" style={{ margin: 0 }}>
          Veja a trilha à vontade. Para estudar as aulas e salvar seu progresso, matricule-se no módulo (ou em
          cursos dele, um a um).
        </p>
      )}

      <div className="stat-grid">
        <OverviewStat icon={Trophy} value={`${p.completedCourses}/${plural(p.totalCourses, "curso", "cursos")}`} label="concluídos neste módulo" />
        <OverviewStat icon={BookOpenText} value={`${p.completedLessons}/${plural(p.totalLessons, "aula", "aulas")}`} label="concluídas" />
      </div>

      {!data.enrollment.isEnrolled ? null : current ? (
        <Link
          to={current.nextLessonId ? `/learn/courses/${current.id}/${current.nextLessonId}` : `/learn/courses/${current.id}`}
          className="btn btn--primary btn--lg"
          title={current.title}
        >
          <span className="btn__label">
            {current.completedLessons > 0 ? "Continuar" : "Começar"}: {current.title}
          </span>
          <ArrowRight size={18} weight="bold" />
        </Link>
      ) : p.totalCourses > 0 && p.completedCourses === p.totalCourses ? (
        <p className="notice" style={{ margin: 0 }}>
          Módulo concluído. Você pode revisar qualquer curso pela trilha.
        </p>
      ) : null}
    </div>
  );
}
