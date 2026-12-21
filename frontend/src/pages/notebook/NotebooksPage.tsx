import { Notebook as NotebookIcon, PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { notebooksApi, type Notebook } from "../../api/notebooks";
import { FormErrors } from "../../components/FormErrors";
import { IconButton } from "../../components/IconButton";
import { NotebookCoverArt } from "../../components/notebook/NotebookCoverArt";
import { NotebookFormModal } from "../../components/notebook/NotebookFormModal";
import { PageHeader } from "../../components/PageHeader";
import { EmptyState, LoadingState } from "../../components/StateViews";
import { useConfirm } from "../../dialog/ConfirmContext";
import { useAction } from "../../hooks/useAction";
import { useQuery } from "../../hooks/useQuery";
import { AppShell } from "../../layout/AppShell";
import { formatRelative } from "../../lib/format";
import { plural } from "../../lib/plural";
import { useToast } from "../../toast/ToastContext";

export function NotebooksPage() {
  const list = useQuery("notebooks:list", () => notebooksApi.list());
  const [editing, setEditing] = useState<Notebook | "new" | null>(null);
  const navigate = useNavigate();
  const confirm = useConfirm();
  const toast = useToast();
  const notebooks = list.data?.notebooks ?? null;

  const [remove, removing] = useAction(async (notebook: Notebook) => {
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
    await notebooksApi.remove(notebook.id);
    toast.success("Caderno excluído");
  });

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
                    <span>{formatRelative(notebook.updatedAt)}</span>
                  </span>
                </Link>
                <span className="nb-card__actions">
                  <IconButton size="sm" label={`Editar ${notebook.title}`} onClick={() => setEditing(notebook)}>
                    <PencilSimple size={16} />
                  </IconButton>
                  <IconButton size="sm" label={`Excluir ${notebook.title}`} onClick={() => void remove(notebook)} disabled={removing}>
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
