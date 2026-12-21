import {
  ArrowRight,
  BookOpenText,
  Cards,
  GraduationCap,
  Lightning,
  Notebook as NotebookIcon,
  Plus,
  SealCheck,
  Stack,
  Trophy,
  type Icon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { learnApi, type Dashboard, type DashboardCourse, type DashboardEnrollment } from "../../api/learn";
import { notebooksApi } from "../../api/notebooks";
import { useAuth } from "../../auth/useAuth";
import { categoryStyle } from "../../components/categories";
import { CategoryBadges } from "../../components/CategoryBadge";
import { FormErrors } from "../../components/FormErrors";
import { LevelShape, type Level } from "../../components/LevelShape";
import { ProgressBar, ProgressRing } from "../../components/Progress";
import { ShelfArt } from "../../components/ShelfArt";
import { StaggerList } from "../../components/StaggerList";
import { LoadingState } from "../../components/StateViews";
import { useQuery } from "../../hooks/useQuery";
import { AppShell } from "../../layout/AppShell";

const today = () =>
  new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

export function HomePage() {
  const { user } = useAuth();
  const dash = useQuery("learn:dashboard", () => learnApi.dashboard());
  const data = dash.data;
  const firstName = user?.name.split(" ")[0] ?? "";
  const noEnrollments = data !== null && data.stats.enrollments === 0;
  const resume = (data?.resume ?? []).filter((r) => r.completedLessons > 0);
  const [current, ...others] = resume;

  return (
    <AppShell>
      <div className="page page--wide home">
        <div className="home__main">
          <header className="home-hero" data-tone="beige">
            <span className="eyebrow home-hero__date">{today()}</span>
            <h1>Olá, {firstName}.</h1>
            <p className="home-hero__lead">
              {noEnrollments ? "Escolha por onde começar." : "Um passo de cada vez. Aqui está onde você parou."}
            </p>
          </header>

          {dash.error !== null && <FormErrors error={dash.error} onRetry={() => void dash.reload()} />}
          {!data && dash.error === null && (
            <LoadingState label={["Carregando seus estudos…", "Calculando seu progresso…"]} />
          )}

          {noEnrollments && (
            <div className="empty card">
              <ShelfArt />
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

          {current && (
            <Link
              to={`/learn/courses/${current.courseId}/${current.lesson.id}`}
              className="continue-card"
              data-tone="reddish"
            >
              <span className="continue-card__text">
                <span className="continue-card__eyebrow">Continuar estudando · {current.courseTitle}</span>
                <span className="continue-card__title">{current.lesson.title}</span>
              </span>
              <span className="continue-card__foot">
                <ProgressBar
                  value={current.completedLessons / Math.max(1, current.totalLessons)}
                  label={`Progresso em ${current.courseTitle}`}
                />
                <span className="continue-card__meta">
                  <span>
                    {current.completedLessons}/{current.totalLessons} aulas
                  </span>
                  <span className="continue-card__cta">
                    Retomar <ArrowRight size={18} weight="bold" />
                  </span>
                </span>
              </span>
            </Link>
          )}

          {data && !noEnrollments && (
            <StaggerList animationKey="dash-stats" className="metric-grid">
              <Metric icon={BookOpenText} tone="tea" value={data.stats.completedLessons} label="aulas concluídas" />
              <Metric icon={Lightning} tone="tangerine" value={data.stats.inProgressCourses} label="cursos em andamento" />
              <Metric icon={Cards} tone="tea-green" value={data.flashcards?.due ?? 0} label="flashcards para revisar" />
              <Metric icon={Trophy} tone="beige" value={data.stats.completedCourses} label="cursos concluídos" />
            </StaggerList>
          )}

          {others.length > 0 && (
            <section className="dash-section">
              <h2 className="dash-section__title">Continue de onde parou</h2>
              <StaggerList animationKey="dash-resume" className="catalog-grid">
                {others.map((r) => (
                  <TrackCard
                    key={r.courseId}
                    to={`/learn/courses/${r.courseId}/${r.lesson.id}`}
                    level="course"
                    eyebrow={r.courseTitle}
                    title={r.lesson.title}
                    done={r.completedLessons}
                    total={r.totalLessons}
                    unit="aulas"
                    cta="Retomar"
                  />
                ))}
              </StaggerList>
            </section>
          )}

          {data && !noEnrollments && (
            <section className="dash-section">
              <h2 className="dash-section__title">
                <SealCheck size={22} weight="duotone" /> Minhas matrículas
              </h2>
              <StaggerList animationKey="dash-enrollments" className="catalog-grid">
                {data.enrollments.formations.map((f) => (
                  <EnrollmentCard key={f.id} level="formation" item={f} to={`/learn/formations/${f.id}`} />
                ))}
                {data.enrollments.modules.map((m) => (
                  <EnrollmentCard key={m.id} level="module" item={m} to={`/learn/modules/${m.id}`} />
                ))}
                {data.enrollments.courses.map((c) => (
                  <TrackCard
                    key={c.id}
                    to={`/learn/courses/${c.id}`}
                    level="course"
                    category={c.categories[0]}
                    eyebrow="Curso"
                    title={c.title}
                    done={c.completedLessons}
                    total={c.totalLessons}
                    unit="aulas"
                  />
                ))}
              </StaggerList>
            </section>
          )}

          {data && data.inProgress.length > 0 && <CourseSection title="Em andamento" courses={data.inProgress} />}
          {data && data.completed.length > 0 && <CourseSection title="Concluídos" courses={data.completed} />}
        </div>

        {data && !noEnrollments && <HomeRail data={data} />}
      </div>
    </AppShell>
  );
}

function Metric({ icon: Glyph, tone, value, label }: { icon: Icon; tone: string; value: number; label: string }) {
  return (
    <div className="metric">
      <span className="metric__icon" data-tone={tone} aria-hidden="true">
        <Glyph size={22} weight="fill" />
      </span>
      <span className="metric__value">{value}</span>
      <span className="metric__label">{label}</span>
    </div>
  );
}

const LEVEL_FALLBACK_ICON = { formation: GraduationCap, module: Stack, course: BookOpenText };
const LEVEL_NAME: Record<Level, string> = { formation: "Formação", module: "Módulo", course: "Curso" };

function TrackCard({
  to,
  level,
  category,
  eyebrow,
  title,
  done,
  total,
  unit,
  cta,
  children,
}: {
  to: string;
  level: Level;
  category?: DashboardEnrollment["categories"][number];
  eyebrow?: string;
  title: string;
  done: number;
  total: number;
  unit: string;
  cta?: string;
  children?: ReactNode;
}) {
  const ratio = total ? done / total : 0;
  return (
    <Link to={to} className="catalog-card catalog-card--link track-card">
      <span className="track-card__top">
        <LevelShape
          level={level}
          icon={category ? categoryStyle(category).icon : LEVEL_FALLBACK_ICON[level]}
          category={category}
          size={46}
        />
        <span className="count-badge" aria-label={`${done} de ${total} ${unit}`}>
          <strong>{done}</strong>
          <span>/{total}</span>
        </span>
      </span>
      <span className="catalog-card__body">
        {eyebrow && <span className="track-card__eyebrow">{eyebrow}</span>}
        <span className="catalog-card__title">{title}</span>
        {children}
      </span>
      <span className="track-card__foot">
        <ProgressBar value={ratio} label={`Progresso em ${title}`} />
        <span className="track-card__meta">
          <span>{Math.round(ratio * 100)}% concluído</span>
          {cta && (
            <span className="track-card__cta">
              {cta} <ArrowRight size={16} weight="bold" />
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}

function EnrollmentCard({ level, item, to }: { level: Level; item: DashboardEnrollment; to: string }) {
  const progress = item.progress;
  const byCourses = progress !== null && level !== "course";
  return (
    <TrackCard
      to={to}
      level={level}
      category={item.categories[0]}
      eyebrow={LEVEL_NAME[level]}
      title={item.title}
      done={byCourses ? progress.completedCourses : (progress?.completedLessons ?? 0)}
      total={byCourses ? progress.totalCourses : (progress?.totalLessons ?? 0)}
      unit={byCourses ? "cursos" : "aulas"}
    />
  );
}

function CourseSection({ title, courses }: { title: string; courses: DashboardCourse[] }) {
  return (
    <section className="dash-section">
      <h2 className="dash-section__title">{title}</h2>
      <StaggerList animationKey={`dash-${title}`} className="catalog-grid">
        {courses.map((c) => (
          <TrackCard
            key={c.id}
            to={c.next ? `/learn/courses/${c.id}/${c.next.id}` : `/learn/courses/${c.id}`}
            level="course"
            category={c.categories[0]}
            title={c.title}
            done={c.completedLessons}
            total={c.totalLessons}
            unit="aulas"
            cta={c.isCompleted ? undefined : "Continuar"}
          >
            <CategoryBadges categories={c.categories} />
            {c.next && !c.isCompleted && <span className="track-card__next">Próxima: {c.next.title}</span>}
          </TrackCard>
        ))}
      </StaggerList>
    </section>
  );
}

function HomeRail({ data }: { data: Dashboard }) {
  const notebooks = useQuery("notebooks:list", () => notebooksApi.list());
  const recentNotebooks = [...(notebooks.data?.notebooks ?? [])]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 3);
  const pace = data.inProgress.slice(0, 3);
  const flash = data.flashcards ?? { due: 0, courses: [] };

  return (
    <aside className="home__rail" aria-label="Acompanhamento">
      <section className="rail-card">
        <h2 className="rail-card__title">Meu ritmo</h2>
        {pace.length === 0 ? (
          <p className="rail-card__empty">Conclua uma aula para ver seu ritmo aqui.</p>
        ) : (
          <ul className="pace-list">
            {pace.map((c) => (
              <li key={c.id}>
                <Link to={c.next ? `/learn/courses/${c.id}/${c.next.id}` : `/learn/courses/${c.id}`} className="pace-item">
                  <span className="pace-item__text">
                    <span className="pace-item__title">{c.title}</span>
                    <span className="pace-item__meta">
                      {c.completedLessons} de {c.totalLessons} aulas
                    </span>
                  </span>
                  <ProgressRing
                    value={c.totalLessons ? c.completedLessons / c.totalLessons : 0}
                    size={48}
                    stroke={5}
                    label={c.title}
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rail-card" data-tone="tea-green">
        <h2 className="rail-card__title">
          <Cards size={20} weight="fill" aria-hidden="true" /> Flashcards
        </h2>
        <p className="rail-card__big">
          <strong>{flash.due}</strong> <span>{flash.due === 1 ? "card para revisar" : "cards para revisar"}</span>
        </p>
        {flash.courses.length > 0 ? (
          <ul className="rail-links">
            {flash.courses.map((c) => (
              <li key={c.id}>
                <Link to={`/learn/courses/${c.id}/flashcards`} className="rail-link">
                  <span className="rail-link__label">{c.title}</span>
                  <span className="rail-link__count">{c.due}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rail-card__empty">Tudo em dia por aqui.</p>
        )}
      </section>

      <section className="rail-card">
        <h2 className="rail-card__title">
          <NotebookIcon size={20} weight="fill" aria-hidden="true" /> Cadernos
        </h2>
        {recentNotebooks.length > 0 ? (
          <ul className="rail-links">
            {recentNotebooks.map((n) => (
              <li key={n.id}>
                <Link to={`/notebook/${n.id}`} className="rail-link">
                  <span className="rail-link__dot" data-color={n.color} aria-hidden="true" />
                  <span className="rail-link__label">{n.title}</span>
                  <span className="rail-link__count">{n.noteCount}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rail-card__empty">Guarde resumos e dúvidas num caderno seu.</p>
        )}
        <Link to="/notebook" className="btn btn--block rail-card__action">
          {recentNotebooks.length > 0 ? (
            <>
              Abrir cadernos <ArrowRight size={16} weight="bold" />
            </>
          ) : (
            <>
              <Plus size={16} weight="bold" /> Criar caderno
            </>
          )}
        </Link>
      </section>
    </aside>
  );
}
