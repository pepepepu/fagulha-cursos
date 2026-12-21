import { useId, useState, type FormEvent } from "react";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "../Modal";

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
    <form className="modal__form" onSubmit={submit}>
      <ModalHeader onClose={onClose}>
        <h2 id={titleId} className="modal__title">
          Link
        </h2>
      </ModalHeader>
      <ModalBody>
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
      </ModalBody>
      <ModalFooter>
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Cancelar
        </button>
        <button type="submit" className="btn btn--primary">
          Aplicar
        </button>
      </ModalFooter>
    </form>
  );
}
