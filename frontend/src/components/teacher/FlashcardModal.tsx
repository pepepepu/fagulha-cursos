import { Cards } from "@phosphor-icons/react";
import { useId, useState, type FormEvent } from "react";
import { flashcardsAdminApi, type AdminFlashcard, type FlashcardInput } from "../../api/flashcards";
import { useAction } from "../../hooks/useAction";
import type { LessonRef } from "../../lib/bulkImport";
import { useToast } from "../../toast/ToastContext";
import { ActionError } from "../ActionError";
import { Modal, ModalBody, ModalFeedback, ModalFooter, ModalHeader } from "../Modal";
import { LessonSelect } from "./LessonSelect";
import { MarkdownField } from "./MarkdownField";

const EMPTY: FlashcardInput = { front: "", back: "", lessonId: null };

export function FlashcardModal({
  courseId,
  lessons,
  target,
  onClose,
}: {
  courseId: string;
  lessons: LessonRef[];
  target: AdminFlashcard | "new" | null;
  onClose: () => void;
}) {
  const titleId = useId();
  const toast = useToast();
  const [form, setForm] = useState<FlashcardInput>(EMPTY);
  const [error, setError] = useState<unknown>(null);
  const key = target === null || target === "new" ? target : target.id;
  const [lastKey, setLastKey] = useState(key);

  if (key !== lastKey) {
    setLastKey(key);
    if (target) {
      setForm(
        target === "new"
          ? EMPTY
          : { front: target.front, back: target.back, lessonId: target.lessonId },
      );
      setError(null);
    }
  }

  const [save, saving] = useAction(async (createAnother: boolean) => {
    if (!target) return;
    setError(null);
    if (target === "new") await flashcardsAdminApi.create(courseId, form);
    else await flashcardsAdminApi.update(target.id, form);
    toast.success(target === "new" ? "Flashcard criado" : "Flashcard atualizado");
    if (createAnother) setForm((f) => ({ ...EMPTY, lessonId: f.lessonId }));
    else onClose();
  }, setError);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void save(false);
  };

  const valid = form.front.trim() && form.back.trim();

  return (
    <Modal open={target !== null} onClose={onClose} labelledBy={titleId} size="lg">
      <form className="modal__form" onSubmit={submit}>
        <ModalHeader onClose={onClose}>
          <h2 id={titleId} className="modal__title">
            <Cards size={22} weight="duotone" /> {target === "new" ? "Novo flashcard" : "Editar flashcard"}
          </h2>
        </ModalHeader>
        <ModalBody>
          <MarkdownField
            label="Frente"
            hint="Pergunta ou conceito"
            value={form.front}
            rows={3}
            autoFocus
            onChange={(front) => setForm((f) => ({ ...f, front }))}
          />
          <MarkdownField
            label="Verso"
            hint="Resposta ou explicação"
            value={form.back}
            rows={5}
            onChange={(back) => setForm((f) => ({ ...f, back }))}
          />
          <LessonSelect lessons={lessons} value={form.lessonId ?? null} onChange={(lessonId) => setForm((f) => ({ ...f, lessonId }))} />
          <ModalFeedback signal={error}>
            <ActionError error={error} />
          </ModalFeedback>
        </ModalBody>
        <ModalFooter>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancelar
          </button>
          {target === "new" && (
            <button type="button" className="btn" disabled={saving || !valid} onClick={() => void save(true)}>
              Salvar e criar outro
            </button>
          )}
          <button type="submit" className="btn btn--primary" disabled={saving || !valid}>
            {saving ? "Salvando…" : "Salvar"}
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
