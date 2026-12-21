import { FileArrowUp } from "@phosphor-icons/react";
import { useId, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  FLASHCARD_JSON_EXAMPLE,
  FLASHCARD_MD_EXAMPLE,
  QUIZ_JSON_EXAMPLE,
  looksLikeJson,
  parseFlashcardsJson,
  parseFlashcardsMarkdown,
  parseQuizzesJson,
  type LessonRef,
  type ParsedFlashcard,
  type ParsedQuiz,
} from "../../lib/bulkImport";
import { MAX_MD_BYTES } from "../../lib/markdownImport";
import { FormErrors } from "../FormErrors";
import { Modal } from "../Modal";

export type BulkResult = { kind: "flashcards"; items: ParsedFlashcard[] } | { kind: "quizzes"; items: ParsedQuiz[] };

function CheatSheet({ kind }: { kind: "flashcards" | "quizzes" }) {
  if (kind === "quizzes") {
    return (
      <details className="cheatsheet" open>
        <summary>Colinha do formato JSON</summary>
        <ul className="cheatsheet__notes">
          <li>
            <code>tipo</code>: <code>"multipla"</code> (use <code>alternativas</code> e o índice da <code>correta</code>, começando em 0)
            ou <code>"vf"</code> (use <code>resposta</code>: <code>true</code>/<code>false</code>).
          </li>
          <li>
            Opcionais: <code>descricao</code>, <code>obrigatorio</code> (padrão true), <code>notaMinima</code> (padrão 70),{" "}
            <code>embaralhar</code>, <code>publicado</code> (padrão false), <code>aula</code> (número ou título) e{" "}
            <code>explicacao</code> em cada questão.
          </li>
          <li>
            Em JSON, a barra do LaTeX vai dobrada: <code>\\frac</code>.
          </li>
        </ul>
        <pre className="cheatsheet__code">{QUIZ_JSON_EXAMPLE}</pre>
      </details>
    );
  }
  return (
    <details className="cheatsheet" open>
      <summary>Colinha dos formatos</summary>
      <div className="cheatsheet__grid">
        <div>
          <strong>Markdown (.md)</strong>
          <p className="muted">
            Cada card começa com <code>## Frente</code>. O que vem abaixo é o verso. Uma linha <code>aula: 2</code> vincula a aula
            (número ou título).
          </p>
          <pre className="cheatsheet__code">{FLASHCARD_MD_EXAMPLE}</pre>
        </div>
        <div>
          <strong>JSON (.json)</strong>
          <p className="muted">
            Lista com <code>frente</code>, <code>verso</code> e <code>aula</code> opcional. Barra do LaTeX dobrada.
          </p>
          <pre className="cheatsheet__code">{FLASHCARD_JSON_EXAMPLE}</pre>
        </div>
      </div>
    </details>
  );
}

export function BulkImportModal({
  kind,
  open,
  lessons,
  onClose,
  onImport,
}: {
  kind: "flashcards" | "quizzes";
  open: boolean;
  lessons: LessonRef[];
  onClose: () => void;
  onImport: (result: BulkResult) => Promise<void>;
}) {
  const titleId = useId();
  const [text, setText] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => {
    if (!text.trim()) return null;
    if (kind === "quizzes") return { kind, ...parseQuizzesJson(text, lessons) } as const;
    const result = looksLikeJson(text) ? parseFlashcardsJson(text, lessons) : parseFlashcardsMarkdown(text, lessons);
    return { kind, ...result } as const;
  }, [text, kind, lessons]);

  const close = () => {
    setText("");
    setError(null);
    onClose();
  };

  const readFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_MD_BYTES) {
      setError(new Error("Arquivo muito grande (máximo 1 MB)"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setText(String(reader.result ?? "").replace(/^\uFEFF/, ""));
    reader.onerror = () => setError(new Error("Não foi possível ler o arquivo"));
    reader.readAsText(file, "utf-8");
  };

  const count = parsed?.items.length ?? 0;
  const questions = parsed?.kind === "quizzes" ? parsed.items.reduce((n, q) => n + q.questions.length, 0) : 0;
  const noun =
    kind === "flashcards"
      ? count === 1
        ? "flashcard"
        : "flashcards"
      : `${count === 1 ? "questionário" : "questionários"} (${questions} ${questions === 1 ? "questão" : "questões"})`;

  const submit = async () => {
    if (!parsed || count === 0 || parsed.errors.length > 0) return;
    setBusy(true);
    setError(null);
    try {
      await onImport(parsed.kind === "quizzes" ? { kind: "quizzes", items: parsed.items } : { kind: "flashcards", items: parsed.items });
      setText("");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={close} labelledBy={titleId} size="lg">
      <div className="editor-modal">
        <h2 id={titleId} className="editor-modal__title">
          <FileArrowUp size={22} weight="duotone" /> Importar {kind === "flashcards" ? "flashcards" : "questionários"} em lote
        </h2>
        <CheatSheet kind={kind} />
        <div className="field">
          <div className="md-field__head">
            <label className="field__label" htmlFor={`${titleId}-text`}>
              Cole o conteúdo {kind === "flashcards" ? "(.md ou .json)" : "(.json)"}
            </label>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => fileRef.current?.click()}>
              <FileArrowUp size={16} /> Abrir arquivo
            </button>
            <input
              ref={fileRef}
              type="file"
              hidden
              accept={kind === "flashcards" ? ".md,.markdown,.json,.txt,text/markdown,application/json" : ".json,application/json"}
              onChange={readFile}
            />
          </div>
          <textarea
            id={`${titleId}-text`}
            className="input bulk-input"
            rows={10}
            spellCheck={false}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>

        {parsed && (
          <div className="bulk-summary" role="status">
            {count > 0 && <p>Pronto para importar: {count} {noun}.</p>}
            {parsed.errors.length > 0 && (
              <ul className="bulk-summary__errors">
                {parsed.errors.slice(0, 8).map((e) => (
                  <li key={e}>{e}</li>
                ))}
                {parsed.errors.length > 8 && <li>E mais {parsed.errors.length - 8} problemas.</li>}
              </ul>
            )}
          </div>
        )}

        {error !== null && <FormErrors error={error} />}

        <div className="editor-modal__actions">
          <button type="button" className="btn btn--ghost" onClick={close}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={busy || !parsed || count === 0 || parsed.errors.length > 0}
            onClick={() => void submit()}
          >
            {busy ? "Importando…" : count > 0 ? `Importar ${count}` : "Importar"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
