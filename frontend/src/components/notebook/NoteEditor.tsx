import {
  CodeBlock,
  CodeSimple,
  DownloadSimple,
  LinkSimple,
  ListBullets,
  ListChecks,
  ListNumbers,
  Minus,
  Quotes,
  Sigma,
  TextB,
  TextHOne,
  TextHThree,
  TextHTwo,
  TextItalic,
  TextStrikethrough,
  type Icon,
} from "@phosphor-icons/react";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Mathematics } from "@tiptap/extension-mathematics";
import { Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import "katex/dist/katex.min.css";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { notebooksApi, type Note } from "../../api/notebooks";
import { Modal } from "../Modal";

type SaveState = "idle" | "saving" | "saved" | "error";
type MathTarget = { mode: "inline" | "block"; latex: string; pos: number | null };

const SAVE_DELAY = 800;
const CARET_GAP = 16;

function keepCaretVisible(view: Editor["view"]) {
  const scroller = view.dom.parentElement;
  if (!scroller) return false;
  const caret = view.coordsAtPos(view.state.selection.head);
  const box = scroller.getBoundingClientRect();
  const { paddingTop, paddingBottom } = getComputedStyle(view.dom);
  const viewport = window.visualViewport;
  const keyboardTop = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
  const top = box.top + parseFloat(paddingTop);
  const bottom = Math.max(top, Math.min(box.bottom - parseFloat(paddingBottom), keyboardTop - CARET_GAP));
  if (caret.bottom > bottom) scroller.scrollTop += caret.bottom - bottom;
  else if (caret.top < top) scroller.scrollTop -= top - caret.top;
  return true;
}

const toMarkdown = (editor: Editor) => editor.getMarkdown().replace(/(\s*&nbsp;)+\s*$/, "");

export function downloadMarkdown(title: string, markdown: string) {
  const name = `${title.trim().replace(/[\\/:*?"<>|]+/g, "-") || "anotacao"}.md`;
  const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function ToolButton({
  icon: IconComponent,
  label,
  shortcut,
  active,
  onClick,
}: {
  icon: Icon;
  label: string;
  shortcut?: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="note-tool"
      aria-label={label}
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-pressed={active}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      <IconComponent size={18} weight={active ? "bold" : "regular"} />
    </button>
  );
}

function Toolbar({
  editor,
  onLink,
  onMath,
}: {
  editor: Editor;
  onLink: () => void;
  onMath: (mode: "inline" | "block") => void;
}) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h1: e.isActive("heading", { level: 1 }),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      task: e.isActive("taskList"),
      quote: e.isActive("blockquote"),
      codeBlock: e.isActive("codeBlock"),
      link: e.isActive("link"),
    }),
  });
  const chain = () => editor.chain().focus();

  return (
    <div className="note-toolbar" role="toolbar" aria-label="Formatação">
      <div className="note-toolbar__group" role="group" aria-label="Títulos">
        <ToolButton icon={TextHOne} label="Título 1" shortcut="Ctrl+Alt+1" active={state.h1} onClick={() => chain().toggleHeading({ level: 1 }).run()} />
        <ToolButton icon={TextHTwo} label="Título 2" shortcut="Ctrl+Alt+2" active={state.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()} />
        <ToolButton icon={TextHThree} label="Título 3" shortcut="Ctrl+Alt+3" active={state.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()} />
      </div>
      <div className="note-toolbar__group" role="group" aria-label="Estilo do texto">
        <ToolButton icon={TextB} label="Negrito" shortcut="Ctrl+B" active={state.bold} onClick={() => chain().toggleBold().run()} />
        <ToolButton icon={TextItalic} label="Itálico" shortcut="Ctrl+I" active={state.italic} onClick={() => chain().toggleItalic().run()} />
        <ToolButton icon={TextStrikethrough} label="Tachado" shortcut="Ctrl+Shift+S" active={state.strike} onClick={() => chain().toggleStrike().run()} />
      </div>
      <div className="note-toolbar__group" role="group" aria-label="Listas">
        <ToolButton icon={ListBullets} label="Lista com marcadores" shortcut="Ctrl+Shift+8" active={state.bullet} onClick={() => chain().toggleBulletList().run()} />
        <ToolButton icon={ListNumbers} label="Lista numerada" shortcut="Ctrl+Shift+7" active={state.ordered} onClick={() => chain().toggleOrderedList().run()} />
        <ToolButton icon={ListChecks} label="Checklist" shortcut="Ctrl+Shift+9" active={state.task} onClick={() => chain().toggleTaskList().run()} />
      </div>
      <div className="note-toolbar__group" role="group" aria-label="Blocos e links">
        <ToolButton icon={Quotes} label="Citação" shortcut="Ctrl+Shift+B" active={state.quote} onClick={() => chain().toggleBlockquote().run()} />
        <ToolButton icon={CodeSimple} label="Código inline" shortcut="Ctrl+E" active={state.code} onClick={() => chain().toggleCode().run()} />
        <ToolButton icon={CodeBlock} label="Bloco de código" shortcut="Ctrl+Alt+C" active={state.codeBlock} onClick={() => chain().toggleCodeBlock().run()} />
        <ToolButton icon={Minus} label="Divisor horizontal" onClick={() => chain().setHorizontalRule().run()} />
        <ToolButton icon={LinkSimple} label="Link" shortcut="Ctrl+K" active={state.link} onClick={onLink} />
      </div>
      <div className="note-toolbar__group" role="group" aria-label="Matemática">
        <ToolButton icon={Sigma} label="Fórmula na linha" shortcut="Ctrl+M" onClick={() => onMath("inline")} />
        <button
          type="button"
          className="note-tool note-tool--text"
          title="Fórmula em destaque (Ctrl+Shift+M)"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onMath("block")}
        >
          $$
        </button>
      </div>
    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  const label = state === "saving" ? "Salvando…" : state === "saved" ? "Salvo" : state === "error" ? "Não foi possível salvar" : "";
  return (
    <span className="note-save" data-state={state} role="status" aria-live="polite">
      {label}
    </span>
  );
}

