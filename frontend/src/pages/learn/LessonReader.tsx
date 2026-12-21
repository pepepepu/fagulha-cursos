import { ArrowLeft, ArrowRight, CheckCircle } from "@phosphor-icons/react";
import { Link, useNavigate } from "react-router";
import { isNotFoundError } from "../../api/client";
import { learnApi, type CompletionResult, type LearnCourse } from "../../api/learn";
import { useAction } from "../../hooks/useAction";
import { useQuery } from "../../hooks/useQuery";
import { useShell } from "../../layout/AppShell";
import { useExportable } from "../../layout/ExportContext";
import { coursePath, learnPath } from "../../lib/paths";
import { onlyQuizzesLeft, pendingLessons, pendingQuizzes } from "../../lib/progress";
import { invalidateQueries } from "../../lib/queryCache";
import { NotFoundPage } from "../NotFoundPage";
import { useToast } from "../../toast/ToastContext";
import { BackButton } from "../../components/BackButton";
import { FormErrors } from "../../components/FormErrors";
import { LevelShape } from "../../components/LevelShape";
import { MarkdownRenderer } from "../../components/MarkdownRenderer";
import { ProgressRing } from "../../components/Progress";
import { Spinner } from "../../components/Spinner";
import { LoadingState } from "../../components/StateViews";

function nextStep(course: LearnCourse, fromModule: string | null) {
  if (onlyQuizzesLeft(course))
    return { to: coursePath(course.id, { target: "quizzes", from: fromModule }), label: "Ir para os questionários" };
  const parent = course.modules.find((m) => m.module.id === fromModule) ?? course.modules[0];
  return parent
    ? { to: learnPath("module", parent.module.id), label: "Ir para o módulo" }
    : { to: "/courses", label: "Ver outros cursos" };
}

export function LessonReader({
  course,
  lessonId,
  fromModule,
}: {
  course: LearnCourse;
  lessonId: string;
  fromModule: string | null;
}) {
  const navigate = useNavigate();
  const { showList } = useShell();
  const toast = useToast();
  const lesson = useQuery(`learn:lesson:${lessonId}`, () => learnApi.lesson(lessonId), {
    onFetched: () => invalidateQueries("learn:dashboard"),
  });
  const data = lesson.data;

  useExportable(data?.title, data?.contentMd);

  const go = (id: string | null) => {
    if (id) navigate(coursePath(course.id, { target: id, from: fromModule }));
  };

  const announce = (result: CompletionResult) => {
    if (!result.isCompleted) {
      toast.info("Aula marcada como não concluída");
    } else if (result.course.isCompleted) {
      toast.success(`Curso concluído: ${course.title}`, {
        description: "Volte à trilha do módulo para ver o que foi desbloqueado.",
        duration: 7000,
      });
    } else if (onlyQuizzesLeft(result.course)) {
      toast.info("Aulas concluídas", {
        description: "Falta atingir a nota mínima nos questionários obrigatórios para concluir o curso.",
        duration: 7000,
      });
    } else {
      toast.success("Aula concluída", {
        description: `${result.course.completedLessons}/${result.course.totalLessons} no curso`,
      });
    }
  };

  const [toggle, busy] = useAction(async () => {
    if (!data) return;
    const result = data.isCompleted ? await learnApi.uncomplete(data.id) : await learnApi.complete(data.id);
    lesson.setData({ ...data, isCompleted: result.isCompleted });
    announce(result);
    if (result.isCompleted) go(data.nextId);
  });

  if (!data) {
    if (isNotFoundError(lesson.error)) return <NotFoundPage inline what={{ singular: "aula", article: "a" }} />;
    if (lesson.error !== null) return <FormErrors error={lesson.error} onRetry={() => void lesson.reload()} />;
    return <LoadingState label="Abrindo a aula…" />;
  }

  const finishesCourse = pendingLessons(course) === 1 && pendingQuizzes(course) === 0;
  const next = nextStep(course, fromModule);

  return (
    <div className="reader">
      <BackButton to="/courses" label="Cursos">
        <button type="button" className="btn btn--ghost mobile-only" onClick={showList}>
          Ver aulas
        </button>
      </BackButton>

      <header className="reader__head no-print">
        <LevelShape level="course" size={44} />
        <div className="reader__head-text">
          <span className="eyebrow">{course.title}</span>
          <span className="reader__pos">
            Aula {data.position} de {data.total}
          </span>
        </div>
        <ProgressRing value={data.position / data.total} size={52} stroke={5} label="Posição no curso" />
      </header>

      <MarkdownRenderer markdown={data.contentMd} />

      <footer className="lesson-footer no-print">
        <button type="button" className="btn btn--ghost" disabled={!data.prevId} onClick={() => go(data.prevId)}>
          <ArrowLeft size={18} /> Anterior
        </button>

        <div className="lesson-footer__main">
          <button
            type="button"
            className={data.isCompleted ? "btn" : "btn btn--success"}
            onClick={() => void toggle()}
            disabled={busy}
          >
            {busy ? (
              <Spinner />
            ) : data.isCompleted ? (
              <CheckCircle size={18} weight="fill" color="var(--success-solid)" />
            ) : (
              <CheckCircle size={18} />
            )}{" "}
            {data.isCompleted
              ? "Concluída · desfazer"
              : data.nextId
                ? "Concluir e avançar"
                : finishesCourse
                  ? "Concluir curso"
                  : "Concluir aula"}
          </button>
        </div>

        {!data.nextId && data.isCompleted ? (
          <Link to={next.to} className="btn btn--ghost">
            {next.label} <ArrowRight size={18} />
          </Link>
        ) : (
          <button type="button" className="btn btn--ghost" disabled={!data.nextId} onClick={() => go(data.nextId)}>
            Próximo <ArrowRight size={18} />
          </button>
        )}
      </footer>
    </div>
  );
}
