import { useRef, type KeyboardEvent } from "react";
import { applyEdit, formatSelection, type MarkdownFormat } from "../../lib/markdownFormat";
import { GradualBlur } from "../GradualBlur";
import { MarkdownRenderer } from "../MarkdownRenderer";
import { EDGE_BLUR, EdgeBlurs } from "../ScrollPane";
import { formatForKey, MarkdownToolbar } from "./MarkdownToolbar";

export type WorkspaceView = "edit" | "split" | "preview";

const PLACEHOLDER =
  "# Título\n\nEscreva em Markdown, cole o conteúdo ou importe um arquivo .md.\n\nUm link do YouTube sozinho numa linha vira vídeo.";

export function MarkdownWorkspace({
  value,
  onChange,
  view,
  onViewChange,
  readOnly = false,
}: {
  value: string;
  onChange: (value: string) => void;
  view: WorkspaceView;
  onViewChange: (view: WorkspaceView) => void;
  readOnly?: boolean;
}) {
  const textRef = useRef<HTMLTextAreaElement>(null);

  const format = (kind: MarkdownFormat) => {
    const el = textRef.current;
    if (!el || readOnly) return;
    if (view === "preview") onViewChange("split");
    const edit = formatSelection(el.value, el.selectionStart, el.selectionEnd, kind);
    el.focus();
    el.setSelectionRange(edit.from, edit.to);
    const inserted = typeof document.execCommand === "function" && document.execCommand("insertText", false, edit.insert);
    if (!inserted) onChange(applyEdit(el.value, edit));
    requestAnimationFrame(() => el.setSelectionRange(edit.selectFrom, edit.selectTo));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey) {
      const shortcut = formatForKey(event.key);
      if (!shortcut) return;
      event.preventDefault();
      format(shortcut);
      return;
    }
    if (event.key === "Tab" && !event.shiftKey && !readOnly) {
      event.preventDefault();
      const el = event.currentTarget;
      const { selectionStart: start, selectionEnd: end } = el;
      onChange(`${value.slice(0, start)}  ${value.slice(end)}`);
      requestAnimationFrame(() => el.setSelectionRange(start + 2, start + 2));
    }
  };

  return (
    <>
      <MarkdownToolbar onFormat={format} />
      <div className="md-workspace" data-view={view}>
        <label className="md-workspace__editor">
          <span className="visually-hidden">Conteúdo em Markdown</span>
          <textarea
            ref={textRef}
            className="md-textarea"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={onKeyDown}
            readOnly={readOnly}
            spellCheck
            placeholder={PLACEHOLDER}
          />
          <GradualBlur position="top" {...EDGE_BLUR.top} autoHide zIndex={2} tint="var(--surface-sunken)" />
          <GradualBlur position="bottom" {...EDGE_BLUR.bottom} autoHide zIndex={2} tint="var(--surface-sunken)" />
        </label>
        <div className="md-workspace__pane">
          <div className="md-workspace__preview scroll-area" aria-label="Pré-visualização">
            {value.trim() ? (
              <MarkdownRenderer markdown={value} />
            ) : (
              <p className="muted">O preview aparece aqui, exatamente como o aluno vai ver.</p>
            )}
          </div>
          <EdgeBlurs tint="var(--surface)" />
        </div>
      </div>
    </>
  );
}
