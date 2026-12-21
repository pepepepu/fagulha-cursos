import { ApiError } from "../api/client";
import { errorMessage } from "../toast/ToastContext";

export function ActionError({ error }: { error: unknown }) {
  if (!error) return null;
  const issues = error instanceof ApiError ? (error.issues ?? []).map((issue) => issue.message) : [];
  const messages = issues.length > 0 ? [...new Set(issues)] : [errorMessage(error)];
  return <ProblemList problems={messages} />;
}

export function ProblemList({ problems }: { problems: string[] }) {
  if (problems.length === 0) return null;
  return (
    <ul className="problem-list" role="alert">
      {problems.map((problem) => (
        <li key={problem}>{problem}</li>
      ))}
    </ul>
  );
}