export function NoteEditor({ note, onRenamed, actions }: { note: Note; onRenamed?: () => void; actions?: ReactNode }) {
  const [title, setTitle] = useState(note.title);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [math, setMath] = useState<MathTarget | null>(null);
  const pending = useRef<{ title?: string; contentMd?: string }>({});
  const timer = useRef<number | null>(null);
  const inflight = useRef<Promise<unknown> | null>(null);
  const openMathRef = useRef<(target: MathTarget) => void>(() => {});
  const linkTitleId = useId();
  const mathTitleId = useId();

  const flush = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    const body = pending.current;
    if (body.title === undefined && body.contentMd === undefined) return;
    pending.current = {};
    setSaveState("saving");
    const run = (inflight.current ?? Promise.resolve())
      .catch(() => {})
      .then(() => notebooksApi.updateNote(note.id, body))
      .then(() => {
        if (body.title !== undefined) onRenamed?.();
        setSaveState((s) => (s === "saving" && timer.current === null ? "saved" : s));
      })
      .catch(() => {
        pending.current = { ...body, ...pending.current };
        setSaveState("error");
      });
    inflight.current = run;
  };

  const schedule = (patch: { title?: string; contentMd?: string }) => {
    pending.current = { ...pending.current, ...patch };
    setSaveState("saving");
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, SAVE_DELAY);
  };

  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => {
    const onHide = () => flushRef.current();
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      flushRef.current();
    };
  }, []);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        underline: false,
        link: { openOnClick: false, autolink: true, protocols: ["http", "https", "mailto"] },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Mathematics.configure({
        katexOptions: { throwOnError: false, strict: "ignore" },
        inlineOptions: { onClick: (node, pos) => openMathRef.current({ mode: "inline", latex: node.attrs.latex ?? "", pos }) },
        blockOptions: { onClick: (node, pos) => openMathRef.current({ mode: "block", latex: node.attrs.latex ?? "", pos }) },
      }),
      Placeholder.configure({ placeholder: "Comece a escrever…" }),
      Markdown.configure({ markedOptions: { gfm: true } }),
    ],
    content: note.contentMd,
    contentType: "markdown",
    immediatelyRender: true,
    editorProps: {
      attributes: { class: "prose note-editor__content", "aria-label": "Conteúdo da anotação" },
      handleScrollToSelection: keepCaretVisible,
      handleKeyDown: (_view, event) => {
        const mod = event.ctrlKey || event.metaKey;
        if (mod && event.key.toLowerCase() === "k") {
          event.preventDefault();
          openLinkRef.current();
          return true;
        }
        if (mod && event.key.toLowerCase() === "m") {
          event.preventDefault();
          openMathRef.current({ mode: event.shiftKey ? "block" : "inline", latex: "", pos: null });
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: e }) => schedule({ contentMd: toMarkdown(e) }),
  });

  const openLink = () => {
    setLinkUrl((editor?.getAttributes("link").href as string | undefined) ?? "");
    setLinkOpen(true);
  };
  const openLinkRef = useRef(openLink);
  openLinkRef.current = openLink;
  openMathRef.current = (target) => setMath(target);

  const applyLink = (event: FormEvent) => {
    event.preventDefault();
    setLinkOpen(false);
    if (!editor) return;
    const url = linkUrl.trim();
    const chain = editor.chain().focus().extendMarkRange("link");
    if (!url) {
      chain.unsetLink().run();
      return;
    }
    const href = /^(https?:|mailto:)/i.test(url) ? url : `https://${url}`;
    if (editor.state.selection.empty && !editor.isActive("link")) {
      chain.insertContent({ type: "text", text: url, marks: [{ type: "link", attrs: { href } }] }).run();
    } else {
      chain.setLink({ href }).run();
    }
  };

  const applyMath = (event: FormEvent) => {
    event.preventDefault();
    if (!editor || !math) return;
    const latex = math.latex.trim();
    const target = math;
    setMath(null);
    const chain = editor.chain().focus();
    if (target.pos !== null) {
      if (!latex) {
        chain.deleteRange({ from: target.pos, to: target.pos + 1 }).run();
      } else if (target.mode === "inline") {
        chain.updateInlineMath({ latex, pos: target.pos }).run();
      } else {
        chain.updateBlockMath({ latex, pos: target.pos }).run();
      }
      return;
    }
    if (!latex) return;
    if (target.mode === "inline") chain.insertInlineMath({ latex }).run();
    else chain.insertBlockMath({ latex }).run();
  };

  return (
    <div className="note-editor">
      <div className="note-editor__head">
        <input
          className="note-editor__title"
          value={title}
          maxLength={120}
          aria-label="Título da anotação"
          placeholder="Sem título"
          onChange={(e) => {
            setTitle(e.target.value);
            if (e.target.value.trim()) schedule({ title: e.target.value.trim() });
          }}
          onBlur={() => {
            if (!title.trim()) setTitle(note.title);
          }}
        />
        <div className="note-editor__status">
          <SaveIndicator state={saveState} />
          <button
            type="button"
            className="btn btn--ghost note-editor__export"
            onClick={() => editor && downloadMarkdown(title, toMarkdown(editor))}
          >
            <DownloadSimple size={18} /> Exportar .md
          </button>
          {actions}
        </div>
      </div>

      {editor && <Toolbar editor={editor} onLink={openLink} onMath={(mode) => setMath({ mode, latex: "", pos: null })} />}

      <EditorContent editor={editor} className="note-editor__body" />

      <Modal open={linkOpen} onClose={() => setLinkOpen(false)} labelledBy={linkTitleId} size="sm">
        <form className="note-dialog" onSubmit={applyLink}>
          <h2 id={linkTitleId}>Link</h2>
          <label className="field">
            <span className="field__label">Endereço</span>
            <input
              className="input"
              value={linkUrl}
              data-autofocus
              inputMode="url"
              placeholder="https://"
              onChange={(e) => setLinkUrl(e.target.value)}
            />
          </label>
          <p className="muted note-dialog__hint">Deixe em branco para remover o link.</p>
          <div className="note-dialog__actions">
            <button type="button" className="btn btn--ghost" onClick={() => setLinkOpen(false)}>
              Cancelar
            </button>
            <button type="submit" className="btn btn--primary">
              Aplicar
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={math !== null} onClose={() => setMath(null)} labelledBy={mathTitleId} size="md">
        {math && (
          <form className="note-dialog" onSubmit={applyMath}>
            <h2 id={mathTitleId}>{math.mode === "inline" ? "Fórmula na linha" : "Fórmula em destaque"}</h2>
            <label className="field">
              <span className="field__label">LaTeX</span>
              <textarea
                className="input note-dialog__latex"
                value={math.latex}
                data-autofocus
                rows={math.mode === "block" ? 4 : 2}
                spellCheck={false}
                placeholder={math.mode === "inline" ? "a^2 + b^2 = c^2" : "\\int_0^1 x^2\\,dx"}
                onChange={(e) => setMath({ ...math, latex: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey || math.mode === "inline")) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
              />
            </label>
            <div className="note-dialog__preview prose" aria-live="polite">
              <MathPreview latex={math.latex} block={math.mode === "block"} />
            </div>
            <div className="note-dialog__actions">
              <button type="button" className="btn btn--ghost" onClick={() => setMath(null)}>
                Cancelar
              </button>
              <button type="submit" className="btn btn--primary">
                {math.pos !== null ? (math.latex.trim() ? "Atualizar" : "Remover") : "Inserir"}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

function MathPreview({ latex, block }: { latex: string; block: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let cancelled = false;
    void import("katex").then(({ default: katex }) => {
      if (cancelled || !ref.current) return;
      katex.render(latex || "\\;", ref.current, { throwOnError: false, displayMode: block, strict: "ignore" });
    });
    return () => {
      cancelled = true;
    };
  }, [latex, block]);
  return <span ref={ref} />;
}
