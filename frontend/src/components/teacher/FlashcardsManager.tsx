import { ArrowDown, ArrowUp, Cards, FileArrowUp, PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import { useId, useState, type FormEvent } from "react";
import { flashcardsAdminApi, type AdminFlashcard, type FlashcardInput } from "../../api/flashcards";
import { useConfirm } from "../../dialog/ConfirmContext";
import { useQuery } from "../../hooks/useQuery";
import type { LessonRef } from "../../lib/bulkImport";
import { useToast } from "../../toast/ToastContext";
import { FormErrors } from "../FormErrors";
import { IconButton } from "../IconButton";
import { MarkdownRenderer } from "../MarkdownRenderer";
import { Modal } from "../Modal";
import { Dropdown } from "../popover/Dropdown";
import { LoadingState } from "../StateViews";
import { BulkImportModal } from "./BulkImportModal";
import { MarkdownField } from "./MarkdownField";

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

export function FlashcardsManager({ courseId, lessons }: { courseId: string; lessons: LessonRef[] }) {
  const list = useQuery(`admin:flashcards:${courseId}`, () => flashcardsAdminApi.list(courseId));
  const [editing, setEditing] = useState<AdminFlashcard | "new" | null>(null);
  const [importing, setImporting] = useState(false);
  const [order, setOrder] = useState<AdminFlashcard[] | null>(null);
  const [lastData, setLastData] = useState(list.data);
  const toast = useToast();
  const confirm = useConfirm();

  if (list.data !== lastData) {
    setLastData(list.data);
    setOrder(null);
  }
  const cards = order ?? list.data?.flashcards ?? null;

  const move = async (index: number, delta: number) => {
    if (!cards) return;
    const next = [...cards];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(index + delta, 0, item);
    setOrder(next);
    try {
      await flashcardsAdminApi.reorder(courseId, next.map((c) => c.id));
    } catch (err) {
      setOrder(null);
      toast.error(err);
    }
  };

  const remove = async (card: AdminFlashcard) => {
    const ok = await confirm({
      title: "Excluir este flashcard?",
      description: "O progresso dos alunos neste card também será apagado.",
      confirmLabel: "Excluir",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await flashcardsAdminApi.remove(card.id);
      toast.success("Flashcard excluído");
    } catch (err) {
      toast.error(err);
    }
  };

  return (
    <section className="card stack">
      <header className="section-head">
        <div>
          <h2>Flashcards deste curso</h2>
          <p className="muted">Frente e verso aceitam Markdown, código e fórmulas. As mudanças valem na hora.</p>
        </div>
      </header>

      {list.error !== null && !cards && <FormErrors error={list.error} onRetry={() => void list.reload()} />}
      {!cards && list.loading && <LoadingState label="Carregando flashcards…" />}

      {cards && cards.length === 0 && <p className="muted">Nenhum flashcard ainda. Crie um ou importe vários de uma vez.</p>}

      {cards && cards.length > 0 && (
        <ol className="order-list fc-admin-list">
          {cards.map((card, index) => (
            <li key={card.id} className="order-list__item fc-admin-list__item">
              <span className="order-list__pos">{index + 1}</span>
              <span className="order-list__body fc-admin-list__body">
                <MarkdownRenderer markdown={card.front} className="prose--compact" />
                <span className="order-list__meta">
                  {card.lesson ? `Aula: ${card.lesson.title}` : "Sem aula vinculada"}
                </span>
              </span>
              <span className="order-list__actions">
                <IconButton label="Mover para cima" size="sm" disabled={index === 0} onClick={() => void move(index, -1)}>
                  <ArrowUp size={16} />
                </IconButton>
                <IconButton
                  label="Mover para baixo"
                  size="sm"
                  disabled={index === cards.length - 1}
                  onClick={() => void move(index, 1)}
                >
                  <ArrowDown size={16} />
                </IconButton>
                <IconButton label="Editar flashcard" size="sm" onClick={() => setEditing(card)}>
                  <PencilSimple size={16} />
                </IconButton>
                <IconButton label="Excluir flashcard" size="sm" onClick={() => void remove(card)}>
                  <Trash size={16} />
                </IconButton>
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="form-actions" style={{ justifyContent: "flex-start" }}>
        <button type="button" className="btn" onClick={() => setEditing("new")}>
          <Plus size={18} /> Novo flashcard
        </button>
        <button type="button" className="btn" onClick={() => setImporting(true)}>
          <FileArrowUp size={18} /> Importar em lote
        </button>
      </div>

      <FlashcardModal
        courseId={courseId}
        lessons={lessons}
        target={editing}
        onClose={() => setEditing(null)}
      />
      <BulkImportModal
        kind="flashcards"
        open={importing}
        lessons={lessons}
        onClose={() => setImporting(false)}
        onImport={async (result) => {
          if (result.kind !== "flashcards") return;
          const { created } = await flashcardsAdminApi.bulk(courseId, result.items);
          toast.success(`${created} ${created === 1 ? "flashcard importado" : "flashcards importados"}`);
          setImporting(false);
        }}
      />
    </section>
  );
}

function FlashcardModal({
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
  const [form, setForm] = useState<FlashcardInput>({ front: "", back: "", lessonId: null });
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const key = target === null ? null : target === "new" ? "new" : target.id;
  const [lastKey, setLastKey] = useState(key);

  if (key !== lastKey) {
    setLastKey(key);
    if (target) {
      setForm(
        target === "new"
          ? { front: "", back: "", lessonId: null }
          : { front: target.front, back: target.back, lessonId: target.lessonId },
      );
      setError(null);
    }
  }

  const submit = async (event: FormEvent, again = false) => {
    event.preventDefault();
    if (!target) return;
    setSaving(true);
    setError(null);
    try {
      if (target === "new") await flashcardsAdminApi.create(courseId, form);
      else await flashcardsAdminApi.update(target.id, form);
      toast.success(target === "new" ? "Flashcard criado" : "Flashcard atualizado");
      if (again) setForm((f) => ({ front: "", back: "", lessonId: f.lessonId }));
      else onClose();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const valid = form.front.trim() && form.back.trim();

  return (
    <Modal open={target !== null} onClose={onClose} labelledBy={titleId} size="lg">
      <form className="editor-modal" onSubmit={(e) => void submit(e)}>
        <h2 id={titleId} className="editor-modal__title">
          <Cards size={22} weight="duotone" /> {target === "new" ? "Novo flashcard" : "Editar flashcard"}
        </h2>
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
        {error !== null && <FormErrors error={error} />}
        <div className="editor-modal__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancelar
          </button>
          {target === "new" && (
            <button type="button" className="btn" disabled={saving || !valid} onClick={(e) => void submit(e, true)}>
              Salvar e criar outro
            </button>
          )}
          <button type="submit" className="btn btn--primary" disabled={saving || !valid}>
            {saving ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
