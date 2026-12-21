import { CaretDown, FileArrowUp } from "@phosphor-icons/react";
import { useId, useMemo, useRef, useState, type ChangeEvent } from "react";
import { useAction } from "../../hooks/useAction";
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
import { readTextFile } from "../../lib/markdownImport";
import { plural } from "../../lib/plural";
import { ActionError, ProblemList } from "../ActionError";
import { Modal, ModalBody, ModalFeedback, ModalFooter, ModalHeader } from "../Modal";

const MAX_PROBLEMS = 8;

type BulkResult = { kind: "flashcards"; items: ParsedFlashcard[] } | { kind: "quizzes"; items: ParsedQuiz[] };

function CheatSheet({ kind }: { kind: "flashcards" | "quizzes" }) {
  if (kind === "quizzes") {
    return (
      <details className="cheatsheet">
        <summary>
          Colinha do formato JSON
          <CaretDown size={14} weight="bold" className="cheatsheet__caret" aria-hidden="true" />
        </summary>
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
        <pre className="cheatsheet__code" tabIndex={0}>{QUIZ_JSON_EXAMPLE}</pre>
      </details>
    );
  }
  return (
    <details className="cheatsheet">
      <summary>
        Colinha dos formatos
        <CaretDown size={14} weight="bold" className="cheatsheet__caret" aria-hidden="true" />
      </summary>
      <div className="cheatsheet__grid">
        <div>
          <strong>Markdown (.md)</strong>
          <p className="muted">
            Cada card começa com <code>## Frente</code>. O que vem abaixo é o verso. Uma linha <code>aula: 2</code> vincula a aula
            (número ou título).
          </p>
          <pre className="cheatsheet__code" tabIndex={0}>{FLASHCARD_MD_EXAMPLE}</pre>
        </div>
        <div>
          <strong>JSON (.json)</strong>
          <p className="muted">
            Lista com <code>frente</code>, <code>verso</code> e <code>aula</code> opcional. Barra do LaTeX dobrada.
          </p>
          <pre className="cheatsheet__code" tabIndex={0}>{FLASHCARD_JSON_EXAMPLE}</pre>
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
    readTextFile(file).then(setText, setError);
  };

  const count = parsed?.items.length ?? 0;
  const questions = parsed?.kind === "quizzes" ? parsed.items.reduce((n, q) => n + q.questions.length, 0) : 0;
  const summary =
    kind === "flashcards"
      ? plural(count, "flashcard", "flashcards")
      : `${plural(count, "questionário", "questionários")} (${plural(questions, "questão", "questões")})`;

  const [submit, busy] = useAction(async () => {
    if (!parsed || count === 0 || parsed.errors.length > 0) return;
    setError(null);
    await onImport(
      parsed.kind === "quizzes" ? { kind: "quizzes", items: parsed.items } : { kind: "flashcards", items: parsed.items },
    );
    setText("");
  }, setError);

  return (
    <Modal open={open} onClose={close} labelledBy={titleId} size="lg">
      <ModalHeader onClose={close}>
        <h2 id={titleId} className="modal__title">
          <FileArrowUp size={22} weight="duotone" /> Importar {kind === "flashcards" ? "flashcards" : "questionários"} em lote
        </h2>
      </ModalHeader>
      <ModalBody>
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
            data-autofocus
            spellCheck={false}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>

        {parsed && (
          <div className="bulk-summary" role="status">
            {count > 0 && <p>Pronto para importar: {summary}.</p>}
            <ProblemList
              problems={
                parsed.errors.length > MAX_PROBLEMS
                  ? [...parsed.errors.slice(0, MAX_PROBLEMS), `E mais ${parsed.errors.length - MAX_PROBLEMS} problemas.`]
                  : parsed.errors
              }
            />
          </div>
        )}

        <ModalFeedback signal={error}>
          <ActionError error={error} />
        </ModalFeedback>
      </ModalBody>
      <ModalFooter>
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
      </ModalFooter>
    </Modal>
  );
}
