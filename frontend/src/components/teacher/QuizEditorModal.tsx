import { ListChecks, Plus } from "@phosphor-icons/react";
import { useId, useState, type FormEvent } from "react";
import { quizzesAdminApi, type QuizInput, type QuizQuestionInput } from "../../api/quizzes";
import { useConfirm } from "../../dialog/ConfirmContext";
import { useAction } from "../../hooks/useAction";
import { useQuery } from "../../hooks/useQuery";
import type { LessonRef } from "../../lib/bulkImport";
import { moveItem } from "../../lib/order";
import { useToast } from "../../toast/ToastContext";
import { ActionError, ProblemList } from "../ActionError";
import { FormErrors } from "../FormErrors";
import { Modal, ModalBody, ModalFeedback, ModalFooter, ModalHeader } from "../Modal";
import { Spinner } from "../Spinner";
import { LoadingState } from "../StateViews";
import { LessonSelect } from "./LessonSelect";
import { QuestionEditor } from "./QuestionEditor";
import { blankQuestion, blankQuiz, quizProblems, toQuizInput } from "./quizForm";
import { Toggle } from "./Toggle";

export function QuizEditorModal({
  courseId,
  lessons,
  target,
  onClose,
}: {
  courseId: string;
  lessons: LessonRef[];
  target: string | "new" | null;
  onClose: () => void;
}) {
  const titleId = useId();
  const toast = useToast();
  const confirm = useConfirm();
  const existingId = target && target !== "new" ? target : null;
  const loaded = useQuery(existingId ? `admin:quiz:${existingId}` : null, () => quizzesAdminApi.get(existingId ?? ""));
  const [form, setForm] = useState<QuizInput | null>(null);
  const [initial, setInitial] = useState<string>("");
  const [error, setError] = useState<unknown>(null);
  const [rejections, setRejections] = useState(0);
  const [lastTarget, setLastTarget] = useState<string | null>(null);

  if (target !== lastTarget) {
    setLastTarget(target);
    setError(null);
    setRejections(0);
    const blank = target === "new" ? blankQuiz() : null;
    setForm(blank);
    setInitial(blank ? JSON.stringify(blank) : "");
  }
  if (existingId && !form && loaded.data?.id === existingId && !loaded.loading) {
    const input = toQuizInput(loaded.data);
    setForm(input);
    setInitial(JSON.stringify(input));
  }

  const close = async () => {
    if (form && JSON.stringify(form) !== initial) {
      const ok = await confirm({
        title: "Descartar alterações?",
        description: "As mudanças neste questionário ainda não foram salvas.",
        confirmLabel: "Descartar",
        tone: "danger",
      });
      if (!ok) return;
    }
    onClose();
  };

  const set = <K extends keyof QuizInput>(key: K, value: QuizInput[K]) => setForm((f) => (f ? { ...f, [key]: value } : f));

  const setQuestion = (index: number, patch: Partial<QuizQuestionInput>) =>
    setForm((f) => (f ? { ...f, questions: f.questions.map((q, i) => (i === index ? { ...q, ...patch } : q)) } : f));

  const moveQuestion = (index: number, delta: number) =>
    setForm((f) => (f ? { ...f, questions: moveItem(f.questions, index, delta) } : f));

  const removeQuestion = (index: number) =>
    setForm((f) => (f ? { ...f, questions: f.questions.filter((_, i) => i !== index) } : f));

  const problems = form ? quizProblems(form) : [];

  const [save, saving] = useAction(async () => {
    if (!form) return;
    setError(null);
    if (existingId) await quizzesAdminApi.replace(existingId, form);
    else await quizzesAdminApi.create(courseId, form);
    toast.success(existingId ? "Questionário salvo" : "Questionário criado");
    onClose();
  }, setError);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (problems.length === 0) {
      void save();
      return;
    }
    setError(null);
    setRejections((n) => n + 1);
  };

  return (
    <Modal open={target !== null} onClose={() => void close()} labelledBy={titleId} size="lg">
      <form className="modal__form" onSubmit={submit} noValidate>
        <ModalHeader onClose={() => void close()}>
          <h2 id={titleId} className="modal__title">
            <ListChecks size={22} weight="duotone" /> {existingId ? "Editar questionário" : "Novo questionário"}
          </h2>
        </ModalHeader>

        <ModalBody className="quiz-editor">
          {!form && loaded.error !== null && <FormErrors error={loaded.error} onRetry={() => void loaded.reload()} />}
          {!form && loaded.error === null && <LoadingState label="Abrindo questionário…" />}

          {form && (
            <>
              <div className="field">
                <label className="field__label" htmlFor={`${titleId}-title`}>
                  Título
                </label>
                <input
                  id={`${titleId}-title`}
                  className="input"
                  value={form.title}
                  maxLength={200}
                  data-autofocus
                  onChange={(e) => set("title", e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field__label" htmlFor={`${titleId}-desc`}>
                  Descrição (opcional)
                </label>
                <textarea
                  id={`${titleId}-desc`}
                  className="input md-field__input"
                  rows={2}
                  maxLength={2000}
                  value={form.description ?? ""}
                  onChange={(e) => set("description", e.target.value || null)}
                />
              </div>
              <div className="quiz-editor__row">
                <LessonSelect lessons={lessons} value={form.lessonId} onChange={(v) => set("lessonId", v)} />
                <div className="field">
                  <label className="field__label" htmlFor={`${titleId}-pass`}>
                    Nota mínima (%)
                  </label>
                  <input
                    id={`${titleId}-pass`}
                    className="input"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100}
                    value={form.passPercent}
                    onChange={(e) => set("passPercent", Math.min(100, Math.max(0, Math.round(Number(e.target.value) || 0))))}
                  />
                </div>
              </div>
              <div className="quiz-editor__toggles">
                <Toggle
                  label="Obrigatório"
                  description="Conta para concluir o curso"
                  checked={form.isRequired}
                  onChange={(v) => set("isRequired", v)}
                />
                <Toggle
                  label="Embaralhar questões"
                  description="Ordem diferente a cada tentativa"
                  checked={form.shuffleQuestions}
                  onChange={(v) => set("shuffleQuestions", v)}
                />
                <Toggle
                  label="Publicado"
                  description="Visível para os alunos"
                  checked={form.isPublished}
                  onChange={(v) => set("isPublished", v)}
                />
              </div>

              <ol className="quiz-editor__questions">
                {form.questions.map((question, index) => (
                  <QuestionEditor
                    key={index}
                    index={index}
                    total={form.questions.length}
                    question={question}
                    onChange={(patch) => setQuestion(index, patch)}
                    onMove={moveQuestion}
                    onRemove={() => removeQuestion(index)}
                  />
                ))}
              </ol>
              <button
                type="button"
                className="btn quiz-editor__add"
                onClick={() => set("questions", [...form.questions, blankQuestion()])}
              >
                <Plus size={18} /> Adicionar questão
              </button>

              <ModalFeedback signal={error ?? rejections}>
                {rejections > 0 && <ProblemList problems={problems} />}
                <ActionError error={error} />
              </ModalFeedback>
            </>
          )}
        </ModalBody>
        <ModalFooter>
          <button type="button" className="btn btn--ghost" onClick={() => void close()}>
            Cancelar
          </button>
          <button type="submit" className="btn btn--primary" disabled={saving || !form}>
            {saving && <Spinner />} {saving ? "Salvando…" : "Salvar questionário"}
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
