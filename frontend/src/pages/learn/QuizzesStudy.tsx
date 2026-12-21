import { ArrowLeft, ArrowRight, CheckCircle, ClockCounterClockwise, ListChecks, PaperPlaneTilt, XCircle } from "@phosphor-icons/react";
import { useState } from "react";
import { Link } from "react-router";
import {
  quizzesLearnApi,
  type LearnQuiz,
  type LearnQuizSummary,
  type QuizResult,
  type QuizStatus,
} from "../../api/quizzes";
import { FormErrors } from "../../components/FormErrors";
import { InlineMarkdown, MarkdownRenderer } from "../../components/MarkdownRenderer";
import { ProgressBar } from "../../components/Progress";
import { Spinner } from "../../components/Spinner";
import { EmptyState, LoadingState } from "../../components/StateViews";
import { useConfirm } from "../../dialog/ConfirmContext";
import { useQuery } from "../../hooks/useQuery";
import { invalidateQueries } from "../../lib/queryCache";
import { useToast } from "../../toast/ToastContext";

const STATUS_LABEL: Record<QuizStatus, string> = {
  PENDING: "Pendente",
  PASSED: "Aprovado",
  RETRY: "Tentar novamente",
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

const LETTERS = "ABCDEFGHIJ";

export function QuizList({ courseId, courseTitle, query }: { courseId: string; courseTitle: string; query: string }) {
  const list = useQuery(`learn:quizzes:${courseId}`, () => quizzesLearnApi.list(courseId));
  const quizzes = list.data?.quizzes ?? null;

  if (list.error !== null && !quizzes) return <FormErrors error={list.error} onRetry={() => void list.reload()} />;
  if (!quizzes) return <LoadingState label="Carregando questionários…" />;
  if (quizzes.length === 0) {
    return <EmptyState icon={ListChecks} title="Nenhum questionário neste curso" description="Quando houver, eles aparecem aqui." />;
  }

  const required = quizzes.filter((q) => q.isRequired);
  const passed = required.filter((q) => q.status === "PASSED").length;

  return (
    <div className="quiz-page">
      <header className="fc-overview__head">
        <span className="eyebrow">{courseTitle}</span>
        <h1>Questionários</h1>
      </header>
      {required.length > 0 && (
        <section className="card stack">
          <div className="course-card__meta">
            <span>Obrigatórios aprovados</span>
            <span className="pill">
              {passed}/{required.length}
            </span>
          </div>
          <ProgressBar value={passed / required.length} label="Questionários obrigatórios aprovados" />
          <p className="muted quiz-page__note">
            Para concluir o curso, conclua todas as aulas e atinja a nota mínima em cada questionário obrigatório.
          </p>
        </section>
      )}
      <ul className="quiz-cards">
        {quizzes.map((quiz) => (
          <QuizCard key={quiz.id} quiz={quiz} href={`/learn/courses/${courseId}/quizzes/${quiz.id}${query}`} />
        ))}
      </ul>
    </div>
  );
}

function QuizCard({ quiz, href }: { quiz: LearnQuizSummary; href: string }) {
  return (
    <li className="quiz-card card">
      <div className="quiz-card__head">
        <h2>{quiz.title}</h2>
        <span className="quiz-card__badges">
          {quiz.isRequired ? <span className="pill">Obrigatório</span> : <span className="pill">Opcional</span>}
          <span className="quiz-status" data-status={quiz.status}>
            {STATUS_LABEL[quiz.status]}
          </span>
        </span>
      </div>
      {quiz.description && <p className="muted">{quiz.description}</p>}
      <p className="quiz-card__meta">
        {quiz.questionCount} {quiz.questionCount === 1 ? "questão" : "questões"} · nota mínima {quiz.passPercent}%
        {quiz.bestScore !== null && ` · melhor nota ${quiz.bestScore}%`}
        {quiz.lesson && ` · aula: ${quiz.lesson.title}`}
      </p>
      <div className="quiz-card__actions">
        <Link to={href} className={`btn${quiz.status === "PASSED" ? "" : " btn--primary"}`}>
          {quiz.attempts.length === 0 ? "Começar" : "Refazer"} <ArrowRight size={18} />
        </Link>
      </div>
      {quiz.attempts.length > 0 && (
        <details className="quiz-history">
          <summary>
            <ClockCounterClockwise size={16} /> Histórico de tentativas ({quiz.attempts.length})
          </summary>
          <ol>
            {quiz.attempts.map((a) => (
              <li key={a.id}>
                <span>{formatDate(a.createdAt)}</span>
                <span>
                  {a.correctCount}/{a.totalCount} · <strong>{a.scorePercent}%</strong>
                </span>
                <span className="quiz-status" data-status={a.passed ? "PASSED" : "RETRY"}>
                  {a.passed ? "Aprovado" : "Abaixo da mínima"}
                </span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </li>
  );
}

export function QuizTaker({ quizId, backTo }: { quizId: string; backTo: string }) {
  const [round, setRound] = useState(0);
  return <QuizRound key={`${quizId}:${round}`} quizId={quizId} round={round} backTo={backTo} onRetry={() => setRound((r) => r + 1)} />;
}

function QuizRound({
  quizId,
  round,
  backTo,
  onRetry,
}: {
  quizId: string;
  round: number;
  backTo: string;
  onRetry: () => void;
}) {
  const quiz = useQuery(`learn:quiz:${quizId}:${round}`, () => quizzesLearnApi.get(quizId));
  const [result, setResult] = useState<QuizResult | null>(null);

  if (quiz.error !== null && !quiz.data) return <FormErrors error={quiz.error} onRetry={() => void quiz.reload()} />;
  if (!quiz.data) return <LoadingState label="Abrindo questionário…" />;
  if (result) return <QuizResultView quiz={quiz.data} result={result} backTo={backTo} onRetry={onRetry} />;
  return <QuizForm quiz={quiz.data} backTo={backTo} onSubmitted={setResult} />;
}

function QuizForm({
  quiz,
  backTo,
  onSubmitted,
}: {
  quiz: LearnQuiz;
  backTo: string;
  onSubmitted: (result: QuizResult) => void;
}) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const confirm = useConfirm();
  const toast = useToast();
  const total = quiz.questions.length;
  const question = quiz.questions[index];
  const answered = quiz.questions.filter((q) => answers[q.id]).length;

  const submit = async () => {
    const missing = total - answered;
    const ok = await confirm({
      title: "Enviar respostas?",
      description:
        missing > 0
          ? `${missing} ${missing === 1 ? "questão está" : "questões estão"} sem resposta e ${missing === 1 ? "contará" : "contarão"} como erro.`
          : "Depois de enviar, você verá a nota e a correção de cada questão.",
      confirmLabel: "Enviar",
    });
    if (!ok) return;
    setSending(true);
    try {
      const result = await quizzesLearnApi.submit(
        quiz.id,
        Object.entries(answers).map(([questionId, optionId]) => ({ questionId, optionId })),
      );
      invalidateQueries(`learn:quizzes:${quiz.courseId}`);
      onSubmitted(result);
    } catch (err) {
      toast.error(err);
    } finally {
      setSending(false);
    }
  };

  if (!question) {
    return <EmptyState icon={ListChecks} title="Este questionário ainda não tem questões" />;
  }

  return (
    <div className="quiz-runner">
      <div className="fc-session__top">
        <Link to={backTo} className="btn btn--ghost">
          <ArrowLeft size={18} /> Questionários
        </Link>
        <span className="pill">
          {answered}/{total} respondidas
        </span>
      </div>
      <header className="quiz-runner__head">
        <span className="eyebrow">{quiz.title}</span>
        <span className="quiz-runner__pos">
          Questão {index + 1} de {total}
        </span>
      </header>
      <ProgressBar value={answered / total} label="Questões respondidas" />

      <nav className="quiz-dots" aria-label="Ir para a questão">
        {quiz.questions.map((q, i) => (
          <button
            key={q.id}
            type="button"
            className="quiz-dot"
            aria-current={i === index ? "step" : undefined}
            data-answered={Boolean(answers[q.id])}
            aria-label={`Questão ${i + 1}${answers[q.id] ? ", respondida" : ""}`}
            onClick={() => setIndex(i)}
          >
            {i + 1}
          </button>
        ))}
      </nav>

      <section className="quiz-question-view card">
        <MarkdownRenderer markdown={question.promptMd} />
        <div className="quiz-choices" role="radiogroup" aria-label={`Alternativas da questão ${index + 1}`}>
          {question.options.map((option, i) => {
            const selected = answers[question.id] === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className="quiz-choice"
                onClick={() => setAnswers((a) => ({ ...a, [question.id]: option.id }))}
              >
                <span className="quiz-choice__letter">{question.type === "TRUE_FALSE" ? (i === 0 ? "V" : "F") : LETTERS[i]}</span>
                <span className="quiz-choice__text">
                  <InlineMarkdown markdown={option.text} />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <footer className="quiz-runner__nav">
        <button type="button" className="btn btn--ghost" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
          <ArrowLeft size={18} /> Anterior
        </button>
        {index < total - 1 ? (
          <button type="button" className="btn" onClick={() => setIndex((i) => i + 1)}>
            Próxima <ArrowRight size={18} />
          </button>
        ) : (
          <button type="button" className="btn btn--primary" disabled={sending} onClick={() => void submit()}>
            {sending ? <Spinner /> : <PaperPlaneTilt size={18} />} Enviar respostas
          </button>
        )}
      </footer>
    </div>
  );
}

function QuizResultView({
  quiz,
  result,
  backTo,
  onRetry,
}: {
  quiz: LearnQuiz;
  result: QuizResult;
  backTo: string;
  onRetry: () => void;
}) {
  const { attempt, course } = result;
  const lessonsLeft = course.totalLessons - course.completedLessons;
  const quizzesLeft = course.requiredQuizzes - course.passedQuizzes;

  return (
    <div className="quiz-runner">
      <section className="quiz-score card" data-passed={attempt.passed}>
        {attempt.passed ? <CheckCircle size={48} weight="duotone" /> : <XCircle size={48} weight="duotone" />}
        <span className="eyebrow">{quiz.title}</span>
        <strong className="quiz-score__value">{attempt.scorePercent}%</strong>
        <p>
          {attempt.correctCount} de {attempt.totalCount} corretas ·{" "}
          {attempt.passed ? "nota mínima atingida" : `faltou chegar a ${result.passPercent}%`}
        </p>
        <p className="muted">
          {course.isCompleted
            ? "Curso concluído. Parabéns!"
            : quiz.isRequired
              ? [
                  lessonsLeft > 0 && `${lessonsLeft} ${lessonsLeft === 1 ? "aula pendente" : "aulas pendentes"}`,
                  quizzesLeft > 0 &&
                    `${quizzesLeft} ${quizzesLeft === 1 ? "questionário obrigatório pendente" : "questionários obrigatórios pendentes"}`,
                ]
                  .filter(Boolean)
                  .join(" e ") + " para concluir o curso."
              : "Este questionário é opcional e não afeta a conclusão do curso."}
        </p>
        <div className="quiz-score__actions">
          <button type="button" className="btn" onClick={onRetry}>
            Tentar novamente
          </button>
          <Link to={backTo} className="btn btn--primary">
            Voltar aos questionários
          </Link>
        </div>
      </section>

      <h2 className="quiz-review__title">Correção</h2>
      <ol className="quiz-review">
        {result.review.map((q, index) => (
          <li key={q.id} className="quiz-review__item card" data-correct={q.isCorrect}>
            <div className="quiz-review__head">
              <strong>Questão {index + 1}</strong>
              <span className="quiz-status" data-status={q.isCorrect ? "PASSED" : "RETRY"}>
                {q.isCorrect ? "Correta" : q.selectedOptionId ? "Incorreta" : "Sem resposta"}
              </span>
            </div>
            <MarkdownRenderer markdown={q.promptMd} />
            <ul className="quiz-review__options">
              {q.options.map((o, i) => {
                const picked = o.id === q.selectedOptionId;
                return (
                  <li key={o.id} className="quiz-choice" data-correct={o.isCorrect} data-picked={picked}>
                    <span className="quiz-choice__letter">{q.type === "TRUE_FALSE" ? (i === 0 ? "V" : "F") : LETTERS[i]}</span>
                    <span className="quiz-choice__text">
                      <InlineMarkdown markdown={o.text} />
                    </span>
                    <span className="quiz-choice__tag">
                      {o.isCorrect ? (
                        <CheckCircle size={18} weight="fill" aria-hidden="true" />
                      ) : picked ? (
                        <XCircle size={18} weight="fill" aria-hidden="true" />
                      ) : null}
                      {o.isCorrect && picked ? "Sua resposta · correta" : o.isCorrect ? "Correta" : picked ? "Sua resposta" : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
            {q.explanationMd && (
              <div className="quiz-review__explanation">
                <span className="field__label">Explicação</span>
                <MarkdownRenderer markdown={q.explanationMd} className="prose--compact" />
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
