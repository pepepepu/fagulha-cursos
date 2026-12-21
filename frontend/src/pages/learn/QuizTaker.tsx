import { ArrowLeft, ArrowRight, ListChecks, PaperPlaneTilt } from "@phosphor-icons/react";
import { useState } from "react";
import { Link } from "react-router";
import { ApiError } from "../../api/client";
import { quizzesLearnApi, type LearnQuiz, type QuizResult } from "../../api/quizzes";
import { FormErrors } from "../../components/FormErrors";
import { QuizChoiceContent } from "../../components/learn/QuizChoice";
import { MarkdownRenderer } from "../../components/MarkdownRenderer";
import { ProgressBar } from "../../components/Progress";
import { Spinner } from "../../components/Spinner";
import { EmptyState, LoadingState } from "../../components/StateViews";
import { useConfirm } from "../../dialog/ConfirmContext";
import { useAction } from "../../hooks/useAction";
import { useQuery } from "../../hooks/useQuery";
import { pluralize } from "../../lib/plural";
import { useToast } from "../../toast/ToastContext";
import { QuizReview } from "./QuizReview";

const signatureOf = (quiz: LearnQuiz) =>
  quiz.questions.flatMap((question) => [question.id, ...question.options.map((option) => option.id)]).join();

const isQuizChanged = (error: unknown) => error instanceof ApiError && error.code === "QUIZ_CHANGED";

export function QuizTaker({ quizId, backTo }: { quizId: string; backTo: string }) {
  const quiz = useQuery(`learn:quiz:${quizId}`, () => quizzesLearnApi.get(quizId));
  const [result, setResult] = useState<QuizResult | null>(null);

  if (quiz.error !== null && !quiz.data) return <FormErrors error={quiz.error} onRetry={() => void quiz.reload()} />;
  if (!quiz.data) return <LoadingState label="Abrindo questionário…" />;
  if (result) {
    const retry = async () => {
      if (await quiz.reload()) setResult(null);
    };
    return (
      <QuizReview
        quiz={quiz.data}
        result={result}
        backTo={backTo}
        retryError={quiz.error}
        retrying={quiz.loading}
        onRetry={() => void retry()}
      />
    );
  }
  return (
    <QuizForm
      key={signatureOf(quiz.data)}
      quiz={quiz.data}
      backTo={backTo}
      onSubmitted={setResult}
      onChanged={quiz.reload}
    />
  );
}

function QuizForm({
  quiz,
  backTo,
  onSubmitted,
  onChanged,
}: {
  quiz: LearnQuiz;
  backTo: string;
  onSubmitted: (result: QuizResult) => void;
  onChanged: () => Promise<unknown>;
}) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const confirm = useConfirm();
  const toast = useToast();
  const total = quiz.questions.length;
  const question = quiz.questions[index];
  const answered = quiz.questions.filter((q) => answers[q.id]).length;

  const [submit, sending] = useAction(
    async () => {
      const chosen = Object.entries(answers).map(([questionId, optionId]) => ({ questionId, optionId }));
      onSubmitted(await quizzesLearnApi.submit(quiz.id, chosen));
    },
    (error) => {
      if (!isQuizChanged(error)) {
        toast.error(error);
        return;
      }
      toast.info("Este questionário foi atualizado", {
        description: "Carregamos a versão nova. Responda de novo para enviar.",
        duration: 7000,
      });
      void onChanged();
    },
  );

  const askSubmit = async () => {
    const missing = total - answered;
    const ok = await confirm({
      title: "Enviar respostas?",
      description:
        missing > 0
          ? `${missing} ${pluralize(missing, "questão está sem resposta e contará", "questões estão sem resposta e contarão")} como erro.`
          : "Depois de enviar, você verá a nota e a correção de cada questão.",
      confirmLabel: "Enviar",
    });
    if (ok) await submit();
  };

  if (!question) return <EmptyState icon={ListChecks} title="Este questionário ainda não tem questões" />;

  return (
    <div className="quiz-runner">
      <div className="fc-session__top">
        <Link to={backTo} className="btn btn--ghost">
          <ArrowLeft size={18} /> Questionários
        </Link>
        <span className="pill">
          {answered}/{total} {pluralize(total, "respondida", "respondidas")}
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
          {question.options.map((option, i) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={answers[question.id] === option.id}
              className="quiz-choice"
              disabled={sending}
              onClick={() => setAnswers((a) => ({ ...a, [question.id]: option.id }))}
            >
              <QuizChoiceContent type={question.type} index={i} text={option.text} />
            </button>
          ))}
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
          <button type="button" className="btn btn--primary" disabled={sending} onClick={() => void askSubmit()}>
            {sending ? <Spinner /> : <PaperPlaneTilt size={18} />} {sending ? "Enviando…" : "Enviar respostas"}
          </button>
        )}
      </footer>
    </div>
  );
}
