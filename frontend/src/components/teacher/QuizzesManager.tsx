import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeSlash,
  FileArrowUp,
  ListChecks,
  PencilSimple,
  Plus,
  Trash,
  X,
} from "@phosphor-icons/react";
import { useId, useState, type FormEvent } from "react";
import {
  quizzesAdminApi,
  type AdminQuiz,
  type AdminQuizSummary,
  type QuizInput,
  type QuizQuestionInput,
  type QuizQuestionType,
} from "../../api/quizzes";
import { useConfirm } from "../../dialog/ConfirmContext";
import { useQuery } from "../../hooks/useQuery";
import type { LessonRef } from "../../lib/bulkImport";
import { useToast } from "../../toast/ToastContext";
import { FormErrors } from "../FormErrors";
import { IconButton } from "../IconButton";
import { Modal } from "../Modal";
import { SegmentedTabs } from "../SegmentedTabs";
import { Spinner } from "../Spinner";
import { LoadingState } from "../StateViews";
import { Toggle } from "./ActionFooter";
import { BulkImportModal } from "./BulkImportModal";
import { LessonSelect } from "./FlashcardsManager";
import { MarkdownField } from "./MarkdownField";
import { StatusPill } from "./StatusPill";

const TRUE_FALSE_OPTIONS = [
  { text: "Verdadeiro", isCorrect: true },
  { text: "Falso", isCorrect: false },
];

const blankQuestion = (): QuizQuestionInput => ({
  type: "MULTIPLE_CHOICE",
  promptMd: "",
  explanationMd: null,
  options: [
    { text: "", isCorrect: true },
    { text: "", isCorrect: false },
  ],
});

const blankQuiz = (): QuizInput => ({
  title: "",
  description: null,
  isRequired: true,
  passPercent: 70,
  shuffleQuestions: false,
  isPublished: false,
  lessonId: null,
  questions: [blankQuestion()],
});

const toInput = (quiz: AdminQuiz): QuizInput => ({
  title: quiz.title,
  description: quiz.description,
  isRequired: quiz.isRequired,
  passPercent: quiz.passPercent,
  shuffleQuestions: quiz.shuffleQuestions,
  isPublished: quiz.isPublished,
  lessonId: quiz.lessonId,
  questions: quiz.questions.map((q) => ({
    type: q.type,
    promptMd: q.promptMd,
    explanationMd: q.explanationMd,
    options: q.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect })),
  })),
});

function problemsOf(input: QuizInput) {
  const problems: string[] = [];
  if (!input.title.trim()) problems.push("Dê um título ao questionário.");
  if (input.isPublished && input.questions.length === 0) problems.push("Adicione pelo menos uma questão para publicar.");
  input.questions.forEach((q, i) => {
    const n = i + 1;
    if (!q.promptMd.trim()) problems.push(`Questão ${n}: escreva o enunciado.`);
    if (q.options.some((o) => !o.text.trim())) problems.push(`Questão ${n}: há alternativa vazia.`);
    if (q.options.filter((o) => o.isCorrect).length !== 1) problems.push(`Questão ${n}: marque a alternativa correta.`);
  });
  return problems;
}

