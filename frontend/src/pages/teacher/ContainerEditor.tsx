import { Archive, ArrowCounterClockwise, ArrowLeft, FloppyDisk, PencilSimple, Trash, X } from "@phosphor-icons/react";
import { useEffect, useState, type FormEvent } from "react";
import { adminApi, type AdminContainerDetail, type ChildRef, type ContainerKind } from "../../api/admin";
import { isNotFoundError } from "../../api/client";
import { CategoryBadges } from "../../components/CategoryBadge";
import { FormErrors } from "../../components/FormErrors";
import { LevelShape } from "../../components/LevelShape";
import { LoadingState } from "../../components/StateViews";
import { ActionFooter, Toggle, type FooterAction } from "../../components/teacher/ActionFooter";
import { CategoryPicker, MAX_CATEGORIES } from "../../components/teacher/CategoryPicker";
import { ChildrenManager } from "../../components/teacher/ChildrenManager";
import { LessonsManager } from "../../components/teacher/LessonsManager";
import { StatusPill } from "../../components/teacher/StatusPill";
import { useQuery } from "../../hooks/useQuery";
import { useShell } from "../../layout/AppShell";
import { cleanText } from "../../lib/sanitize";
import { useToast } from "../../toast/ToastContext";
import { useConfirm } from "../../dialog/ConfirmContext";
import { KIND_META } from "./teacherMeta";
import { NotFoundPage } from "../NotFoundPage";
import { Spinner } from "../../components/Spinner";

type Form = { title: string; description: string; categoryIds: string[]; isPublished: boolean };
const EMPTY: Form = { title: "", description: "", categoryIds: [], isPublished: false };

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const sameIds = (a: { id: string }[], b: { id: string }[]) => a.map((x) => x.id).join() === b.map((x) => x.id).join();

const formFrom = (d: AdminContainerDetail): Form => ({
  title: d.title,
  description: d.description ?? "",
  categoryIds: d.categories.map((c) => c.id),
  isPublished: d.isPublished,
});

