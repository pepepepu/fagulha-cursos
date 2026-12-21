import { Eye, EyeSlash, FileArrowUp, PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import { useState } from "react";
import { quizzesAdminApi, type AdminQuizSummary } from "../../api/quizzes";
import { useConfirm } from "../../dialog/ConfirmContext";
import { useAction } from "../../hooks/useAction";
import { useQuery } from "../../hooks/useQuery";
import type { LessonRef } from "../../lib/bulkImport";
import { plural, pluralize } from "../../lib/plural";
import { useToast } from "../../toast/ToastContext";
import { FormErrors } from "../FormErrors";
import { IconButton } from "../IconButton";
import { LoadingState } from "../StateViews";
import { BulkImportModal } from "./BulkImportModal";
import { ManagerSection } from "./ManagerSection";
import { QuizEditorModal } from "./QuizEditorModal";
import { StatusPill } from "./StatusPill";

export function QuizzesManager({ courseId, lessons }: { courseId: string; lessons: LessonRef[] }) {
  const list = useQuery(`admin:quizzes:${courseId}`, () => quizzesAdminApi.list(courseId));
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [importing, setImporting] = useState(false);
  const toast = useToast();
  const confirm = useConfirm();
  const quizzes = list.data?.quizzes ?? null;

  const [togglePublish, publishing] = useAction(async (quiz: AdminQuizSummary) => {
    await quizzesAdminApi.patch(quiz.id, { isPublished: !quiz.isPublished });
    toast.success(quiz.isPublished ? "Questionário despublicado" : "Questionário publicado");
  });

  const [remove, removing] = useAction(async (quiz: AdminQuizSummary) => {
    const attempts = quiz.attemptCount;
    const ok = await confirm({
      title: `Excluir “${quiz.title}”?`,
      description:
        attempts > 0
          ? `${attempts === 1 ? "A tentativa registrada" : `As ${attempts} tentativas registradas`} pelos alunos também ${pluralize(attempts, "será apagada", "serão apagadas")}.`
          : "Esta ação não pode ser desfeita.",
      confirmLabel: "Excluir",
      tone: "danger",
    });
    if (!ok) return;
    await quizzesAdminApi.remove(quiz.id);
    toast.success("Questionário excluído");
  });
  const busy = publishing || removing;

  return (
    <ManagerSection
      title="Questionários deste curso"
      description="Questionários obrigatórios e publicados entram na conclusão do curso: além das aulas, o aluno precisa atingir a nota mínima em cada um."
    >
      {list.error !== null && !quizzes && <FormErrors error={list.error} onRetry={() => void list.reload()} />}
      {!quizzes && list.loading && <LoadingState label="Carregando questionários…" />}
      {quizzes && quizzes.length === 0 && <p className="muted">Nenhum questionário ainda. Crie um ou importe via JSON.</p>}

      {quizzes && quizzes.length > 0 && (
        <ol className="order-list">
          {quizzes.map((quiz, index) => (
            <li key={quiz.id} className="order-list__item">
              <span className="order-list__pos">{index + 1}</span>
              <span className="order-list__body">
                <button type="button" className="order-list__title quiz-admin__title" onClick={() => setEditing(quiz.id)}>
                  {quiz.title}
                </button>
                <span className="order-list__meta">
                  {plural(quiz.questionCount, "questão", "questões")} · nota mínima {quiz.passPercent}%
                  {quiz.lesson ? ` · aula: ${quiz.lesson.title}` : ""}
                </span>
              </span>
              <span className="quiz-admin__badges">
                {quiz.isRequired && <span className="pill">Obrigatório</span>}
                <StatusPill item={{ isPublished: quiz.isPublished, isArchived: false }} />
              </span>
              <span className="order-list__actions">
                <IconButton
                  label={quiz.isPublished ? "Despublicar" : "Publicar"}
                  size="sm"
                  disabled={busy}
                  onClick={() => void togglePublish(quiz)}
                >
                  {quiz.isPublished ? <EyeSlash size={16} /> : <Eye size={16} />}
                </IconButton>
                <IconButton label="Editar questionário" size="sm" onClick={() => setEditing(quiz.id)}>
                  <PencilSimple size={16} />
                </IconButton>
                <IconButton label="Excluir questionário" size="sm" onClick={() => void remove(quiz)} disabled={busy}>
                  <Trash size={16} />
                </IconButton>
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="form-actions form-actions--start">
        <button type="button" className="btn" onClick={() => setEditing("new")}>
          <Plus size={18} /> Novo questionário
        </button>
        <button type="button" className="btn" onClick={() => setImporting(true)}>
          <FileArrowUp size={18} /> Importar JSON
        </button>
      </div>

      <QuizEditorModal courseId={courseId} lessons={lessons} target={editing} onClose={() => setEditing(null)} />
      <BulkImportModal
        kind="quizzes"
        open={importing}
        lessons={lessons}
        onClose={() => setImporting(false)}
        onImport={async (result) => {
          if (result.kind !== "quizzes") return;
          const { created, questions } = await quizzesAdminApi.bulk(courseId, result.items);
          toast.success(`${plural(created, "questionário importado", "questionários importados")}`, {
            description: `${plural(questions, "questão", "questões")} no total.`,
          });
          setImporting(false);
        }}
      />
    </ManagerSection>
  );
}
