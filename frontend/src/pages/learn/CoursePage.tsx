import { ArrowLeft, ArrowRight, BookOpenText, Cards, CheckCircle, Circle, ListChecks, Lock } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { Link, Navigate, NavLink, useNavigate, useParams, useSearchParams } from "react-router";
import { learnApi, type LearnLesson, type LearnCourse } from "../../api/learn";
import { CategoryBadges } from "../../components/CategoryBadge";
import { EnrollButton } from "../../components/EnrollButton";
import { FormErrors } from "../../components/FormErrors";
import { LevelShape } from "../../components/LevelShape";
import { MarkdownRenderer } from "../../components/MarkdownRenderer";
import { ProgressBar, ProgressRing } from "../../components/Progress";
import { useQuery } from "../../hooks/useQuery";
import { AppShell, useShell } from "../../layout/AppShell";
import { useExportable } from "../../layout/ExportContext";
import { useToast } from "../../toast/ToastContext";
import { LoadingState } from "../../components/StateViews";
import { invalidateQueries } from "../../lib/queryCache";
import { isNotFoundError } from "../../api/client";
import { NotFoundPage } from "../NotFoundPage";
import { BackButton } from "../../components/BackButton";
import { ListPane } from "../../components/ScrollPane";
import { useOverviewEnter } from "../../hooks/useOverviewEnter";
import { Spinner } from "../../components/Spinner";
import { FlashcardsStudy } from "./FlashcardsStudy";
import { QuizList, QuizTaker } from "./QuizzesStudy";

export type CourseSection = "flashcards" | "quizzes";

export function CoursePage({ section }: { section?: CourseSection }) {
  const { courseId = "", lessonId, quizId } = useParams();
  const [params] = useSearchParams();
  const fromModule = params.get("from");
  const course = useQuery(`learn:course:${courseId}`, () => learnApi.course(courseId));
  const data = course.data;
  const lessonMissing = Boolean(data && data.isAccessible && lessonId && !data.lessons.some((l) => l.id === lessonId));

  if (isNotFoundError(course.error)) return <NotFoundPage what={{ singular: "curso", article: "o" }} />;

  if (data && data.isAccessible && !lessonId && !section) {
    const target = data.nextLessonId ?? data.lessons[0]?.id;
    if (target) {
      return <Navigate to={`/learn/courses/${courseId}/${target}${fromModule ? `?from=${fromModule}` : ""}`} replace />;
    }
  }

  return (
    <AppShell
      initialMobilePane="content"
      listScroll="content"
      list={
        data ? (
          <LessonColumn course={data} selectedId={lessonId} section={section} fromModule={fromModule} />
        ) : course.error === null ? (
          <LoadingState label="Carregando aulas…" />
        ) : null
      }
    >
      {course.error !== null && <FormErrors error={course.error} onRetry={() => void course.reload()} />}
      {data && !data.enrollment.isEnrolled && (
        <CourseLanding course={data} backTo={upTarget(data, fromModule)} onEnrollmentChange={() => void course.reload()} />
      )}
      {data && data.enrollment.isEnrolled && !data.isAccessible && (
        <LockedCourse course={data} backTo={upTarget(data, fromModule)} onEnrollmentChange={() => void course.reload()} />
      )}
      {data && data.isAccessible && section === "flashcards" && (
        <FlashcardsStudy key={data.id} courseId={data.id} courseTitle={data.title} />
      )}
      {data && data.isAccessible && section === "quizzes" && !quizId && (
        <QuizList courseId={data.id} courseTitle={data.title} query={fromModule ? `?from=${fromModule}` : ""} />
      )}
      {data && data.isAccessible && section === "quizzes" && quizId && (
        <QuizTaker
          key={quizId}
          quizId={quizId}
          backTo={`/learn/courses/${data.id}/quizzes${fromModule ? `?from=${fromModule}` : ""}`}
        />
      )}
      {data && data.isAccessible && !section && data.lessons.length === 0 && (
        <p className="muted">Este curso ainda não tem aulas.</p>
      )}
      {lessonMissing && (
        <NotFoundPage
          inline
          what={{ singular: "aula", article: "a" }}
          back={{ to: `/learn/courses/${courseId}${fromModule ? `?from=${fromModule}` : ""}`, label: "Ir para o curso" }}
        />
      )}
      {data && data.isAccessible && lessonId && !lessonMissing && (
        <LessonReader
          key={lessonId}
          lessonId={lessonId}
          fromModule={fromModule}
          up={upTarget(data, fromModule)}
          onProgress={() => void course.reload()}
        />
      )}
    </AppShell>
  );
}