export function ContainerEditor({
  kind,
  id,
  onSaved,
  onDeleted,
  onCancelNew,
}: {
  kind: ContainerKind;
  id: string;
  onSaved: (item: AdminContainerDetail) => void;
  onDeleted: () => void;
  onCancelNew: () => void;
}) {
  const meta = KIND_META[kind];
  const isNew = id === "new";
  const { showList } = useShell();
  const toast = useToast();
  const confirm = useConfirm();

  const detail = useQuery(isNew ? null : `admin:detail:${kind}:${id}`, () => adminApi.get(kind, id));
  const categories = useQuery("admin:categories", () => adminApi.categories.list());

  const [editing, setEditing] = useState(isNew);
  const [form, setForm] = useState<Form>(EMPTY);
  const [order, setOrder] = useState<ChildRef[]>([]);
  const [busy, setBusy] = useState(false);
  const [importedDuringEdit, setImportedDuringEdit] = useState(false);

  const current = detail.data;

  useEffect(() => {
    if (!current || editing) return;
    setForm(formFrom(current));
    setOrder(current.children);
  }, [current, editing]);

  const formDirty =
    isNew ||
    (current !== null &&
      (form.title !== current.title ||
        form.description !== (current.description ?? "") ||
        form.isPublished !== current.isPublished ||
        form.categoryIds.join() !== current.categories.map((c) => c.id).join()));
  const orderDirty = current !== null && !sameIds(order, current.children);
  const dirty = formDirty || orderDirty;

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

  const save = (event?: FormEvent) => {
    event?.preventDefault();
    if (!cleanText(form.title)) {
      toast.error("Dê um título antes de salvar");
      return;
    }
    void run(async () => {
      const payload = {
        title: cleanText(form.title),
        description: form.description.trim() || null,
        categoryIds: form.categoryIds,
      };

      if (isNew) {
        const created = await adminApi.create(kind, { ...payload, isPublished: form.isPublished });
        toast.success(`${capitalize(meta.singular)} criad${meta.article}`, { description: created.title });
        onSaved(created);
        return;
      }

      let saved = current!;
      if (orderDirty) saved = await adminApi.setChildren(kind, id, order.map((c) => c.id));
      if (formDirty) saved = await adminApi.update(kind, id, { ...payload, isPublished: form.isPublished });

      detail.setData(saved);
      setImportedDuringEdit(false);
      setEditing(false);
      toast.success("Alterações salvas", { description: saved.title });
      onSaved(saved);
    });
  };

  const cancel = () => {
    if (isNew) {
      onCancelNew();
      return;
    }
    if (importedDuringEdit) {
      void detail.reload();
    } else if (current) {
      setForm(formFrom(current));
      setOrder(current.children);
    }
    setImportedDuringEdit(false);
    setEditing(false);
  };

  const toggleArchive = () =>
    void run(async () => {
      if (!current) return;
      const saved = await adminApi.update(kind, id, { isArchived: !current.isArchived });
      detail.setData(saved);
      toast.success(saved.isArchived ? "Arquivado: oculto para os alunos" : "Restaurado", { description: saved.title });
      onSaved(saved);
    });

  const remove = () =>
    void run(async () => {
      await adminApi.remove(kind, id);
      toast.success(`${capitalize(meta.singular)} excluíd${meta.article}`, { description: current?.title });
      onDeleted();
    });

  const confirmLeave = () =>
    confirm({
      title: "Sair sem salvar?",
      description: "Há alterações não salvas neste curso. Se sair agora, elas serão descartadas.",
      confirmLabel: "Descartar e sair",
      cancelLabel: "Continuar editando",
      tone: "danger",
    });

  if (!isNew && detail.loading && !current)
    return (
      <div className="page page--fill">
        <LoadingState label={`Carregando ${meta.singular}…`} />
      </div>
    );
  if (!isNew && isNotFoundError(detail.error) && !current)
    return (
      <NotFoundPage
        inline
        what={{ singular: meta.singular, article: meta.article }}
        back={{ to: `/teacher/${kind}`, label: `Voltar para ${meta.title.toLowerCase()}` }}
      />
    );
  if (!isNew && detail.error !== null && !current) return <FormErrors error={detail.error} onRetry={() => void detail.reload()} />;

  const hasLessons = kind === "courses" && order.some((c) => !c.isArchived);
  const publishBlocked = kind === "courses" && !form.isPublished && (isNew || !hasLessons);

  const viewActions: FooterAction[] = current
    ? [
        { id: "edit", label: "Editar", icon: PencilSimple, onAction: () => setEditing(true), disabled: busy },
        {
          id: "archive",
          label: current.isArchived ? "Desarquivar" : "Arquivar",
          icon: current.isArchived ? ArrowCounterClockwise : Archive,
          onAction: toggleArchive,
          disabled: busy,
        },
        { id: "delete", label: "Excluir", icon: Trash, onAction: remove, tone: "danger", holdMs: 1500, disabled: busy },
      ]
    : [];

  const editActions: FooterAction[] = [
    { id: "cancel", label: "Cancelar", icon: X, onAction: cancel, disabled: busy },
    {
      id: "save",
      label: busy ? "Salvando…" : isNew ? `Criar ${meta.singular}` : "Salvar alterações",
      icon: busy ? Spinner : FloppyDisk,
      onAction: () => save(),
      tone: "primary",
      disabled: busy || !dirty,
    },
  ];

  return (
    <div className="page page--editor">
      <button type="button" className="btn btn--ghost mobile-only" onClick={showList}>
        <ArrowLeft size={18} /> {meta.title}
      </button>

      <header className="editor-header">
        <LevelShape level={meta.level} icon={meta.icon} size={52} />
        <div style={{ minWidth: 0 }}>
          <span className="eyebrow">
            {isNew ? meta.newLabel : editing ? `Editando ${meta.singular}` : capitalize(meta.singular)}
          </span>
          <h1 className="editor-header__title">{isNew ? meta.newLabel : current?.title}</h1>
          {current && (
            <div className="badge-row" style={{ marginTop: 8 }}>
              <StatusPill item={current} />
              {current.usedIn && current.usedIn.length > 0 && (
                <span className="muted">em {current.usedIn.map((m) => m.title).join(" · ")}</span>
              )}
            </div>
          )}
        </div>
      </header>

      {editing ? (
        <form className="card stack form-grid" onSubmit={save}>
          <label className="field">
            <span className="field__label">Título</span>
            <input
              className="input"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              onBlur={() => setForm((f) => ({ ...f, title: cleanText(f.title) }))}
              minLength={2}
              maxLength={140}
              required
              autoFocus={isNew}
            />
          </label>

          <label className="field">
            <span className="field__label">Descrição (opcional)</span>
            <textarea
              className="input input--area"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              maxLength={2000}
            />
          </label>

          <CategoryPicker
            categories={categories.data?.items ?? []}
            value={form.categoryIds}
            onChange={(categoryIds) => setForm((f) => ({ ...f, categoryIds }))}
            max={MAX_CATEGORIES[kind]}
          />

          <Toggle
            label="Publicado"
            checked={form.isPublished}
            disabled={publishBlocked}
            onChange={(isPublished) => setForm((f) => ({ ...f, isPublished }))}
            description={
              publishBlocked
                ? isNew
                  ? "Crie o curso e adicione aulas antes de publicar"
                  : "Adicione pelo menos uma aula para publicar"
                : "Visível para os alunos (se não estiver arquivado)"
            }
          />

          <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
        </form>
      ) : (
        current && (
          <section className="card">
            <dl className="detail-grid">
              <div>
                <dt>Descrição</dt>
                <dd className={current.description ? undefined : "muted"}>{current.description || "Sem descrição."}</dd>
              </div>
              <div>
                <dt>Categorias</dt>
                <dd>
                  {current.categories.length > 0 ? (
                    <CategoryBadges categories={current.categories} />
                  ) : (
                    <span className="muted">Nenhuma categoria.</span>
                  )}
                </dd>
              </div>
            </dl>
          </section>
        )
      )}

      {isNew && (
        <p className="edit-hint">
          Depois de criar, você poderá adicionar {kind === "courses" ? "as aulas" : `os ${KIND_META[kind].childSingular}s`}.
        </p>
      )}

      {current && kind !== "courses" && (
        <ChildrenManager kind={kind} order={order} onOrderChange={setOrder} editable={editing} />
      )}

      {current && kind === "courses" && (
        <LessonsManager
          courseId={current.id}
          order={order}
          onOrderChange={setOrder}
          editable={editing}
          needsLeaveConfirm={dirty}
          confirmLeave={confirmLeave}
          onImported={(updated) => {
            setOrder((prev) => [
              ...prev.filter((c) => updated.children.some((u) => u.id === c.id)),
              ...updated.children.filter((u) => !prev.some((c) => c.id === u.id)),
            ]);
            setImportedDuringEdit(true);
          }}
        />
      )}

      <ActionFooter actions={editing ? editActions : viewActions} />
    </div>
  );
}