export function QuizzesManager({ courseId, lessons }: { courseId: string; lessons: LessonRef[] }) {
  const list = useQuery(`admin:quizzes:${courseId}`, () => quizzesAdminApi.list(courseId));
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [importing, setImporting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const toast = useToast();
  const confirm = useConfirm();
  const quizzes = list.data?.quizzes ?? null;

  const togglePublish = async (quiz: AdminQuizSummary) => {
    setBusyId(quiz.id);
    try {
      await quizzesAdminApi.patch(quiz.id, { isPublished: !quiz.isPublished });
      toast.success(quiz.isPublished ? "Questionário despublicado" : "Questionário publicado");
    } catch (err) {
      toast.error(err);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (quiz: AdminQuizSummary) => {
    const ok = await confirm({
      title: `Excluir “${quiz.title}”?`,
      description:
        quiz.attemptCount > 0
          ? `As ${quiz.attemptCount} tentativas registradas pelos alunos também serão apagadas.`
          : "Esta ação não pode ser desfeita.",
      confirmLabel: "Excluir",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await quizzesAdminApi.remove(quiz.id);
      toast.success("Questionário excluído");
    } catch (err) {
      toast.error(err);
    }
  };

  return (
    <section className="card stack">
      <header className="section-head">
        <div>
          <h2>Questionários deste curso</h2>
          <p className="muted">
            Questionários obrigatórios e publicados entram na conclusão do curso: além das aulas, o aluno precisa atingir a
            nota mínima em cada um.
          </p>
        </div>
      </header>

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
                  {quiz.questionCount} {quiz.questionCount === 1 ? "questão" : "questões"} · nota mínima {quiz.passPercent}%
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
                  disabled={busyId === quiz.id}
                  onClick={() => void togglePublish(quiz)}
                >
                  {quiz.isPublished ? <EyeSlash size={16} /> : <Eye size={16} />}
                </IconButton>
                <IconButton label="Editar questionário" size="sm" onClick={() => setEditing(quiz.id)}>
                  <PencilSimple size={16} />
                </IconButton>
                <IconButton label="Excluir questionário" size="sm" onClick={() => void remove(quiz)}>
                  <Trash size={16} />
                </IconButton>
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="form-actions" style={{ justifyContent: "flex-start" }}>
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
          toast.success(`${created} ${created === 1 ? "questionário importado" : "questionários importados"}`, {
            description: `${questions} ${questions === 1 ? "questão" : "questões"} no total.`,
          });
          setImporting(false);
        }}
      />
    </section>
  );
}

function QuizEditorModal({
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
  const [saving, setSaving] = useState(false);
  const [showProblems, setShowProblems] = useState(false);
  const [lastTarget, setLastTarget] = useState<string | null>(null);

  if (target !== lastTarget) {
    setLastTarget(target);
    setError(null);
    setShowProblems(false);
    const blank = target === "new" ? blankQuiz() : null;
    setForm(blank);
    setInitial(blank ? JSON.stringify(blank) : "");
  }
  if (existingId && !form && loaded.data?.id === existingId && !loaded.loading) {
    const input = toInput(loaded.data);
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
    setForm((f) => {
      if (!f) return f;
      const questions = [...f.questions];
      const [item] = questions.splice(index, 1);
      if (item) questions.splice(index + delta, 0, item);
      return { ...f, questions };
    });

  const removeQuestion = (index: number) =>
    setForm((f) => (f ? { ...f, questions: f.questions.filter((_, i) => i !== index) } : f));

  const problems = form ? problemsOf(form) : [];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    if (problems.length > 0) {
      setShowProblems(true);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (existingId) await quizzesAdminApi.replace(existingId, form);
      else await quizzesAdminApi.create(courseId, form);
      toast.success(existingId ? "Questionário salvo" : "Questionário criado");
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={target !== null} onClose={() => void close()} labelledBy={titleId} size="lg">
      <form className="editor-modal quiz-editor" onSubmit={(e) => void submit(e)} noValidate>
        <div className="quiz-editor__head">
          <h2 id={titleId} className="editor-modal__title">
            <ListChecks size={22} weight="duotone" /> {existingId ? "Editar questionário" : "Novo questionário"}
          </h2>
          <IconButton label="Fechar" onClick={() => void close()}>
            <X size={18} />
          </IconButton>
        </div>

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
                  onMove={(delta) => moveQuestion(index, delta)}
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

            {showProblems && problems.length > 0 && (
              <ul className="bulk-summary__errors" role="alert">
                {problems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}
            {error !== null && <FormErrors error={error} />}

            <div className="editor-modal__actions quiz-editor__actions">
              <button type="button" className="btn btn--ghost" onClick={() => void close()}>
                Cancelar
              </button>
              <button type="submit" className="btn btn--primary" disabled={saving}>
                {saving ? <Spinner /> : null} {saving ? "Salvando…" : "Salvar questionário"}
              </button>
            </div>
          </>
        )}
      </form>
    </Modal>
  );
}

function QuestionEditor({
  index,
  total,
  question,
  onChange,
  onMove,
  onRemove,
}: {
  index: number;
  total: number;
  question: QuizQuestionInput;
  onChange: (patch: Partial<QuizQuestionInput>) => void;
  onMove: (delta: number) => void;
  onRemove: () => void;
}) {
  const groupId = useId();

  const setType = (type: QuizQuestionType) => {
    if (type === question.type) return;
    onChange(
      type === "TRUE_FALSE"
        ? { type, options: TRUE_FALSE_OPTIONS.map((o) => ({ ...o })) }
        : { type, options: [{ text: "", isCorrect: true }, { text: "", isCorrect: false }] },
    );
  };

  const setCorrect = (i: number) => onChange({ options: question.options.map((o, j) => ({ ...o, isCorrect: j === i })) });
  const setText = (i: number, text: string) =>
    onChange({ options: question.options.map((o, j) => (j === i ? { ...o, text } : o)) });
  const removeOption = (i: number) => {
    const options = question.options.filter((_, j) => j !== i);
    if (!options.some((o) => o.isCorrect) && options[0]) options[0] = { ...options[0], isCorrect: true };
    onChange({ options });
  };

  return (
    <li className="quiz-question">
      <div className="quiz-question__head">
        <strong>Questão {index + 1}</strong>
        <span className="order-list__actions">
          <IconButton label="Mover questão para cima" size="sm" disabled={index === 0} onClick={() => onMove(-1)}>
            <ArrowUp size={16} />
          </IconButton>
          <IconButton label="Mover questão para baixo" size="sm" disabled={index === total - 1} onClick={() => onMove(1)}>
            <ArrowDown size={16} />
          </IconButton>
          <IconButton label="Remover questão" size="sm" onClick={onRemove}>
            <Trash size={16} />
          </IconButton>
        </span>
      </div>
      <SegmentedTabs<QuizQuestionType>
        label={`Tipo da questão ${index + 1}`}
        value={question.type}
        onChange={setType}
        options={[
          { value: "MULTIPLE_CHOICE", label: "Múltipla escolha" },
          { value: "TRUE_FALSE", label: "Verdadeiro ou falso" },
        ]}
      />
      <MarkdownField label="Enunciado" value={question.promptMd} rows={3} onChange={(promptMd) => onChange({ promptMd })} />

      <fieldset className="quiz-options">
        <legend className="field__label">Alternativas · marque a correta</legend>
        {question.options.map((option, i) => (
          <div key={i} className="quiz-option" data-correct={option.isCorrect}>
            <input
              type="radio"
              name={groupId}
              className="quiz-option__radio"
              checked={option.isCorrect}
              aria-label={`Alternativa ${i + 1} é a correta`}
              onChange={() => setCorrect(i)}
            />
            {question.type === "TRUE_FALSE" ? (
              <span className="quiz-option__fixed">{option.text}</span>
            ) : (
              <input
                className="input quiz-option__text"
                value={option.text}
                placeholder={`Alternativa ${i + 1} (aceita $LaTeX$ e \`código\`)`}
                aria-label={`Texto da alternativa ${i + 1}`}
                onChange={(e) => setText(i, e.target.value)}
              />
            )}
            {question.type === "MULTIPLE_CHOICE" && question.options.length > 2 && (
              <IconButton label={`Remover alternativa ${i + 1}`} size="sm" onClick={() => removeOption(i)}>
                <X size={16} />
              </IconButton>
            )}
          </div>
        ))}
        {question.type === "MULTIPLE_CHOICE" && question.options.length < 10 && (
          <button
            type="button"
            className="btn btn--ghost btn--sm quiz-options__add"
            onClick={() => onChange({ options: [...question.options, { text: "", isCorrect: false }] })}
          >
            <Plus size={16} /> Alternativa
          </button>
        )}
      </fieldset>

      <MarkdownField
        label="Explicação"
        hint="opcional, aparece no resultado"
        value={question.explanationMd ?? ""}
        rows={2}
        onChange={(v) => onChange({ explanationMd: v || null })}
      />
    </li>
  );
}