function LessonColumn({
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
  const ratio = course.totalLessons ? course.completedLessons / course.totalLessons : 0;
  const query = fromModule ? `?from=${fromModule}` : "";
  const backModule = course.modules.find((m) => m.module.id === fromModule) ?? course.modules[0];

  return (
    <ListPane
      head={
        <>
          <div className="panel-header">
            <div>
              {backModule && (
                <Link to={`/learn/modules/${backModule.module.id}`} className="back-link">
                  <ArrowLeft size={16} /> {backModule.module.title}
                </Link>
              )}
              <h2>{course.title}</h2>
            </div>
          </div>

          <div className="card stack">
            <div className="course-card__meta">
              <span>{course.isCompleted ? "Curso concluído" : "Progresso do curso"}</span>
              <span className="pill">
                {course.completedLessons}/{course.totalLessons}
              </span>
            </div>
            <ProgressBar value={ratio} label="Progresso do curso" />
            {course.requiredQuizzes > 0 && (
              <div className="course-card__meta">
                <span>Questionários obrigatórios</span>
                <span className="pill">
                  {course.passedQuizzes}/{course.requiredQuizzes}
                </span>
              </div>
            )}
          </div>
        </>
      }
    >
        <ol className="lesson-list">
          {course.lessons.map((c) => (
            <li key={c.id}>
              {course.isAccessible ? (
                <NavLink
                  to={`/learn/courses/${course.id}/${c.id}${query}`}
                  className="lesson-list__item"
                  aria-current={c.id === selectedId ? "page" : undefined}
                  data-done={c.isCompleted}
                  onClick={showContent}
                >
                  {c.isCompleted ? <CheckCircle size={20} weight="fill" /> : <Circle size={20} />}
                  <span>
                    {c.position}. {c.title}
                  </span>
                </NavLink>
              ) : (
                <span className="lesson-list__item" aria-disabled="true">
                  <Lock size={18} weight="duotone" />
                  <span>
                    {c.position}. {c.title}
                  </span>
                </span>
              )}
            </li>
          ))}
        </ol>
        {course.isAccessible && (course.flashcardCount > 0 || course.quizCount > 0) && (
          <nav className="practice-nav" aria-label="Prática do curso">
            <span className="practice-nav__title">Praticar</span>
            {course.quizCount > 0 && (
              <NavLink
                to={`/learn/courses/${course.id}/quizzes${query}`}
                className="lesson-list__item"
                aria-current={section === "quizzes" ? "page" : undefined}
                onClick={showContent}
              >
                <ListChecks size={20} />
                <span>Questionários</span>
                <span className="pill">{course.quizCount}</span>
              </NavLink>
            )}
            {course.flashcardCount > 0 && (
            <NavLink
              to={`/learn/courses/${course.id}/flashcards${query}`}
              className="lesson-list__item"
              aria-current={section === "flashcards" ? "page" : undefined}
              onClick={showContent}
            >
              <Cards size={20} />
              <span>Flashcards</span>
              <span className="pill">{course.flashcardCount}</span>
            </NavLink>
            )}
          </nav>
        )}
    </ListPane>
  );
}

function upTarget(course: LearnCourse, fromModule: string | null) {
  const mod = course.modules.find((m) => m.module.id === fromModule) ?? course.modules[0];
  return mod
    ? { to: `/learn/modules/${mod.module.id}`, label: "Voltar ao módulo" }
    : { to: "/courses", label: "Voltar aos cursos" };
}

type UpTarget = ReturnType<typeof upTarget>;

function CourseLanding({
  course,
  backTo,
  onEnrollmentChange,
}: {
  course: LearnCourse;
  backTo: UpTarget;
  onEnrollmentChange: () => void;
}) {
  const ref = useOverviewEnter<HTMLDivElement>(course.id);
  return (
    <div ref={ref} className="page page--choreo">
      <BackButton fallback={backTo.to} />
      <header className="course-header" style={{ margin: 0 }}>
        <LevelShape level="course" icon={BookOpenText} size={56} category={course.categories[0]} />
        <div className="course-header__text">
          <span className="eyebrow">Curso · {course.totalLessons} {course.totalLessons === 1 ? "aula" : "aulas"}</span>
          <h1>{course.title}</h1>
          <CategoryBadges categories={course.categories} />
        </div>
      </header>
      {course.description && <p className="muted">{course.description}</p>}

      <EnrollButton
        type="courses"
        id={course.id}
        title={course.title}
        enrollment={course.enrollment}
        onChange={onEnrollmentChange}
      />

      {course.completedLessons > 0 && (
        <p className="notice" style={{ margin: 0 }}>
          Você já tem {course.completedLessons} de {course.totalLessons} aulas concluídas aqui. Ao se matricular de
          novo, continua de onde parou.
        </p>
      )}

      {course.modules.length > 0 && (
        <section className="card stack">
          <h2 style={{ fontSize: "1.05rem" }}>Este curso faz parte de</h2>
          <p className="muted">Matricular-se no módulo inteiro também libera este curso, na ordem da trilha.</p>
          <ul className="steps">
            {course.modules.map((m) => (
              <li key={m.module.id}>
                <Link to={`/learn/modules/${m.module.id}`}>{m.module.title}</Link> (curso {m.position})
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function LockedCourse({
  course,
  backTo,
  onEnrollmentChange,
}: {
  course: LearnCourse;
  backTo: UpTarget;
  onEnrollmentChange: () => void;
}) {
  return (
    <div className="page">
      <BackButton fallback={backTo.to} />
      <div className="empty card">
        <LevelShape level="course" icon={Lock} size={64} />
        <h2>{course.title} ainda está bloqueado</h2>
        <p className="muted">
          Você está matriculado, mas este curso segue a ordem da trilha: conclua os cursos anteriores em um dos
          módulos abaixo para desbloquear.
        </p>
        <EnrollButton
          type="courses"
          id={course.id}
          title={course.title}
          enrollment={course.enrollment}
          onChange={onEnrollmentChange}
        />
      </div>
      {course.modules.map((m) => (
        <section key={m.module.id} className="card stack">
          <h3>
            Em <Link to={`/learn/modules/${m.module.id}`}>{m.module.title}</Link> (posição {m.position})
          </h3>
          <ul className="steps">
            {m.missing.map((missing) => (
              <li key={missing.id}>
                Concluir <Link to={`/learn/courses/${missing.id}`}>{missing.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function LessonReader({
  lessonId,
  fromModule,
  up,
  onProgress,
}: {
  lessonId: string;
  fromModule: string | null;
  up: UpTarget;
  onProgress: () => void;
}) {
  const navigate = useNavigate();
  const { showList } = useShell();
  const lesson = useQuery(`learn:lesson:${lessonId}`, () => learnApi.lesson(lessonId), {
    onFetched: () => invalidateQueries("learn:dashboard"),
  });
  const [data, setData] = useState<LearnLesson | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => setData(lesson.data), [lesson.data]);
  useExportable(data?.title, data?.contentMd);

  if (isNotFoundError(lesson.error)) return <NotFoundPage inline what={{ singular: "aula", article: "a" }} />;
  if (lesson.error !== null) return <FormErrors error={lesson.error} onRetry={() => void lesson.reload()} />;
  if (!data) return <LoadingState label="Abrindo a aula…" />;

  const query = fromModule ? `?from=${fromModule}` : "";
  const go = (id: string) => navigate(`/learn/courses/${data.course.id}/${id}${query}`);

  const toggle = async (andGoNext: boolean) => {
    setBusy(true);
    try {
      const result = data.isCompleted ? await learnApi.uncomplete(data.id) : await learnApi.complete(data.id);
      const next = { ...data, isCompleted: result.isCompleted };
      setData(next);
      lesson.setData(next);
      onProgress();
      if (!result.isCompleted) {
        toast.info("Aula marcada como não concluída");
      } else if (!result.course.isCompleted && !result.nextLessonId && result.course.passedQuizzes < result.course.requiredQuizzes) {
        toast.info("Aulas concluídas", {
          description: "Falta atingir a nota mínima nos questionários obrigatórios para concluir o curso.",
          duration: 7000,
        });
      } else if (result.course.isCompleted && !result.nextLessonId) {
        toast.success(`Curso concluído: ${data.course.title}`, {
          description: "Volte à trilha do módulo para ver o que foi desbloqueado.",
          duration: 7000,
        });
      } else {
        toast.success("Aula concluída", { description: `${result.course.completedLessons}/${result.course.totalLessons} no curso` });
      }
      if (andGoNext && result.isCompleted && data.nextId) go(data.nextId);
    } catch (err) {
      toast.error(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="reader">
      <BackButton to={up.to} label={up.label}>
        <button type="button" className="btn btn--ghost mobile-only" onClick={showList}>
          Ver aulas
        </button>
      </BackButton>

      <header className="reader__head no-print">
        <LevelShape level="course" icon={BookOpenText} size={44} />
        <div className="reader__head-text">
          <span className="eyebrow">{data.course.title}</span>
          <span className="reader__pos">
            Aula {data.position} de {data.total}
          </span>
        </div>
        <ProgressRing value={data.position / data.total} size={52} stroke={5} label="Posição no curso" />
      </header>

      <MarkdownRenderer markdown={data.contentMd} />

      <footer className="lesson-footer no-print">
        <button type="button" className="btn btn--ghost" disabled={!data.prevId} onClick={() => data.prevId && go(data.prevId)}>
          <ArrowLeft size={18} /> Anterior
        </button>

        <div className="lesson-footer__main">
          {data.isCompleted ? (
            <button type="button" className="btn" onClick={() => void toggle(false)} disabled={busy}>
              {busy ? <Spinner /> : <CheckCircle size={18} weight="fill" color="var(--success-solid)" />} Concluída · desfazer
            </button>
          ) : (
            <button type="button" className="btn btn--success" onClick={() => void toggle(true)} disabled={busy}>
              {busy ? <Spinner /> : <CheckCircle size={18} />} {data.nextId ? "Concluir e avançar" : "Concluir curso"}
            </button>
          )}
        </div>

        {data.nextId ? (
          <button type="button" className="btn btn--ghost" onClick={() => data.nextId && go(data.nextId)}>
            Próximo <ArrowRight size={18} />
          </button>
        ) : data.isCompleted ? (
          <Link to={up.to} className="btn btn--ghost">
            {up.label} <ArrowRight size={18} />
          </Link>
        ) : (
          <button type="button" className="btn btn--ghost" disabled>
            Próximo <ArrowRight size={18} />
          </button>
        )}
      </footer>
    </div>
  );
}
