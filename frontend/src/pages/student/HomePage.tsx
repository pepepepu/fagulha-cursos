import {
  ArrowRight,
  BookOpenText,
  CheckCircle,
  ClockCounterClockwise,
  GraduationCap,
  Lightning,
  PlayCircle,
  SealCheck,
  Sparkle,
  Stack,
  Trophy,
} from "@phosphor-icons/react";
import { Link } from "react-router";
import { learnApi, type DashboardCourse, type DashboardEnrollment } from "../../api/learn";
import { useAuth } from "../../auth/useAuth";
import { categoryStyle } from "../../components/categories";
import { CategoryBadges } from "../../components/CategoryBadge";
import { FormErrors } from "../../components/FormErrors";
import { HeroTrail } from "../../components/HeroTrail";
import { LevelShape, type Level } from "../../components/LevelShape";
import { ProgressBar, ProgressRing } from "../../components/Progress";
import { StaggerList } from "../../components/StaggerList";
import { useQuery } from "../../hooks/useQuery";
import { AppShell } from "../../layout/AppShell";
import { LoadingState } from "../../components/StateViews";

const relative = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
};

export function HomePage() {
  const { user } = useAuth();
  const dash = useQuery("learn:dashboard", () => learnApi.dashboard());
  const data = dash.data;
  const firstName = user?.name.split(" ")[0] ?? "";
  const noEnrollments = data !== null && data.stats.enrollments === 0;

  return (
    <AppShell>
      <div className="page page--wide dashboard">
        <header>
          <span className="eyebrow">Início</span>
          <h1>Olá, {firstName}.</h1>
          <p className="muted">
            {noEnrollments
              ? "Escolha o que você quer estudar e matricule-se para começar."
              : "Um passo de cada vez. Aqui está onde você parou."}
          </p>
          {data && !noEnrollments && (
            <HeroTrail
              label="Seu caminho até aqui"
              animationKey="dash-trail"
              steps={[
                { icon: SealCheck, label: "matrículas", value: data.stats.enrollments, done: data.stats.enrollments > 0 },
                {
                  icon: Lightning,
                  label: "cursos em andamento",
                  value: data.stats.inProgressCourses,
                  done: data.stats.inProgressCourses > 0 || data.stats.completedCourses > 0,
                },
                {
                  icon: BookOpenText,
                  label: "aulas estudadas",
                  value: data.stats.completedLessons,
                  done: data.stats.completedLessons > 0,
                },
                { icon: Trophy, label: "cursos concluídos", value: data.stats.completedCourses, done: data.stats.completedCourses > 0 },
              ]}
            />
          )}
        </header>

        {dash.error !== null && <FormErrors error={dash.error} onRetry={() => void dash.reload()} />}
        {!data && dash.error === null && <LoadingState label={["Carregando seus estudos…", "Calculando seu progresso…"]} />}

        {noEnrollments && (
          <div className="empty card">
            <LevelShape level="formation" icon={GraduationCap} size={64} />
            <h2>Você ainda não está matriculado em nada</h2>
            <p className="muted">
              Explore o catálogo e use <strong>Matricule-se</strong> numa formação, num módulo ou num curso. É a
              matrícula que salva o seu progresso.
            </p>
            <div className="form-actions" style={{ justifyContent: "center" }}>
              <Link to="/formations" className="btn btn--primary">Ver formações</Link>
              <Link to="/modules" className="btn">Ver módulos</Link>
              <Link to="/courses" className="btn">Ver cursos</Link>
            </div>
          </div>
        )}

        {data && data.resume.length > 0 && (
          <section className="dash-section">
            <h2 className="dash-section__title">Continue de onde parou</h2>
            <StaggerList animationKey="dash-resume" className="resume-grid">
              {data.resume.map((r) => (
                <Link key={r.courseId} to={`/learn/courses/${r.courseId}/${r.lesson.id}`} className="resume-card">
                  <span className="resume-card__head">
                    <span className="resume-card__icon" aria-hidden="true">
                      {r.isStarted ? <PlayCircle size={22} weight="duotone" /> : <Sparkle size={22} weight="duotone" />}
                    </span>
                    <span className="resume-card__heading">
                      <span className="eyebrow">{r.courseTitle}</span>
                      <span className="resume-card__title">{r.lesson.title}</span>
                    </span>
                  </span>
                  <ProgressBar value={r.completedLessons / Math.max(1, r.totalLessons)} label={`Progresso em ${r.courseTitle}`} />
                  <span className="resume-card__foot">
                    <span className="muted">
                      {r.completedLessons}/{r.totalLessons} aulas
                    </span>
                    <span className="resume-card__cta">
                      {r.isStarted ? "Retomar" : "Começar"} <ArrowRight size={16} weight="bold" />
                    </span>
                  </span>
                </Link>
              ))}
            </StaggerList>
          </section>
        )}

        {data && !noEnrollments && (
          <section className="dash-section">
            <h2 className="dash-section__title">
              <SealCheck size={20} weight="duotone" /> Minhas matrículas
            </h2>
            <StaggerList animationKey="dash-enrollments" className="catalog-grid">
              {data.enrollments.formations.map((f) => (
                <EnrollmentCard key={f.id} level="formation" item={f} to={`/learn/formations/${f.id}`} />
              ))}
              {data.enrollments.modules.map((m) => (
                <EnrollmentCard key={m.id} level="module" item={m} to={`/learn/modules/${m.id}`} />
              ))}
              {data.enrollments.courses.map((c) => (
                <EnrollmentCard
                  key={c.id}
                  level="course"
                  item={{
                    ...c,
                    progress: {
                      totalCourses: 1,
                      completedCourses: c.isCompleted ? 1 : 0,
                      totalLessons: c.totalLessons,
                      completedLessons: c.completedLessons,
                      ratio: c.totalLessons ? c.completedLessons / c.totalLessons : 0,
                    },
                  }}
                  to={`/learn/courses/${c.id}`}
                />
              ))}
            </StaggerList>
          </section>
        )}

        {data && data.inProgress.length > 0 && <CourseSection title="Em andamento" courses={data.inProgress} />}
        {data && data.notStarted.length > 0 && <CourseSection title="Para começar" courses={data.notStarted} />}
        {data && data.completed.length > 0 && <CourseSection title="Concluídos" courses={data.completed} />}

        {data && data.recent.length > 0 && (
          <section className="dash-section">
            <h2 className="dash-section__title">
              <ClockCounterClockwise size={20} weight="duotone" /> Histórico recente
            </h2>
            <ul className="status-list">
              {data.recent.map((item) => (
                <li key={item.lessonId}>
                  <Link to={`/learn/courses/${item.courseId}/${item.lessonId}`} className="history-link">
                    <CheckCircle size={18} weight="fill" color="var(--success-solid)" />
                    <span>
                      <strong>{item.lessonTitle}</strong>
                      <span className="muted"> · {item.courseTitle}</span>
                    </span>
                  </Link>
                  <span className="muted">{relative(item.completedAt)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </AppShell>
  );
}

const LEVEL_FALLBACK_ICON = { formation: GraduationCap, module: Stack, course: BookOpenText };
const LEVEL_NAME: Record<Level, string> = { formation: "Formação", module: "Módulo", course: "Curso" };

function EnrollmentCard({ level, item, to }: { level: Level; item: DashboardEnrollment; to: string }) {
  const main = item.categories[0];
  const ratio = item.progress?.ratio ?? 0;
  return (
    <Link to={to} className="catalog-card catalog-card--link">
      <LevelShape
        level={level}
        icon={main ? categoryStyle(main).icon : LEVEL_FALLBACK_ICON[level]}
        category={main}
        size={48}
      />
      <span className="catalog-card__body">
        <span className="eyebrow">{LEVEL_NAME[level]}</span>
        <span className="catalog-card__title">{item.title}</span>
        <ProgressBar value={ratio} label={`Progresso em ${item.title}`} />
        <span className="catalog-card__meta">
          <span className="pill">{Math.round(ratio * 100)}%</span>
          {item.progress && level !== "course" && (
            <span>
              {item.progress.completedCourses}/{item.progress.totalCourses} cursos
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}

function CourseSection({ title, courses }: { title: string; courses: DashboardCourse[] }) {
  return (
    <section className="dash-section">
      <h2 className="dash-section__title">{title}</h2>
      <StaggerList animationKey={`dash-${title}`} className="catalog-grid">
        {courses.map((c) => {
          const ratio = c.totalLessons ? c.completedLessons / c.totalLessons : 0;
          const main = c.categories[0];
          return (
            <Link
              key={c.id}
              to={c.next ? `/learn/courses/${c.id}/${c.next.id}` : `/learn/courses/${c.id}`}
              className="catalog-card catalog-card--link"
            >
              <LevelShape
                level="course"
                icon={main ? categoryStyle(main).icon : BookOpenText}
                category={main}
                size={48}
              />
              <span className="catalog-card__body">
                <span className="catalog-card__title">{c.title}</span>
                <CategoryBadges categories={c.categories} />
                <ProgressBar value={ratio} label={`Progresso em ${c.title}`} />
                <span className="catalog-card__meta">
                  <span className="pill">
                    {c.completedLessons}/{c.totalLessons}
                  </span>
                  <span>{c.isCompleted ? "Concluído" : c.next ? `Próxima: ${c.next.title}` : ""}</span>
                </span>
              </span>
              {c.isCompleted && <ProgressRing value={1} size={44} stroke={5} label="Concluído" />}
            </Link>
          );
        })}
      </StaggerList>
    </section>
  );
}
