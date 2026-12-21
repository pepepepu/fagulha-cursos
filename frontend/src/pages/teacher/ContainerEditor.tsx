import { Archive, ArrowCounterClockwise, FloppyDisk, PencilSimple, Trash, X } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { adminApi, type AdminContainerDetail, type ChildRef, type ContainerKind } from "../../api/admin";
import { isNotFoundError } from "../../api/client";
import { FormErrors } from "../../components/FormErrors";
import { LevelShape } from "../../components/LevelShape";
import { Spinner } from "../../components/Spinner";
import { LoadingState } from "../../components/StateViews";
import { ActionFooter, type FooterAction } from "../../components/teacher/ActionFooter";
import { ChildrenManager } from "../../components/teacher/ChildrenManager";
import { ContainerDetails } from "../../components/teacher/ContainerDetails";
import { ContainerForm, type ContainerFormValues } from "../../components/teacher/ContainerForm";
import { CourseExtras } from "../../components/teacher/CourseExtras";
import { LessonsManager } from "../../components/teacher/LessonsManager";
import { KIND_META } from "../../components/teacher/meta";
import { StatusPill } from "../../components/teacher/StatusPill";
import { useAction } from "../../hooks/useAction";
import { useLeaveGuard } from "../../hooks/useLeaveGuard";
import { useQuery } from "../../hooks/useQuery";
import { cleanText } from "../../lib/sanitize";
import { useToast } from "../../toast/ToastContext";
import { NotFoundPage } from "../NotFoundPage";

const EMPTY: ContainerFormValues = { title: "", description: "", categoryIds: [], isPublished: false };

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const sameIds = (a: { id: string }[], b: { id: string }[]) => a.map((x) => x.id).join() === b.map((x) => x.id).join();

const formFrom = (d: AdminContainerDetail): ContainerFormValues => ({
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
  const toast = useToast();

  const detail = useQuery(isNew ? null : `admin:detail:${kind}:${id}`, () => adminApi.get(kind, id));

  const [editing, setEditing] = useState(isNew);
  const [form, setForm] = useState<ContainerFormValues>(EMPTY);
  const [order, setOrder] = useState<ChildRef[]>([]);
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

  const hasDraft = form.title.trim() !== "" || form.description.trim() !== "" || form.categoryIds.length > 0;
  const allowLeave = useLeaveGuard(editing && (isNew ? hasDraft : dirty));

  const [save, saving] = useAction(async () => {
    const title = cleanText(form.title);
    if (!title) throw new Error("Dê um título antes de salvar");
    const payload = {
      title,
      description: form.description.trim() || null,
      categoryIds: form.categoryIds,
      isPublished: form.isPublished,
    };

    if (isNew) {
      const created = await adminApi.create(kind, payload);
      toast.success(`${capitalize(meta.singular)} criad${meta.article}`, { description: created.title });
      allowLeave();
      onSaved(created);
      return;
    }
    if (!current) return;

    let saved = current;
    if (orderDirty) saved = await adminApi.setChildren(kind, id, order.map((c) => c.id));
    if (formDirty) saved = await adminApi.update(kind, id, payload);

    detail.setData(saved);
    setImportedDuringEdit(false);
    setEditing(false);
    toast.success("Alterações salvas", { description: saved.title });
    onSaved(saved);
  });

  const cancel = () => {
    if (isNew) {
      allowLeave();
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

  const [toggleArchive, archiving] = useAction(async () => {
    if (!current) return;
    const saved = await adminApi.update(kind, id, { isArchived: !current.isArchived });
    detail.setData(saved);
    toast.success(saved.isArchived ? "Arquivado: oculto para os alunos" : "Restaurado", { description: saved.title });
    onSaved(saved);
  });

  const [remove, removing] = useAction(async () => {
    await adminApi.remove(kind, id);
    toast.success(`${capitalize(meta.singular)} excluíd${meta.article}`, { description: current?.title });
    allowLeave();
    onDeleted();
  });

  const busy = saving || archiving || removing;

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

  const publishBlocked = kind === "courses" && !form.isPublished && !order.some((lesson) => !lesson.isArchived);

  const viewActions: FooterAction[] = current
    ? [
        { id: "edit", label: "Editar", icon: PencilSimple, onAction: () => setEditing(true), disabled: busy },
        {
          id: "archive",
          label: current.isArchived ? "Desarquivar" : "Arquivar",
          icon: current.isArchived ? ArrowCounterClockwise : Archive,
          onAction: () => void toggleArchive(),
          disabled: busy,
        },
        { id: "delete", label: "Excluir", icon: Trash, onAction: () => void remove(), tone: "danger", holdMs: 1500, disabled: busy },
      ]
    : [];

  const editActions: FooterAction[] = [
    { id: "cancel", label: "Cancelar", icon: X, onAction: cancel, disabled: busy },
    {
      id: "save",
      label: busy ? "Salvando…" : isNew ? `Criar ${meta.singular}` : "Salvar alterações",
      icon: busy ? Spinner : FloppyDisk,
      onAction: () => void save(),
      tone: "primary",
      disabled: busy || !dirty,
    },
  ];

  return (
    <div className="page page--editor">
      <header className="editor-header">
        <LevelShape level={meta.level} icon={meta.icon} size={52} />
        <div className="editor-header__text">
          <span className="eyebrow">
            {isNew ? meta.newLabel : editing ? `Editando ${meta.singular}` : capitalize(meta.singular)}
          </span>
          <h1 className="editor-header__title">{isNew ? meta.newLabel : current?.title}</h1>
          {current && (
            <div className="badge-row editor-header__badges">
              <StatusPill item={current} />
              {current.usedIn && current.usedIn.length > 0 && (
                <span className="muted">em {current.usedIn.map((m) => m.title).join(" · ")}</span>
              )}
            </div>
          )}
        </div>
      </header>

      {editing ? (
        <ContainerForm
          kind={kind}
          isNew={isNew}
          form={form}
          onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
          publishBlocked={publishBlocked}
          onSubmit={() => void save()}
        />
      ) : (
        current && <ContainerDetails item={current} />
      )}

      {isNew && (
        <p className="edit-hint">
          Depois de criar, você poderá adicionar {kind === "courses" ? "as aulas" : `os ${meta.childPlural}`}.
        </p>
      )}

      {current && kind !== "courses" && (
        <ChildrenManager kind={kind} order={order} onOrderChange={setOrder} editable={editing} />
      )}

      {current && kind === "courses" && (
        <CourseExtras courseId={current.id} lessons={order.filter((l) => !l.isArchived)}>
          <LessonsManager
            courseId={current.id}
            order={order}
            onOrderChange={setOrder}
            editable={editing}
            onImported={(updated) => {
              setOrder((prev) => [
                ...prev.filter((c) => updated.children.some((u) => u.id === c.id)),
                ...updated.children.filter((u) => !prev.some((c) => c.id === u.id)),
              ]);
              setImportedDuringEdit(true);
            }}
          />
        </CourseExtras>
      )}

      <ActionFooter actions={editing ? editActions : viewActions} />
    </div>
  );
}
