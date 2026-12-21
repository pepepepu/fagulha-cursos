import { X } from "@phosphor-icons/react";
import { useId, useState, type FormEvent } from "react";
import { notebooksApi, type Notebook, type NotebookInput } from "../../api/notebooks";
import { useAction } from "../../hooks/useAction";
import { useToast } from "../../toast/ToastContext";
import { ActionError } from "../ActionError";
import { IconButton } from "../IconButton";
import { Modal } from "../Modal";
import { NOTEBOOK_COLORS, NOTEBOOK_COVERS, NotebookCoverArt } from "./NotebookCoverArt";

type NotebookTarget = NotebookInput & { id: string };

const EMPTY: NotebookInput = { title: "", color: "ember", cover: "dots" };

export function NotebookFormModal({
  target,
  onClose,
  onSaved,
}: {
  target: NotebookTarget | "new" | null;
  onClose: () => void;
  onSaved: (notebook: Notebook, isNew: boolean) => void;
}) {
  const titleId = useId();
  const [form, setForm] = useState<NotebookInput>(EMPTY);
  const [error, setError] = useState<unknown>(null);
  const targetKey = target === null || target === "new" ? target : target.id;
  const [lastKey, setLastKey] = useState(targetKey);
  const toast = useToast();

  if (targetKey !== lastKey) {
    setLastKey(targetKey);
    if (target) {
      setForm(target === "new" ? EMPTY : { title: target.title, color: target.color, cover: target.cover });
      setError(null);
    }
  }

  const isNew = target === "new";

  const [save, saving] = useAction(async () => {
    if (!target) return;
    setError(null);
    const saved = target === "new" ? await notebooksApi.create(form) : await notebooksApi.update(target.id, form);
    toast.success(isNew ? "Caderno criado" : "Caderno atualizado");
    onSaved(saved, isNew);
  }, setError);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void save();
  };

  return (
    <Modal open={target !== null} onClose={onClose} labelledBy={titleId} size="lg">
      <form className="nb-form" onSubmit={submit}>
        <header className="nb-form__head">
          <h2 id={titleId}>{isNew ? "Novo caderno" : "Editar caderno"}</h2>
          <IconButton size="sm" label="Fechar" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </header>

        <div className="nb-form__body scroll-area">
          <div className="nb-form__preview" data-color={form.color}>
            <NotebookCoverArt color={form.color} cover={form.cover} />
            <span className="nb-label">
              <span className="nb-label__title">{form.title.trim() || "Sem título"}</span>
            </span>
          </div>

          <div className="nb-form__fields">
            <label className="field">
              <span className="field__label">Título</span>
              <input
                className="input"
                value={form.title}
                maxLength={120}
                required
                data-autofocus
                placeholder="Ex.: Cálculo I, ideias soltas…"
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </label>

            <fieldset className="field nb-form__group">
              <legend className="field__label">Cor</legend>
              <div className="nb-swatches" role="radiogroup" aria-label="Cor do caderno">
                {NOTEBOOK_COLORS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    role="radio"
                    aria-checked={form.color === c.key}
                    aria-label={c.label}
                    title={c.label}
                    className="nb-swatch"
                    data-color={c.key}
                    onClick={() => setForm((f) => ({ ...f, color: c.key }))}
                  />
                ))}
              </div>
            </fieldset>

            <fieldset className="field nb-form__group">
              <legend className="field__label">Capa</legend>
              <div className="nb-covers" role="radiogroup" aria-label="Capa do caderno">
                {NOTEBOOK_COVERS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    role="radio"
                    aria-checked={form.cover === c.key}
                    className="nb-cover-option"
                    onClick={() => setForm((f) => ({ ...f, cover: c.key }))}
                  >
                    <NotebookCoverArt color={form.color} cover={c.key} />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <ActionError error={error} />
          </div>
        </div>

        <footer className="nb-form__foot">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn--primary" disabled={saving || !form.title.trim()}>
            {saving ? "Salvando…" : isNew ? "Criar caderno" : "Salvar"}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
