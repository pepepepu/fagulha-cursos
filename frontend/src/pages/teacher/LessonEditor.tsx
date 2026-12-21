import { Columns, Eye, FileArrowUp, PencilSimple, type Icon } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useNavigate } from "react-router";
import { adminApi, type AdminLesson } from "../../api/admin";
import { isNotFoundError } from "../../api/client";
import { useConfirm } from "../../dialog/ConfirmContext";
import { useAction } from "../../hooks/useAction";
import { useLeaveGuard } from "../../hooks/useLeaveGuard";
import { useQuery } from "../../hooks/useQuery";
import { useShell } from "../../layout/AppShell";
import { useExportable } from "../../layout/ExportContext";
import { readMarkdownFile } from "../../lib/markdownImport";
import { cleanMarkdown, cleanText } from "../../lib/sanitize";
import { readStorage, writeStorage } from "../../lib/storage";
import { NotFoundPage } from "../NotFoundPage";
import { useToast } from "../../toast/ToastContext";
import { FormErrors } from "../../components/FormErrors";
import { Spinner } from "../../components/Spinner";
import { LoadingState } from "../../components/StateViews";
import { WarmTooltip, WarmTooltipGroup } from "../../components/WarmTooltip";
import { DangerZone } from "../../components/teacher/DangerZone";
import { MOD_KEY } from "../../components/teacher/MarkdownToolbar";
import { MarkdownWorkspace, type WorkspaceView } from "../../components/teacher/MarkdownWorkspace";
import { StatusPill } from "../../components/teacher/StatusPill";

type Draft = { title: string; content: string };

const VIEW_KEY = "elux:md-view";
const EMPTY: Draft = { title: "", content: "" };

const VIEWS: { value: WorkspaceView; label: string; hint: string; icon: Icon; className?: string }[] = [
  { value: "edit", label: "Editor", hint: "Só o editor", icon: PencilSimple },
  { value: "split", label: "Lado a lado", hint: "Editor e preview juntos", icon: Columns, className: "desktop-only" },
  { value: "preview", label: "Preview", hint: "Como o aluno vai ver", icon: Eye },
];

const draftOf = (lesson: AdminLesson): Draft => ({ title: lesson.title, content: lesson.contentMd });
const sameDraft = (a: Draft, b: Draft) => a.title === b.title && a.content === b.content;

