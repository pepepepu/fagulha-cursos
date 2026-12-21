import type { QuizStatus } from "../../api/quizzes";

const STATUS_LABEL: Record<QuizStatus, string> = {
  PENDING: "Pendente",
  PASSED: "Aprovado",
  RETRY: "Tentar novamente",
};

export function QuizStatusBadge({ status, label = STATUS_LABEL[status] }: { status: QuizStatus; label?: string }) {
  return (
    <span className="quiz-status" data-status={status}>
      {label}
    </span>
  );
}
