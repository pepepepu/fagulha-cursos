import {
  CodeBlock,
  CodeSimple,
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
import { useEditorState, type Editor } from "@tiptap/react";
import type { MathMode } from "./MathDialog";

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

export function NoteToolbar({
  editor,
  onLink,
  onMath,
}: {
  editor: Editor;
  onLink: () => void;
  onMath: (mode: MathMode) => void;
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
