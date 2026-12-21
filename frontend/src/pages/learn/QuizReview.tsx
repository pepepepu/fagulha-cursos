import { CheckCircle, XCircle } from "@phosphor-icons/react";
import { Link } from "react-router";
import type { LearnQuiz, QuizResult } from "../../api/quizzes";
import { ActionError } from "../../components/ActionError";
import { QuizChoiceContent } from "../../components/learn/QuizChoice";
import { QuizStatusBadge } from "../../components/learn/QuizStatusBadge";
import { MarkdownRenderer } from "../../components/MarkdownRenderer";
import { Spinner } from "../../components/Spinner";
import { pendingSummary } from "../../lib/progress";

type ReviewItem = QuizResult["review"][number];

export function QuizReview({
  quiz,
  result,
  backTo,
  retryError,
  retrying,
  onRetry,
}: {
  quiz: LearnQuiz;
  result: QuizResult;
  backTo: string;
  retryError: unknown;
  retrying: boolean;
  onRetry: () => void;
}) {
  const { attempt, course } = result;
  const ResultIcon = attempt.passed ? CheckCircle : XCircle;
  const outlook = course.isCompleted
    ? "Curso concluído. Parabéns!"
    : quiz.isRequired
      ? `${pendingSummary(course)} para concluir o curso.`
      : "Este questionário é opcional e não afeta a conclusão do curso.";

  return (
    <div className="quiz-runner">
      <section className="quiz-score card" data-passed={attempt.passed}>
        <ResultIcon size={48} weight="duotone" />
        <span className="eyebrow">{quiz.title}</span>
        <strong className="quiz-score__value">{attempt.scorePercent}%</strong>
        <p>
          {attempt.correctCount} de {attempt.totalCount} corretas ·{" "}
          {attempt.passed ? "nota mínima atingida" : `faltou chegar a ${result.passPercent}%`}
        </p>
        <p className="muted">{outlook}</p>
        <div className="quiz-score__actions">
          <button type="button" className="btn" onClick={onRetry} disabled={retrying}>
            {retrying && <Spinner />} Tentar novamente
          </button>
          <Link to={backTo} className="btn btn--primary">
            Voltar aos questionários
          </Link>
        </div>
        <ActionError error={retryError} />
      </section>

      <h2 className="quiz-review__title">Correção</h2>
      <ol className="quiz-review">
        {result.review.map((question, index) => (
          <ReviewQuestion key={question.id} question={question} position={index + 1} />
        ))}
      </ol>
    </div>
  );
}

function answerTag(isCorrect: boolean, isPicked: boolean) {
  if (isPicked) return isCorrect ? "Sua resposta · correta" : "Sua resposta";
  return isCorrect ? "Correta" : "";
}

function ReviewQuestion({ question, position }: { question: ReviewItem; position: number }) {
  const outcome = question.isCorrect ? "Correta" : question.selectedOptionId ? "Incorreta" : "Sem resposta";
  return (
    <li className="quiz-review__item card" data-correct={question.isCorrect}>
      <div className="quiz-review__head">
        <strong>Questão {position}</strong>
        <QuizStatusBadge status={question.isCorrect ? "PASSED" : "RETRY"} label={outcome} />
      </div>
      <MarkdownRenderer markdown={question.promptMd} />
      <ul className="quiz-review__options">
        {question.options.map((option, index) => {
          const isPicked = option.id === question.selectedOptionId;
          return (
            <li key={option.id} className="quiz-choice" data-correct={option.isCorrect} data-picked={isPicked}>
              <QuizChoiceContent type={question.type} index={index} text={option.text} />
              <span className="quiz-choice__tag">{answerTag(option.isCorrect, isPicked)}</span>
            </li>
          );
        })}
      </ul>
      {question.explanationMd && (
        <div className="quiz-review__explanation">
          <span className="field__label">Explicação</span>
          <MarkdownRenderer markdown={question.explanationMd} className="prose--compact" />
        </div>
      )}
    </li>
  );
}
