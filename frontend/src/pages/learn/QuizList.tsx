import { ArrowRight, ClockCounterClockwise, ListChecks } from "@phosphor-icons/react";
import { Link } from "react-router";
import { quizzesLearnApi, type LearnQuizSummary } from "../../api/quizzes";
import { FormErrors } from "../../components/FormErrors";
import { ProgressTally } from "../../components/learn/ProgressTally";
import { QuizStatusBadge } from "../../components/learn/QuizStatusBadge";
import { EmptyState, LoadingState } from "../../components/StateViews";
import { useQuery } from "../../hooks/useQuery";
import { formatDateTime } from "../../lib/format";
import { coursePath } from "../../lib/paths";
import { plural } from "../../lib/plural";

export function QuizList({
  courseId,
  courseTitle,
  fromModule,
}: {
  courseId: string;
  courseTitle: string;
  fromModule: string | null;
}) {
  const list = useQuery(`learn:quizzes:${courseId}`, () => quizzesLearnApi.list(courseId));
  const quizzes = list.data?.quizzes ?? null;

  if (list.error !== null && !quizzes) return <FormErrors error={list.error} onRetry={() => void list.reload()} />;
  if (!quizzes) return <LoadingState label="Carregando questionários…" />;
  if (quizzes.length === 0)
    return (
      <EmptyState
        icon={ListChecks}
        title="Nenhum questionário neste curso"
        description="Quando houver, eles aparecem aqui."
      />
    );

  const required = quizzes.filter((quiz) => quiz.isRequired);

  return (
    <div className="quiz-page">
      <header className="fc-overview__head">
        <span className="eyebrow">{courseTitle}</span>
        <h1>Questionários</h1>
      </header>
      {required.length > 0 && (
        <section className="card stack">
          <ProgressTally
            label="Obrigatórios aprovados"
            done={required.filter((quiz) => quiz.status === "PASSED").length}
            total={required.length}
            barLabel="Questionários obrigatórios aprovados"
          />
          <p className="muted quiz-page__note">
            Para concluir o curso, conclua todas as aulas e atinja a nota mínima em cada questionário obrigatório.
          </p>
        </section>
      )}
      <ul className="quiz-cards">
        {quizzes.map((quiz) => (
          <QuizCard
            key={quiz.id}
            quiz={quiz}
            href={coursePath(courseId, { target: `quizzes/${quiz.id}`, from: fromModule })}
          />
        ))}
      </ul>
    </div>
  );
}

function QuizCard({ quiz, href }: { quiz: LearnQuizSummary; href: string }) {
  const { attempts } = quiz;
  return (
    <li className="quiz-card card">
      <div className="quiz-card__head">
        <h2>{quiz.title}</h2>
        <span className="quiz-card__badges">
          <span className="pill">{quiz.isRequired ? "Obrigatório" : "Opcional"}</span>
          <QuizStatusBadge status={quiz.status} />
        </span>
      </div>
      {quiz.description && <p className="muted">{quiz.description}</p>}
      <p className="quiz-card__meta">
        {plural(quiz.questionCount, "questão", "questões")} · nota mínima {quiz.passPercent}%
        {quiz.bestScore !== null && ` · melhor nota ${quiz.bestScore}%`}
        {quiz.lesson && ` · aula: ${quiz.lesson.title}`}
      </p>
      <div className="quiz-card__actions">
        <Link to={href} className={`btn${quiz.status === "PASSED" ? "" : " btn--primary"}`}>
          {attempts.length === 0 ? "Começar" : "Refazer"} <ArrowRight size={18} />
        </Link>
      </div>
      {attempts.length > 0 && (
        <details className="quiz-history">
          <summary>
            <ClockCounterClockwise size={16} /> Histórico de tentativas ({attempts.length})
          </summary>
          <ol>
            {attempts.map((attempt) => (
              <li key={attempt.id}>
                <span>{formatDateTime(attempt.createdAt)}</span>
                <span>
                  {attempt.correctCount}/{attempt.totalCount} · <strong>{attempt.scorePercent}%</strong>
                </span>
                <QuizStatusBadge
                  status={attempt.passed ? "PASSED" : "RETRY"}
                  label={attempt.passed ? undefined : "Abaixo da mínima"}
                />
              </li>
            ))}
          </ol>
        </details>
      )}
    </li>
  );
}
