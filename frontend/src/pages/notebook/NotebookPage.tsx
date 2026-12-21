import { ArrowDown, ArrowUp, ArrowsDownUp, Notepad, PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { NavLink, useNavigate, useParams } from "react-router";
import { notebooksApi, type Note, type NoteSummary } from "../../api/notebooks";
import { BackButton } from "../../components/BackButton";
import { FormErrors } from "../../components/FormErrors";
import { IconButton } from "../../components/IconButton";
import { NoteEditor } from "../../components/notebook/NoteEditor";
import { NotebookCoverArt } from "../../components/notebook/NotebookCoverArt";
import { ListPane } from "../../components/ScrollPane";
import { SearchField } from "../../components/SearchField";
import { EmptyState, LoadingState } from "../../components/StateViews";
import { useConfirm } from "../../dialog/ConfirmContext";
import { useQuery } from "../../hooks/useQuery";
import { AppShell, useShell } from "../../layout/AppShell";
import { useToast } from "../../toast/ToastContext";
import { NotebookFormModal, formatUpdated } from "./NotebooksPage";

function useDebounced(value: string, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function NotebookPage() {
  const { id = "", noteId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [query, setQuery] = useState("");
  const q = useDebounced(query.trim());
  const detail = useQuery(`notebooks:detail:${id}:${q}`, () => notebooksApi.get(id, q || undefined));

  const createNote = async () => {
    try {
      const note = await notebooksApi.createNote(id);
      setQuery("");
      navigate(`/notebook/${id}/${note.id}`);
    } catch (err) {
      toast.error(err);
    }
  };

  const removeNote = async (note: Pick<Note, "id" | "title">) => {
    const ok = await confirm({
      title: `Excluir "${note.title}"?`,
      description: "A anotação será apagada e não dá para desfazer.",
      confirmLabel: "Excluir anotação",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await notebooksApi.removeNote(note.id);
      toast.success("Anotação excluída");
      navigate(`/notebook/${id}`, { replace: true });
    } catch (err) {
      toast.error(err);
    }
  };

  const isEmpty = detail.data !== null && !query.trim() && detail.data.notes.length === 0;

  return (
    <AppShell
      key={id}
      initialMobilePane={noteId ? "content" : "list"}
      listScroll="content"
      studyTools={Boolean(noteId)}
      list={
        <NotesList
          notebookId={id}
          data={detail.data}
          loading={detail.loading}
          error={detail.error}
          query={query}
          onQuery={setQuery}
          selectedId={noteId}
          onCreate={() => void createNote()}
          onReload={() => void detail.reload()}
        />
      }
    >
      {noteId ? (
        <NoteLoader
          key={noteId}
          noteId={noteId}
          onRenamed={() => void detail.reload()}
          onDelete={(note) => void removeNote(note)}
        />
      ) : (
        <div className="page page--fill">
          {detail.data &&
            (isEmpty ? (
              <EmptyState
                icon={Notepad}
                title="Caderno vazio"
                description="Crie a primeira anotação deste caderno."
                action={
                  <button type="button" className="btn btn--primary" onClick={() => void createNote()}>
                    <Plus size={18} weight="bold" /> Nova anotação
                  </button>
                }
              />
            ) : (
              <EmptyState
                icon={Notepad}
                title="Escolha uma anotação"
                description="Abra uma da lista ao lado ou clique no + para criar outra."
              />
            ))}
        </div>
      )}
    </AppShell>
  );
}

function NoteLoader({
  noteId,
  onRenamed,
  onDelete,
}: {
  noteId: string;
  onRenamed: () => void;
  onDelete: (note: Note) => void;
}) {
  const [note, setNote] = useState<Note | null>(null);
  const [error, setError] = useState<unknown>(null);
  const { showList } = useShell();

  useEffect(() => {
    let active = true;
    notebooksApi
      .getNote(noteId)
      .then((data) => active && setNote(data))
      .catch((err) => active && setError(err));
    return () => {
      active = false;
    };
  }, [noteId]);

  if (error !== null) return <FormErrors error={error} />;
  if (!note) return <LoadingState label="Abrindo anotação…" />;

  return (
    <div className="page note-page">
      <div className="page-topbar">
        <button type="button" className="btn btn--ghost mobile-only" onClick={showList}>
          <Notepad size={18} /> Ver anotações
        </button>
      </div>
      <NoteEditor
        note={note}
        onRenamed={onRenamed}
        actions={
          <IconButton size="sm" label="Excluir anotação" onClick={() => onDelete(note)}>
            <Trash size={16} />
          </IconButton>
        }
      />
    </div>
  );
}

function NotesList({
  notebookId,
  data,
  loading,
  error,
  query,
  onQuery,
  selectedId,
  onCreate,
  onReload,
}: {
  notebookId: string;
  data: Awaited<ReturnType<typeof notebooksApi.get>> | null;
  loading: boolean;
  error: unknown;
  query: string;
  onQuery: (value: string) => void;
  selectedId?: string;
  onCreate: () => void;
  onReload: () => void;
}) {
  const { showContent } = useShell();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [arranging, setArranging] = useState(false);
  const [order, setOrder] = useState<NoteSummary[] | null>(null);
  const notebook = data?.notebook;
  const notes = order ?? data?.notes ?? null;

  useEffect(() => setOrder(null), [data]);

  const move = async (index: number, delta: number) => {
    if (!notes) return;
    const next = [...notes];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(index + delta, 0, item);
    setOrder(next);
    try {
      await notebooksApi.reorderNotes(notebookId, next.map((n) => n.id));
    } catch (err) {
      toast.error(err);
      setOrder(null);
    }
  };

  const canArrange = !query.trim() && (notes?.length ?? 0) > 1;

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
              <IconButton label="Nova anotação" className="icon-btn--primary" onClick={onCreate}>
                <Plus size={18} weight="bold" />
              </IconButton>
            </div>
          )}
          <div className="nb-list-search">
            <SearchField
              value={query}
              onChange={(value) => {
                setOrder(null);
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
        <p className="muted nb-list-empty">{query.trim() ? "Nada encontrado nesta busca." : "Nenhuma anotação ainda."}</p>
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
                <span className="admin-list__meta">{formatUpdated(note.updatedAt)}</span>
              </span>
            </NavLink>
            {arranging && (
              <span className="nb-notes__arrange">
                <IconButton size="sm" label={`Subir ${note.title}`} disabled={index === 0} onClick={() => void move(index, -1)}>
                  <ArrowUp size={16} />
                </IconButton>
                <IconButton
                  size="sm"
                  label={`Descer ${note.title}`}
                  disabled={index === notes!.length - 1}
                  onClick={() => void move(index, 1)}
                >
                  <ArrowDown size={16} />
                </IconButton>
              </span>
            )}
          </li>
        ))}
      </ul>

      {notebook && (
        <NotebookFormModal
          target={editing ? { ...notebook, noteCount: data?.notes.length ?? 0 } : null}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            onReload();
          }}
        />
      )}
    </ListPane>
  );
}
