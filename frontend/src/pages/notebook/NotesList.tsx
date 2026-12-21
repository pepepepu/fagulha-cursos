import { ArrowsDownUp, PencilSimple, Plus } from "@phosphor-icons/react";
import { useState } from "react";
import { NavLink } from "react-router";
import { notebooksApi, type NotebookDetail } from "../../api/notebooks";
import { BackButton } from "../../components/BackButton";
import { FormErrors } from "../../components/FormErrors";
import { IconButton } from "../../components/IconButton";
import { MoveButtons } from "../../components/MoveButtons";
import { NotebookCoverArt } from "../../components/notebook/NotebookCoverArt";
import { NotebookFormModal } from "../../components/notebook/NotebookFormModal";
import { ListPane } from "../../components/ScrollPane";
import { SearchField } from "../../components/SearchField";
import { LoadingState } from "../../components/StateViews";
import { useReorder } from "../../hooks/useReorder";
import { useShell } from "../../layout/AppShell";
import { formatRelative } from "../../lib/format";

export function NotesList({
  notebookId,
  data,
  loading,
  error,
  query,
  onQuery,
  selectedId,
  creating,
  onCreate,
  onReload,
}: {
  notebookId: string;
  data: NotebookDetail | null;
  loading: boolean;
  error: unknown;
  query: string;
  onQuery: (value: string) => void;
  selectedId?: string;
  creating: boolean;
  onCreate: () => void;
  onReload: () => void;
}) {
  const { showContent } = useShell();
  const [editing, setEditing] = useState(false);
  const [arranging, setArranging] = useState(false);
  const { ordered: notes, move } = useReorder(data?.notes ?? null, (ids) => notebooksApi.reorderNotes(notebookId, ids));
  const notebook = data?.notebook;
  const isSearching = query.trim() !== "";
  const canArrange = !isSearching && (notes?.length ?? 0) > 1;

  return (
    <ListPane
      head={
        <>
          <BackButton to="/notebook" label="Cadernos" />
          {notebook && (
            <div className="nb-list-head" data-color={notebook.color}>
              <NotebookCoverArt color={notebook.color} cover={notebook.cover} className="nb-list-head__cover" />
              <h2 className="nb-list-head__title">{notebook.title}</h2>
              <IconButton label="Editar caderno" className="icon-btn--outline" onClick={() => setEditing(true)}>
                <PencilSimple size={18} />
              </IconButton>
              <IconButton label="Nova anotação" className="icon-btn--primary" onClick={onCreate} disabled={creating}>
                <Plus size={18} weight="bold" />
              </IconButton>
            </div>
          )}
          <div className="nb-list-search">
            <SearchField
              value={query}
              onChange={(value) => {
                setArranging(false);
                onQuery(value);
              }}
              placeholder="Buscar nas anotações…"
              aria-label="Buscar nas anotações"
            />
            {canArrange && (
              <IconButton
                label={arranging ? "Concluir organização" : "Organizar anotações"}
                className="icon-btn--outline"
                active={arranging}
                onClick={() => setArranging((a) => !a)}
              >
                <ArrowsDownUp size={18} />
              </IconButton>
            )}
          </div>
        </>
      }
    >
      {error !== null && !data && <FormErrors error={error} onRetry={onReload} />}
      {!data && loading && <LoadingState label="Carregando anotações…" />}
      {notes && notes.length === 0 && (
        <p className="muted nb-list-empty">{isSearching ? "Nada encontrado nesta busca." : "Nenhuma anotação ainda."}</p>
      )}
      <ul className="admin-list nb-notes">
        {(notes ?? []).map((note, index) => (
          <li key={note.id} className="nb-notes__row">
            <NavLink
              to={`/notebook/${notebookId}/${note.id}`}
              className="admin-list__item nb-notes__item"
              aria-current={note.id === selectedId ? "page" : undefined}
              onClick={showContent}
            >
              <span className="admin-list__text">
                <span className="admin-list__title">{note.title}</span>
                {note.excerpt && <span className="nb-notes__excerpt">{note.excerpt}</span>}
                <span className="admin-list__meta">{formatRelative(note.updatedAt)}</span>
              </span>
            </NavLink>
            {arranging && canArrange && (
              <span className="nb-notes__arrange">
                <MoveButtons
                  index={index}
                  total={notes?.length ?? 0}
                  onMove={(from, delta) => void move(from, delta)}
                  upLabel={`Subir ${note.title}`}
                  downLabel={`Descer ${note.title}`}
                />
              </span>
            )}
          </li>
        ))}
      </ul>

      {notebook && (
        <NotebookFormModal
          target={editing ? notebook : null}
          onClose={() => setEditing(false)}
          onSaved={() => setEditing(false)}
        />
      )}
    </ListPane>
  );
}
