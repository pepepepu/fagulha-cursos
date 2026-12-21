import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "../Modal";

export type MathMode = "inline" | "block";
export type MathTarget = { mode: MathMode; latex: string; pos: number | null };

type Props = {
  target: MathTarget | null;
  onClose: () => void;
  onApply: (target: MathTarget) => void;
};

export function MathDialog({ target, onClose, onApply }: Props) {
  const titleId = useId();
  return (
    <Modal open={target !== null} onClose={onClose} labelledBy={titleId} size="md">
      {target && <MathForm titleId={titleId} target={target} onClose={onClose} onApply={onApply} />}
    </Modal>
  );
}

function MathForm({ titleId, target, onClose, onApply }: Props & { titleId: string; target: MathTarget }) {
  const [latex, setLatex] = useState(target.latex);
  const isInline = target.mode === "inline";
  const submitLabel = target.pos === null ? "Inserir" : latex.trim() ? "Atualizar" : "Remover";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onApply({ ...target, latex: latex.trim() });
  };

  return (
    <form className="modal__form" onSubmit={submit}>
      <ModalHeader onClose={onClose}>
        <h2 id={titleId} className="modal__title">
          {isInline ? "Fórmula na linha" : "Fórmula em destaque"}
        </h2>
      </ModalHeader>
      <ModalBody>
        <label className="field">
          <span className="field__label">LaTeX</span>
          <textarea
            className="input note-dialog__latex"
            value={latex}
            data-autofocus
            rows={isInline ? 2 : 4}
            spellCheck={false}
            placeholder={isInline ? "a^2 + b^2 = c^2" : "\\int_0^1 x^2\\,dx"}
            onChange={(e) => setLatex(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey || isInline)) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
        </label>
        <div className="note-dialog__preview prose" aria-live="polite">
          <MathPreview latex={latex} block={!isInline} />
        </div>
      </ModalBody>
      <ModalFooter>
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Cancelar
        </button>
        <button type="submit" className="btn btn--primary">
          {submitLabel}
        </button>
      </ModalFooter>
    </form>
  );
}

function MathPreview({ latex, block }: { latex: string; block: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let cancelled = false;
    void import("katex").then(({ default: katex }) => {
      if (cancelled || !ref.current) return;
      katex.render(latex || "\\;", ref.current, { throwOnError: false, displayMode: block, strict: "ignore" });
    });
    return () => {
      cancelled = true;
    };
  }, [latex, block]);
  return <span ref={ref} />;
}