export function LessonEditor({
  courseId,
  lessonId,
  courseTitle = "Curso",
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
  const toast = useToast();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const lesson = useQuery(isNew ? null : `admin:lesson:${lessonId}`, () => adminApi.lesson.get(lessonId));
  const saved = lesson.data;

  const [draft, setDraft] = useState(EMPTY);
  const [view, setView] = useState<WorkspaceView>(() => readStorage(VIEW_KEY, "split"));
  const base = useRef<Draft | null>(null);

  useEffect(() => {
    if (!saved) return;
    const previous = base.current;
    const next = draftOf(saved);
    base.current = next;
    setDraft((current) => (previous === null || sameDraft(current, previous) ? next : current));
  }, [saved]);

  const hasText = draft.title.trim() !== "" || draft.content.trim() !== "";
  const dirty = isNew ? hasText : saved !== null && base.current !== null && !sameDraft(draft, draftOf(saved));
  const complete = draft.title.trim() !== "" && draft.content.trim() !== "";

  useExportable(draft.title || undefined, draft.content || undefined);
  const allowLeave = useLeaveGuard(dirty);

  const changeView = (next: WorkspaceView) => {
    setView(next);
    writeStorage(VIEW_KEY, next);
  };

  const [save, saving] = useAction(async () => {
    const sent = draft;
    const payload = { title: cleanText(sent.title), contentMd: cleanMarkdown(sent.content) };
    if (isNew) {
      const created = await adminApi.lesson.create({ courseId, ...payload });
      onChanged();
      toast.success("Aula criada", { description: created.title });
      allowLeave();
      navigate(`/teacher/courses/${courseId}/lessons/${created.id}`, { replace: true });
      return;
    }
    const updated = await adminApi.lesson.update(lessonId, payload);
    setDraft((current) => (sameDraft(current, sent) ? draftOf(updated) : current));
    lesson.setData(updated);
    onChanged();
    toast.success("Aula salva", { description: updated.title });
  });

  const [toggleArchive, archiving] = useAction(async () => {
    if (!saved) return;
    const updated = await adminApi.lesson.update(lessonId, { isArchived: !saved.isArchived });
    lesson.setData(updated);
    onChanged();
    toast.success(updated.isArchived ? "Aula arquivada: oculta para os alunos" : "Aula restaurada");
  });

  const [remove, removing] = useAction(async () => {
    await adminApi.lesson.remove(lessonId);
    onChanged();
    toast.success("Aula excluída", { description: saved?.title });
    allowLeave();
    navigate(`/teacher/courses/${courseId}`, { replace: true });
  });

  const busy = saving || archiving || removing;
  const canSave = dirty && complete && !busy;

  const [importFile] = useAction(async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const parsed = await readMarkdownFile(file);
    const accepted =
      !draft.content.trim() ||
      (await confirm({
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
      }));
    if (!accepted) return;
    setDraft((current) => ({
      title: parsed.title && (isNew || !current.title.trim()) ? parsed.title : current.title,
      content: parsed.content,
    }));
    toast.info(`Importado: ${file.name}`, { description: "Confira o preview e salve." });
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      if (canSave) void save();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canSave, save]);

  if (!isNew && !saved) {
    if (isNotFoundError(lesson.error))
      return (
        <NotFoundPage
          inline
          what={{ singular: "aula", article: "a" }}
          back={{ to: `/teacher/courses/${courseId}`, label: "Voltar para o curso" }}
        />
      );
    if (lesson.error !== null) return <FormErrors error={lesson.error} onRetry={() => void lesson.reload()} />;
    return <LoadingState label="Carregando a aula…" />;
  }

  const lockedWhileCreating = isNew && saving;

  return (
    <div className="lesson-editor">
      <button type="button" className="btn btn--ghost mobile-only" onClick={showList}>
        Ver aulas
      </button>

      <header className="lesson-editor__head">
        <div className="lesson-editor__title">
          <span className="eyebrow">
            {courseTitle} · {isNew ? "nova aula" : "aula"}
          </span>
          <input
            className="input input--title"
            value={draft.title}
            onChange={(event) => setDraft((d) => ({ ...d, title: event.target.value }))}
            onBlur={() => setDraft((d) => ({ ...d, title: cleanText(d.title) }))}
            placeholder="Título da aula"
            aria-label="Título da aula"
            maxLength={140}
            readOnly={lockedWhileCreating}
          />
        </div>

        <WarmTooltipGroup>
          <div className="lesson-editor__tools">
            <WarmTooltip content="Trocar o conteúdo por um arquivo .md">
              <button type="button" className="btn" onClick={() => fileRef.current?.click()} disabled={busy}>
                <FileArrowUp size={18} /> Importar .md
              </button>
            </WarmTooltip>
            <input
              ref={fileRef}
              type="file"
              accept=".md,.markdown,text/markdown"
              hidden
              onChange={(event) => void importFile(event)}
            />

            <div className="segmented" role="tablist" aria-label="Modo de visualização">
              {VIEWS.map(({ value, label, hint, icon: Glyph, className }) => (
                <WarmTooltip key={value} content={hint} className={className}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={view === value}
                    className="segmented__item"
                    onClick={() => changeView(value)}
                  >
                    <Glyph size={16} /> {label}
                  </button>
                </WarmTooltip>
              ))}
            </div>
          </div>
        </WarmTooltipGroup>
      </header>

      <MarkdownWorkspace
        value={draft.content}
        onChange={(content) => setDraft((d) => ({ ...d, content }))}
        view={view}
        onViewChange={changeView}
        readOnly={lockedWhileCreating}
      />

      <div className="form-actions">
        {saved && <StatusPill item={{ isPublished: !saved.isArchived, isArchived: saved.isArchived }} />}
        <WarmTooltip content={isNew ? "Criar a aula" : "Salvar alterações"} shortcut={`${MOD_KEY} S`}>
          <button type="button" className="btn btn--primary" onClick={() => void save()} disabled={!canSave}>
            {saving && <Spinner />}
            {saving ? "Salvando…" : isNew ? "Criar aula" : "Salvar"}
          </button>
        </WarmTooltip>
      </div>

      {saved && (
        <DangerZone
          isArchived={saved.isArchived}
          busy={busy}
          deleteWarning="Apaga a aula e o progresso dos alunos nela. Não dá para desfazer."
          onToggleArchive={() => void toggleArchive()}
          onDelete={() => void remove()}
        />
      )}
    </div>
  );
}
