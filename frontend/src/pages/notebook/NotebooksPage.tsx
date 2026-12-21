import { Notebook as NotebookIcon, PencilSimple, Plus, Trash, X } from "@phosphor-icons/react";
import { useId, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { notebooksApi, type Notebook, type NotebookInput } from "../../api/notebooks";
import { FormErrors } from "../../components/FormErrors";
import { IconButton } from "../../components/IconButton";
import { Modal } from "../../components/Modal";
import { NOTEBOOK_COLORS, NOTEBOOK_COVERS, NotebookCoverArt } from "../../components/notebook/NotebookCoverArt";
import { PageHeader } from "../../components/PageHeader";
import { EmptyState, LoadingState } from "../../components/StateViews";
import { useConfirm } from "../../dialog/ConfirmContext";
import { useQuery } from "../../hooks/useQuery";
import { AppShell } from "../../layout/AppShell";
import { plural } from "../../lib/plural";
import { useToast } from "../../toast/ToastContext";

export const formatUpdated = (iso: string) => {
  const date = new Date(iso);
  const diff = Date.now() - date.getTime();
  if (diff < 60_000) return "agora há pouco";
  if (diff < 3_600_000) return `há ${Math.floor(diff / 60_000)} min`;
  if (diff < 86_400_000) return `há ${Math.floor(diff / 3_600_000)} h`;
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
};

const EMPTY: NotebookInput = { title: "", color: "ember", cover: "dots" };

export function NotebooksPage() {
  const list = useQuery("notebooks:list", () => notebooksApi.list());
  const [editing, setEditing] = useState<Notebook | "new" | null>(null);
  const navigate = useNavigate();
  const confirm = useConfirm();
  const toast = useToast();
  const notebooks = list.data?.notebooks ?? null;

  const remove = async (notebook: Notebook) => {
    const ok = await confirm({
      title: `Excluir "${notebook.title}"?`,
      description:
        notebook.noteCount > 0
          ? `${notebook.noteCount === 1 ? "A anotação deste caderno também será excluída" : `As ${notebook.noteCount} anotações deste caderno também serão excluídas`}. Não dá para desfazer.`
          : "Não dá para desfazer.",
      confirmLabel: "Excluir caderno",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await notebooksApi.remove(notebook.id);
      toast.success("Caderno excluído");
    } catch (err) {
      toast.error(err);
    }
  };

  return (
    <AppShell>
      <div className="page page--wide notebooks">
        <PageHeader
          eyebrow="Meu espaço"
          title="Cadernos"
          subtitle="Anotações livres em blocos de texto, salvas automaticamente."
          action={
            notebooks &&
            notebooks.length > 0 && (
              <button type="button" className="btn btn--primary" onClick={() => setEditing("new")}>
                <Plus size={18} weight="bold" /> Novo caderno
              </button>
            )
          }
        />

        {list.error !== null && !notebooks && <FormErrors error={list.error} onRetry={() => void list.reload()} />}
        {!notebooks && list.loading && <LoadingState label="Abrindo seus cadernos…" />}

        {notebooks && notebooks.length === 0 && (
          <EmptyState
            icon={NotebookIcon}
            title="Nenhum caderno ainda"
            description="Crie o primeiro para guardar resumos, dúvidas e ideias."
            action={
              <button type="button" className="btn btn--primary" onClick={() => setEditing("new")}>
                <Plus size={18} weight="bold" /> Criar caderno
              </button>
            }
          />
        )}

        {notebooks && notebooks.length > 0 && (
          <ul className="nb-grid">
            {notebooks.map((notebook) => (
              <li key={notebook.id} className="nb-card" data-color={notebook.color}>
                <Link to={`/notebook/${notebook.id}`} className="nb-card__link">
                  <span className="nb-card__cover">
                    <NotebookCoverArt color={notebook.color} cover={notebook.cover} />
                    <span className="nb-label">
                      <span className="nb-label__title">{notebook.title}</span>
                    </span>
                  </span>
                  <span className="nb-card__meta">
                    <span>{plural(notebook.noteCount, "anotação", "anotações")}</span>
                    <span>{formatUpdated(notebook.updatedAt)}</span>
                  </span>
                </Link>
                <span className="nb-card__actions">
                  <IconButton size="sm" label={`Editar ${notebook.title}`} onClick={() => setEditing(notebook)}>
                    <PencilSimple size={16} />
                  </IconButton>
                  <IconButton size="sm" label={`Excluir ${notebook.title}`} onClick={() => void remove(notebook)}>
                    <Trash size={16} />
                  </IconButton>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <NotebookFormModal
        target={editing}
        onClose={() => setEditing(null)}
        onSaved={(saved, isNew) => {
          setEditing(null);
          if (isNew) navigate(`/notebook/${saved.id}`);
        }}
      />
    </AppShell>
  );
}

export function NotebookFormModal({
  target,
  onClose,
  onSaved,
}: {
  target: Notebook | "new" | null;
  onClose: () => void;
  onSaved: (notebook: Notebook, isNew: boolean) => void;
}) {
  const titleId = useId();
  const [form, setForm] = useState<NotebookInput>(EMPTY);
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const targetKey = target === null ? null : target === "new" ? "new" : target.id;
  const [lastKey, setLastKey] = useState(targetKey);
  const toast = useToast();

  if (targetKey !== lastKey) {
    setLastKey(targetKey);
    if (target) {
      setForm(target === "new" ? EMPTY : { title: target.title, color: target.color, cover: target.cover });
      setError(null);
    }
  }

  const isNew = target === "new";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!target) return;
    setSaving(true);
    setError(null);
    try {
      const saved = isNew ? await notebooksApi.create(form) : await notebooksApi.update(target.id, form);
      toast.success(isNew ? "Caderno criado" : "Caderno atualizado");
      onSaved(saved, isNew);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={target !== null} onClose={onClose} labelledBy={titleId} size="lg">
      <form className="nb-form" onSubmit={submit}>
        <header className="nb-form__head">
          <h2 id={titleId}>{isNew ? "Novo caderno" : "Editar caderno"}</h2>
          <IconButton size="sm" label="Fechar" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </header>

        <div className="nb-form__body scroll-area">
          <div className="nb-form__preview" data-color={form.color}>
            <NotebookCoverArt color={form.color} cover={form.cover} />
            <span className="nb-label">
              <span className="nb-label__title">{form.title.trim() || "Sem título"}</span>
            </span>
          </div>

          <div className="nb-form__fields">
            <label className="field">
              <span className="field__label">Título</span>
              <input
                className="input"
                value={form.title}
                maxLength={120}
                required
                data-autofocus
                placeholder="Ex.: Cálculo I, ideias soltas…"
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </label>

            <fieldset className="field nb-form__group">
              <legend className="field__label">Cor</legend>
              <div className="nb-swatches" role="radiogroup" aria-label="Cor do caderno">
                {NOTEBOOK_COLORS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    role="radio"
                    aria-checked={form.color === c.key}
                    aria-label={c.label}
                    title={c.label}
                    className="nb-swatch"
                    data-color={c.key}
                    onClick={() => setForm((f) => ({ ...f, color: c.key }))}
                  />
                ))}
              </div>
            </fieldset>

            <fieldset className="field nb-form__group">
              <legend className="field__label">Capa</legend>
              <div className="nb-covers" role="radiogroup" aria-label="Capa do caderno">
                {NOTEBOOK_COVERS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    role="radio"
                    aria-checked={form.cover === c.key}
                    className="nb-cover-option"
                    onClick={() => setForm((f) => ({ ...f, cover: c.key }))}
                  >
                    <NotebookCoverArt color={form.color} cover={c.key} />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            {error !== null && <FormErrors error={error} />}
          </div>
        </div>

        <footer className="nb-form__foot">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn--primary" disabled={saving || !form.title.trim()}>
            {saving ? "Salvando…" : isNew ? "Criar caderno" : "Salvar"}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
