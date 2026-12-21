import { ArrowClockwise, DownloadSimple, Warning } from "@phosphor-icons/react";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Mathematics } from "@tiptap/extension-mathematics";
import { Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import "katex/dist/katex.min.css";
import { useRef, useState, type ReactNode } from "react";
import { useConfirm } from "../../dialog/ConfirmContext";
import { useAction } from "../../hooks/useAction";
import type { SaveState } from "../../lib/autosave";
import { downloadMarkdown, safeFileName } from "../../lib/markdownExport";
import { LinkDialog } from "./LinkDialog";
import { MathDialog, type MathTarget } from "./MathDialog";
import { useNoteAutosave, type OpenedNote } from "./noteAutosave";
import { NoteToolbar } from "./NoteToolbar";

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

const SAVE_LABEL: Record<SaveState, string> = {
  idle: "",
  saving: "Salvando…",
  saved: "Salvo",
  error: "Erro ao salvar",
};

function SaveIndicator({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  return (
    <>
      <span className="note-save" data-state={state} role="status" aria-live="polite">
        {SAVE_LABEL[state]}
      </span>
      {state === "error" && (
        <button type="button" className="btn btn--ghost" onClick={onRetry}>
          <ArrowClockwise size={18} /> Tentar de novo
        </button>
      )}
    </>
  );
}

export function NoteEditor({
  opened,
  onReplace,
  actions,
}: {
  opened: OpenedNote;
  onReplace: (opened: OpenedNote) => void;
  actions?: ReactNode;
}) {
  const { note } = opened;
  const recovered = opened.recovered?.patch;
  const confirm = useConfirm();
  const initialTitle = recovered?.title ?? note.title;
  const [title, setTitle] = useState(initialTitle);
  const lastTitle = useRef(initialTitle);
  const [linkUrl, setLinkUrl] = useState<string | null>(null);
  const [math, setMath] = useState<MathTarget | null>(null);
  const { state: saveState, hasConflict, schedule, retry, keepMine, loadLatest } = useNoteAutosave(opened, onReplace);
  const openLinkRef = useRef(() => {});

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
        inlineOptions: { onClick: (node, pos) => setMath({ mode: "inline", latex: node.attrs.latex ?? "", pos }) },
        blockOptions: { onClick: (node, pos) => setMath({ mode: "block", latex: node.attrs.latex ?? "", pos }) },
      }),
      Placeholder.configure({ placeholder: "Comece a escrever…" }),
      Markdown.configure({ markedOptions: { gfm: true } }),
    ],
    content: recovered?.contentMd ?? note.contentMd,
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
          setMath({ mode: event.shiftKey ? "block" : "inline", latex: "", pos: null });
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: e }) => schedule({ contentMd: toMarkdown(e) }),
  });

  const openLink = () => setLinkUrl((editor?.getAttributes("link").href as string | undefined) ?? "");
  openLinkRef.current = openLink;

  const changeTitle = (value: string) => {
    setTitle(value);
    const next = value.trim();
    if (!next) return;
    lastTitle.current = next;
    schedule({ title: next });
  };

  const applyLink = (url: string) => {
    setLinkUrl(null);
    if (!editor) return;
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

  const applyMath = ({ mode, latex, pos }: MathTarget) => {
    setMath(null);
    if (!editor) return;
    const chain = editor.chain().focus();
    if (pos !== null) {
      if (!latex) chain.deleteRange({ from: pos, to: pos + 1 }).run();
      else if (mode === "inline") chain.updateInlineMath({ latex, pos }).run();
      else chain.updateBlockMath({ latex, pos }).run();
      return;
    }
    if (!latex) return;
    if (mode === "inline") chain.insertInlineMath({ latex }).run();
    else chain.insertBlockMath({ latex }).run();
  };

  const [resolveConflict, resolving] = useAction(async (choice: "mine" | "latest") => {
    if (choice === "mine") {
      if (editor) await keepMine({ title: lastTitle.current, contentMd: toMarkdown(editor) });
      return;
    }
    const accepted = await confirm({
      title: "Abrir a outra versão?",
      description: "O texto que está nesta tela será descartado.",
      confirmLabel: "Abrir a outra",
      cancelLabel: "Continuar aqui",
      tone: "danger",
    });
    if (accepted) await loadLatest();
  });

  return (
    <div className="note-editor">
      <div className="note-editor__head">
        <input
          className="note-editor__title"
          value={title}
          maxLength={120}
          aria-label="Título da anotação"
          placeholder="Sem título"
          onChange={(e) => changeTitle(e.target.value)}
          onBlur={() => setTitle((value) => value.trim() || lastTitle.current)}
        />
        <div className="note-editor__status">
          {!hasConflict && <SaveIndicator state={saveState} onRetry={retry} />}
          <button
            type="button"
            className="btn btn--ghost note-editor__export"
            onClick={() => editor && downloadMarkdown(safeFileName(title, "anotacao"), toMarkdown(editor))}
          >
            <DownloadSimple size={18} /> Exportar .md
          </button>
          {actions}
        </div>
      </div>

      {hasConflict && (
        <div className="notice note-conflict" role="alert">
          <Warning size={20} weight="duotone" />
          <p>Esta anotação foi alterada em outra aba ou aparelho. Escolha qual versão manter.</p>
          <div className="note-conflict__actions">
            <button type="button" className="btn" onClick={() => void resolveConflict("latest")} disabled={resolving}>
              Abrir a outra
            </button>
            <button type="button" className="btn btn--primary" onClick={() => void resolveConflict("mine")} disabled={resolving}>
              Manter esta
            </button>
          </div>
        </div>
      )}

      {editor && <NoteToolbar editor={editor} onLink={openLink} onMath={(mode) => setMath({ mode, latex: "", pos: null })} />}

      <EditorContent editor={editor} className="note-editor__body" />

      <LinkDialog open={linkUrl !== null} initialUrl={linkUrl ?? ""} onClose={() => setLinkUrl(null)} onApply={applyLink} />
      <MathDialog target={math} onClose={() => setMath(null)} onApply={applyMath} />
    </div>
  );
}
