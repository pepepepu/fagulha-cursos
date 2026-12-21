import { FileArrowUp, PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import { useState } from "react";
import { flashcardsAdminApi, type AdminFlashcard } from "../../api/flashcards";
import { useConfirm } from "../../dialog/ConfirmContext";
import { useAction } from "../../hooks/useAction";
import { useQuery } from "../../hooks/useQuery";
import { useReorder } from "../../hooks/useReorder";
import type { LessonRef } from "../../lib/bulkImport";
import { plural } from "../../lib/plural";
import { useToast } from "../../toast/ToastContext";
import { FormErrors } from "../FormErrors";
import { IconButton } from "../IconButton";
import { MarkdownRenderer } from "../MarkdownRenderer";
import { MoveButtons } from "../MoveButtons";
import { LoadingState } from "../StateViews";
import { BulkImportModal } from "./BulkImportModal";
import { FlashcardModal } from "./FlashcardModal";
import { ManagerSection } from "./ManagerSection";

export function FlashcardsManager({ courseId, lessons }: { courseId: string; lessons: LessonRef[] }) {
  const list = useQuery(`admin:flashcards:${courseId}`, () => flashcardsAdminApi.list(courseId));
  const [editing, setEditing] = useState<AdminFlashcard | "new" | null>(null);
  const [importing, setImporting] = useState(false);
  const toast = useToast();
  const confirm = useConfirm();
  const { ordered: cards, move } = useReorder(list.data?.flashcards ?? null, (ids) =>
    flashcardsAdminApi.reorder(courseId, ids),
  );

  const [remove, removing] = useAction(async (card: AdminFlashcard) => {
    const ok = await confirm({
      title: "Excluir este flashcard?",
      description: "O progresso dos alunos neste card também será apagado.",
      confirmLabel: "Excluir",
      tone: "danger",
    });
    if (!ok) return;
    await flashcardsAdminApi.remove(card.id);
    toast.success("Flashcard excluído");
  });

  return (
    <ManagerSection
      title="Flashcards deste curso"
      description="Frente e verso aceitam Markdown, código e fórmulas. As mudanças valem na hora."
    >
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
                <MoveButtons index={index} total={cards.length} onMove={(from, delta) => void move(from, delta)} />
                <IconButton label="Editar flashcard" size="sm" onClick={() => setEditing(card)}>
                  <PencilSimple size={16} />
                </IconButton>
                <IconButton label="Excluir flashcard" size="sm" onClick={() => void remove(card)} disabled={removing}>
                  <Trash size={16} />
                </IconButton>
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="form-actions form-actions--start">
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
          toast.success(`${plural(created, "flashcard importado", "flashcards importados")}`);
          setImporting(false);
        }}
      />
    </ManagerSection>
  );
}
