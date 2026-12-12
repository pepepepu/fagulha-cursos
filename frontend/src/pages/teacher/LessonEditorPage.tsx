import {
  ArrowLeft,
  Code,
  Columns,
  Eye,
  FileArrowUp,
  LinkSimple,
  ListBullets,
  ListNumbers,
  PencilSimple,
  Plus,
  Quotes,
  TextB,
  TextHTwo,
  TextItalic,
  TextStrikethrough,
  type Icon,
} from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { Link, NavLink, useNavigate, useParams } from "react-router";
import { adminApi } from "../../api/admin";
import { isNotFoundError } from "../../api/client";
import { FormErrors } from "../../components/FormErrors";
import { GradualBlur } from "../../components/GradualBlur";
import { EDGE_BLUR, EdgeBlurs, ListPane } from "../../components/ScrollPane";
import { WarmTooltip, WarmTooltipGroup } from "../../components/WarmTooltip";
import { MarkdownRenderer } from "../../components/MarkdownRenderer";
import { DangerZone } from "../../components/teacher/DangerZone";
import { StatusPill } from "../../components/teacher/StatusPill";
import { useQuery } from "../../hooks/useQuery";
import { AppShell, useShell } from "../../layout/AppShell";
import { useExportable } from "../../layout/ExportContext";
import { readMarkdownFile } from "../../lib/markdownImport";
import { cleanMarkdown, cleanText } from "../../lib/sanitize";
import { readStorage, writeStorage } from "../../lib/storage";
import { useToast } from "../../toast/ToastContext";
import { useConfirm } from "../../dialog/ConfirmContext";
import { LoadingState } from "../../components/StateViews";
import { NotFoundPage } from "../NotFoundPage";
import { Spinner } from "../../components/Spinner";

type View = "edit" | "split" | "preview";
const VIEW_KEY = "elux:md-view";

const MOD = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";

/* ---------- Formatação do Markdown ---------- */

type Format =
  | { kind: "wrap"; before: string; after: string; placeholder: string }
  | { kind: "line"; prefix: string | ((index: number) => string); placeholder: string }
  | { kind: "link" }
  | { kind: "block" };

type FormatAction = { id: string; label: string; icon: Icon; format: Format; key?: string };

const FORMAT_GROUPS: FormatAction[][] = [
  [
    { id: "h2", label: "Título", icon: TextHTwo, format: { kind: "line", prefix: "## ", placeholder: "Título" } },
    { id: "bold", label: "Negrito", icon: TextB, key: "b", format: { kind: "wrap", before: "**", after: "**", placeholder: "texto" } },
    { id: "italic", label: "Itálico", icon: TextItalic, key: "i", format: { kind: "wrap", before: "_", after: "_", placeholder: "texto" } },
    { id: "strike", label: "Riscado", icon: TextStrikethrough, format: { kind: "wrap", before: "~~", after: "~~", placeholder: "texto" } },
  ],
  [
    { id: "ul", label: "Lista", icon: ListBullets, format: { kind: "line", prefix: "- ", placeholder: "item" } },
    { id: "ol", label: "Lista numerada", icon: ListNumbers, format: { kind: "line", prefix: (i) => `${i + 1}. `, placeholder: "item" } },
    { id: "quote", label: "Citação", icon: Quotes, format: { kind: "line", prefix: "> ", placeholder: "citação" } },
  ],
  [
    { id: "code", label: "Código", icon: Code, key: "e", format: { kind: "block" } },
    { id: "link", label: "Link", icon: LinkSimple, key: "k", format: { kind: "link" } },
  ],
];

const FORMAT_BY_KEY = new Map(FORMAT_GROUPS.flat().filter((a) => a.key).map((a) => [a.key!, a]));

