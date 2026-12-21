import { ratioOf } from "../../lib/progress";
import { ProgressBar } from "../Progress";

export function TallyRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="course-card__meta">
      <span>{label}</span>
      <span className="pill">{value}</span>
    </div>
  );
}

export function ProgressTally({
  label,
  done,
  total,
  barLabel = label,
}: {
  label: string;
  done: number;
  total: number;
  barLabel?: string;
}) {
  return (
    <>
      <TallyRow label={label} value={`${done}/${total}`} />
      <ProgressBar value={ratioOf(done, total)} label={barLabel} />
    </>
  );
}
