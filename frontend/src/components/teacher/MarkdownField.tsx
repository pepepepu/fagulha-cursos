import { useId, useState } from "react";
import { MarkdownRenderer } from "../MarkdownRenderer";

export function MarkdownField({
  label,
  hint,
  value,
  onChange,
  rows = 4,
  autoFocus,
  placeholder,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  const [preview, setPreview] = useState(false);
  const id = useId();

  return (
    <div className="field md-field">
      <div className="md-field__head">
        <label htmlFor={id} className="field__label">
          {label}
          {hint && <span className="muted md-field__hint"> · {hint}</span>}
        </label>
        <div className="md-field__toggle" role="group" aria-label={`Modo de ${label}`}>
          <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)}>
            Escrever
          </button>
          <button type="button" aria-pressed={preview} onClick={() => setPreview(true)}>
            Prévia
          </button>
        </div>
      </div>
      {preview ? (
        <div className="md-field__preview">
          {value.trim() ? <MarkdownRenderer markdown={value} className="prose--compact" /> : <p className="muted">Nada para mostrar ainda.</p>}
        </div>
      ) : (
        <textarea
          id={id}
          className="input md-field__input"
          value={value}
          rows={rows}
          data-autofocus={autoFocus || undefined}
          spellCheck
          placeholder={placeholder ?? "Markdown, `código` e fórmulas com $...$ ou $$...$$"}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}