/** Aplica a formatação na seleção do textarea. Usa insertText para manter o desfazer (⌘Z) nativo. */
function applyFormat(el: HTMLTextAreaElement, format: Format, onFallback: (value: string) => void) {
  const { selectionStart: start, selectionEnd: end, value } = el;
  const selected = value.slice(start, end);
  let insert = "";
  let selFrom = 0;
  let selTo = 0;
  let from = start;
  let to = end;

  if (format.kind === "wrap") {
    const text = selected || format.placeholder;
    insert = `${format.before}${text}${format.after}`;
    selFrom = format.before.length;
    selTo = selFrom + text.length;
  } else if (format.kind === "link") {
    const text = selected || "texto do link";
    insert = `[${text}](https://)`;
    selFrom = text.length + 3;
    selTo = selFrom + "https://".length;
  } else if (format.kind === "block") {
    const text = selected || "código";
    const multiline = text.includes("\n") || !selected;
    insert = multiline ? `\n\`\`\`\n${text}\n\`\`\`\n` : `\`${text}\``;
    selFrom = multiline ? 5 : 1;
    selTo = selFrom + text.length;
  } else {
    from = value.lastIndexOf("\n", start - 1) + 1;
    const lineEnd = value.indexOf("\n", end);
    to = lineEnd === -1 ? value.length : lineEnd;
    const lines = (value.slice(from, to) || format.placeholder).split("\n");
    const prefix = format.prefix;
    insert = lines.map((line, i) => `${typeof prefix === "string" ? prefix : prefix(i)}${line}`).join("\n");
    selFrom = 0;
    selTo = insert.length;
  }

  el.focus();
  el.setSelectionRange(from, to);
  const ok = typeof document.execCommand === "function" && document.execCommand("insertText", false, insert);
  if (!ok) onFallback(value.slice(0, from) + insert + value.slice(to));
  requestAnimationFrame(() => el.setSelectionRange(from + selFrom, from + selTo));
}

export function LessonEditorPage() {
  const { courseId = "", lessonId = "new" } = useParams();
  const course = useQuery(`admin:detail:courses:${courseId}`, () => adminApi.get("courses", courseId));
  if (isNotFoundError(course.error))
    return (
      <NotFoundPage what={{ singular: "curso", article: "o" }} back={{ to: "/teacher/courses", label: "Voltar para cursos" }} />
    );

  return (
    <AppShell
      initialMobilePane="content"
      listScroll="content"
      list={
        <LessonNav
          courseId={courseId}
          courseTitle={course.data?.title}
          lessons={course.data?.children ?? []}
          selectedId={lessonId}
        />
      }
    >
      <LessonEditor
        key={lessonId}
        courseId={courseId}
        lessonId={lessonId}
        courseTitle={course.data?.title}
        onChanged={() => void course.reload()}
      />
    </AppShell>
  );
}

function LessonNav({
  courseId,
  courseTitle,
  lessons,
  selectedId,
}: {
  courseId: string;
  courseTitle?: string;
  lessons: { id: string; title: string; isArchived: boolean }[];
  selectedId: string;
}) {
  const { showContent } = useShell();
  return (
    <ListPane
      head={
        <div className="panel-header">
          <div>
            <Link to={`/teacher/courses/${courseId}`} className="back-link">
              <ArrowLeft size={16} /> Voltar ao curso
            </Link>
            <h2>{courseTitle ?? "Curso"}</h2>
          </div>
        </div>
      }
    >
      <div className="admin-list">
        {lessons.map((c, index) => (
          <NavLink
            key={c.id}
            to={`/teacher/courses/${courseId}/lessons/${c.id}`}
            className="admin-list__item"
            aria-current={c.id === selectedId ? "page" : undefined}
            onClick={showContent}
          >
            <span className="order-list__pos">{index + 1}</span>
            <span className="admin-list__text">
              <span className="admin-list__title">{c.title}</span>
              {c.isArchived && <StatusPill item={{ isPublished: false, isArchived: true }} />}
            </span>
          </NavLink>
        ))}
        <Link
          to={`/teacher/courses/${courseId}/lessons/new`}
          className="admin-list__item admin-list__item--new"
          aria-current={selectedId === "new" ? "page" : undefined}
          onClick={showContent}
        >
          <Plus size={18} weight="bold" /> Nova aula
        </Link>
      </div>
    </ListPane>
  );
}

