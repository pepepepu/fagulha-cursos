import { useId, useState, type FormEvent } from "react";
import { Modal } from "../Modal";

export function LinkDialog({
  open,
  initialUrl,
  onClose,
  onApply,
}: {
  open: boolean;
  initialUrl: string;
  onClose: () => void;
  onApply: (url: string) => void;
}) {
  const titleId = useId();
  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId} size="sm">
      <LinkForm titleId={titleId} initialUrl={initialUrl} onClose={onClose} onApply={onApply} />
    </Modal>
  );
}

function LinkForm({
  titleId,
  initialUrl,
  onClose,
  onApply,
}: {
  titleId: string;
  initialUrl: string;
  onClose: () => void;
  onApply: (url: string) => void;
}) {
  const [url, setUrl] = useState(initialUrl);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onApply(url.trim());
  };

  return (
    <form className="note-dialog" onSubmit={submit}>
      <h2 id={titleId}>Link</h2>
      <label className="field">
        <span className="field__label">Endereço</span>
        <input
          className="input"
          value={url}
          data-autofocus
          inputMode="url"
          placeholder="https://"
          onChange={(e) => setUrl(e.target.value)}
        />
      </label>
      <p className="muted note-dialog__hint">Deixe em branco para remover o link.</p>
      <div className="note-dialog__actions">
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Cancelar
        </button>
        <button type="submit" className="btn btn--primary">
          Aplicar
        </button>
      </div>
    </form>
  );
}
