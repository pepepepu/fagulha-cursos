import type { LessonRef } from "../../lib/bulkImport";
import { Dropdown } from "../popover/Dropdown";

const NO_LESSON = "none";

export function LessonSelect({
  lessons,
  value,
  onChange,
}: {
  lessons: LessonRef[];
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  return (
    <div className="field">
      <span className="field__label">Aula vinculada (opcional)</span>
      <Dropdown<string>
        label="Aula vinculada"
        value={value ?? NO_LESSON}
        onChange={(v) => onChange(v === NO_LESSON ? null : v)}
        options={[
          { value: NO_LESSON, label: "Nenhuma aula" },
          ...lessons.map((l, i) => ({ value: l.id, label: `${i + 1}. ${l.title}` })),
        ]}
      />
    </div>
  );
}