function LessonEditor({
  courseId,
  lessonId,
  courseTitle,
  onChanged,
}: {
  courseId: string;
  lessonId: string;
  courseTitle?: string;
  onChanged: () => void;
}) {
  const isNew = lessonId === "new";
  const navigate = useNavigate();
  const { showList } = useShell();
  const lesson = useQuery(isNew ? null : `admin:lesson:${lessonId}`, () => adminApi.lesson.get(lessonId));

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [view, setView] = useState<View>(() => readStorage(VIEW_KEY, "split"));
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const format = (action: FormatAction) => {
    const el = textRef.current;
    if (!el) return;
    if (view === "preview") changeView("split");
    applyFormat(el, action.format, setContent);
  };

  useEffect(() => {
    if (!lesson.data) return;
    setTitle(lesson.data.title);
    setContent(lesson.data.contentMd);
  }, [lesson.data]);

  const saved = lesson.data;
  const dirty = isNew ? title.trim() !== "" || content.trim() !== "" : saved !== null && (title !== saved.title || content !== saved.contentMd);

  useExportable(title || undefined, content || undefined);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const changeView = (next: View) => {
    setView(next);
    writeStorage(VIEW_KEY, next);
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (err) {
      toast.error(err);
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    void run(async () => {
      const payload = { title: cleanText(title), contentMd: cleanMarkdown(content) };
      if (isNew) {
        const created = await adminApi.lesson.create({ courseId, ...payload });
        onChanged();
        toast.success("Aula criada", { description: created.title });
        navigate(`/teacher/courses/${courseId}/lessons/${created.id}`, { replace: true });
        return;
      }
      const updated = await adminApi.lesson.update(lessonId, payload);
      lesson.setData(updated);
      onChanged();
      toast.success("Aula salva", { description: updated.title });
    });

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (
      content.trim() &&
      !(await confirm({
        title: "Substituir o material da aula?",
        description: (
          <>
            O conteúdo atual do editor será trocado por <strong>{file.name}</strong>. Nada é salvo até você clicar em
            Salvar, então ainda dá para voltar atrás recarregando a aula.
          </>
        ),
        confirmLabel: "Substituir conteúdo",
        cancelLabel: "Manter o atual",
        icon: FileArrowUp,
      }))
    )
      return;
    try {
      const parsed = await readMarkdownFile(file);
      setContent(parsed.content);
      if (parsed.title && (!title.trim() || isNew)) setTitle(parsed.title);
      toast.info(`Importado: ${file.name}`, { description: "Confira o preview e salve." });
    } catch (err) {
      toast.error(err);
    }
  };

  const onEditorKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey) {
      const action = FORMAT_BY_KEY.get(event.key.toLowerCase());
      if (action) {
        event.preventDefault();
        format(action);
        return;
      }
    }
    if (event.key === "Tab" && !event.shiftKey) {
      event.preventDefault();
      const el = event.currentTarget;
      const { selectionStart: start, selectionEnd: end } = el;
      const next = `${content.slice(0, start)}  ${content.slice(end)}`;
      setContent(next);
      requestAnimationFrame(() => el.setSelectionRange(start + 2, start + 2));
    }
  };
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (dirty && !busy && title.trim() && content.trim()) save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!isNew && lesson.loading && !saved) return <LoadingState label="Carregando a aula…" />;
  if (!isNew && isNotFoundError(lesson.error) && !saved)
    return (
      <NotFoundPage
        inline
        what={{ singular: "aula", article: "a" }}
        back={{ to: `/teacher/courses/${courseId}`, label: "Voltar para o curso" }}
      />
    );
  if (!isNew && lesson.error !== null && !saved) return <FormErrors error={lesson.error} onRetry={() => void lesson.reload()} />;

  return (
    <div className="lesson-editor">
      <button type="button" className="btn btn--ghost mobile-only" onClick={showList}>
        <ArrowLeft size={18} /> Aulas
      </button>

      <header className="lesson-editor__head">
        <div className="lesson-editor__title">
          <span className="eyebrow">
            {courseTitle ?? "Curso"} · {isNew ? "nova aula" : "aula"}
          </span>
          <input
            className="input input--title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => setTitle((t) => cleanText(t))}
            placeholder="Título da aula"
            aria-label="Título da aula"
            maxLength={140}
          />
        </div>

        <WarmTooltipGroup>
          <div className="lesson-editor__tools">
            <WarmTooltip content="Trocar o conteúdo por um arquivo .md">
              <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
                <FileArrowUp size={18} /> Importar .md
              </button>
            </WarmTooltip>
            <input ref={fileRef} type="file" accept=".md,.markdown,text/markdown" hidden onChange={importFile} />

            <div className="segmented" role="tablist" aria-label="Modo de visualização">
              <WarmTooltip content="Só o editor">
                <button type="button" role="tab" aria-selected={view === "edit"} className="segmented__item" onClick={() => changeView("edit")}>
                  <PencilSimple size={16} /> Editor
                </button>
              </WarmTooltip>
              <WarmTooltip content="Editor e preview juntos" className="desktop-only">
                <button type="button" role="tab" aria-selected={view === "split"} className="segmented__item" onClick={() => changeView("split")}>
                  <Columns size={16} /> Lado a lado
                </button>
              </WarmTooltip>
              <WarmTooltip content="Como o aluno vai ver">
                <button type="button" role="tab" aria-selected={view === "preview"} className="segmented__item" onClick={() => changeView("preview")}>
                  <Eye size={16} /> Preview
                </button>
              </WarmTooltip>
            </div>
          </div>
        </WarmTooltipGroup>
      </header>

      <WarmTooltipGroup>
        <div className="md-toolbar" role="toolbar" aria-label="Formatação do Markdown">
          {FORMAT_GROUPS.map((group, g) => (
            <div key={g} className="md-toolbar__group">
              {group.map((action) => {
                const Glyph = action.icon;
                return (
                  <WarmTooltip
                    key={action.id}
                    content={action.label}
                    shortcut={action.key ? `${MOD} ${action.key.toUpperCase()}` : undefined}
                  >
                    <button
                      type="button"
                      className="md-toolbar__btn"
                      aria-label={action.label}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => format(action)}
                    >
                      <Glyph size={18} />
                    </button>
                  </WarmTooltip>
                );
              })}
            </div>
          ))}
        </div>
      </WarmTooltipGroup>

      <div className="md-workspace" data-view={view}>
        <label className="md-workspace__editor">
          <span className="visually-hidden">Conteúdo em Markdown</span>
          <textarea
            ref={textRef}
            className="md-textarea"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={onEditorKey}
            spellCheck
            placeholder={"# Título\n\nEscreva em Markdown, cole o conteúdo ou importe um arquivo .md.\n\nUm link do YouTube sozinho numa linha vira vídeo."}
          />
          <GradualBlur position="top" {...EDGE_BLUR.top} autoHide zIndex={2} tint="var(--surface-sunken)" />
          <GradualBlur position="bottom" {...EDGE_BLUR.bottom} autoHide zIndex={2} tint="var(--surface-sunken)" />
        </label>
        <div className="md-workspace__pane">
          <div className="md-workspace__preview scroll-area" aria-label="Pré-visualização">
            {content.trim() ? (
              <MarkdownRenderer markdown={content} />
            ) : (
              <p className="muted">O preview aparece aqui, exatamente como o aluno vai ver.</p>
            )}
          </div>
          <EdgeBlurs tint="var(--surface)" />
        </div>
      </div>

      <div className="form-actions">
        {saved && <StatusPill item={{ isPublished: !saved.isArchived, isArchived: saved.isArchived }} />}
        <WarmTooltip content={isNew ? "Criar a aula" : "Salvar alterações"} shortcut={`${MOD} S`}>
          <button
            type="button"
            className="btn btn--primary"
            onClick={save}
            disabled={busy || !dirty || !title.trim() || !content.trim()}
          >
            {busy && <Spinner />}
            {busy ? "Salvando…" : isNew ? "Criar aula" : "Salvar"}
          </button>
        </WarmTooltip>
      </div>

      {saved && (
        <DangerZone
          isArchived={saved.isArchived}
          busy={busy}
          deleteWarning="Apaga a aula e o progresso dos alunos nela. Não dá para desfazer."
          onToggleArchive={() =>
            void run(async () => {
              const updated = await adminApi.lesson.update(lessonId, { isArchived: !saved.isArchived });
              lesson.setData(updated);
              onChanged();
              toast.success(updated.isArchived ? "Aula arquivada: oculta para os alunos" : "Aula restaurada");
            })
          }
          onDelete={() =>
            void run(async () => {
              await adminApi.lesson.remove(lessonId);
              onChanged();
              toast.success("Aula excluída", { description: saved.title });
              navigate(`/teacher/courses/${courseId}`, { replace: true });
            })
          }
        />
      )}
    </div>
  );
}
