import { Notepad, Plus, Trash } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { isNotFoundError } from "../../api/client";
import { notebooksApi, type Note } from "../../api/notebooks";
import { FormErrors } from "../../components/FormErrors";
import { IconButton } from "../../components/IconButton";
import { deleteNote, openNote, type OpenedNote } from "../../components/notebook/noteAutosave";
import { NoteEditor } from "../../components/notebook/NoteEditor";
import { EmptyState, LoadingState } from "../../components/StateViews";
import { useConfirm } from "../../dialog/ConfirmContext";
import { useAction } from "../../hooks/useAction";
import { useDebounced } from "../../hooks/useDebounced";
import { useQuery } from "../../hooks/useQuery";
import { AppShell, useShell } from "../../layout/AppShell";
import { useToast } from "../../toast/ToastContext";
import { NotFoundPage } from "../NotFoundPage";
import { NotesList } from "./NotesList";

export function NotebookPage() {
  const { id = "", noteId } = useParams();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const q = useDebounced(query.trim());
  const detail = useQuery(`notebooks:detail:${id}:${q}`, () => notebooksApi.get(id, q || undefined));

  const [createNote, creating] = useAction(async () => {
    const note = await notebooksApi.createNote(id);
    setQuery("");
    navigate(`/notebook/${id}/${note.id}`);
  });

  if (isNotFoundError(detail.error) && !detail.data)
    return (
      <NotFoundPage
        what={{ singular: "caderno", article: "o" }}
        back={{ to: "/notebook", label: "Voltar aos cadernos" }}
      />
    );

  const isEmpty = !query.trim() && detail.data?.notes.length === 0;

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
          creating={creating}
          onCreate={() => void createNote()}
          onReload={() => void detail.reload()}
        />
      }
    >
      {noteId ? (
        <NoteLoader key={noteId} notebookId={id} noteId={noteId} />
      ) : (
        <div className="page page--fill">
          {detail.data && (
            <EmptyState
              icon={Notepad}
              title={isEmpty ? "Caderno vazio" : "Escolha uma anotação"}
              description={
                isEmpty
                  ? "Crie a primeira anotação deste caderno."
                  : "Abra uma da lista ao lado ou clique no + para criar outra."
              }
              action={
                isEmpty && (
                  <button type="button" className="btn btn--primary" onClick={() => void createNote()} disabled={creating}>
                    <Plus size={18} weight="bold" /> Nova anotação
                  </button>
                )
              }
            />
          )}
        </div>
      )}
    </AppShell>
  );
}

function NoteLoader({ notebookId, noteId }: { notebookId: string; noteId: string }) {
  const [opened, setOpened] = useState<OpenedNote | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const { showList } = useShell();
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    setError(null);
    openNote(noteId)
      .then((result) => {
        if (!active) return;
        setOpened(result);
        if (result.recovered) toast.info("Recuperamos alterações que ainda não tinham sido salvas");
      })
      .catch((err) => active && setError(err));
    return () => {
      active = false;
    };
  }, [noteId, attempt, toast]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const [removeNote, removing] = useAction(async (note: Note) => {
    const ok = await confirm({
      title: `Excluir "${note.title}"?`,
      description: "A anotação será apagada e não dá para desfazer.",
      confirmLabel: "Excluir anotação",
      tone: "danger",
    });
    if (!ok) return;
    await deleteNote(note.id);
    toast.success("Anotação excluída");
    navigate(`/notebook/${notebookId}`, { replace: true });
  });

  if (isNotFoundError(error))
    return (
      <NotFoundPage
        inline
        what={{ singular: "anotação", article: "a" }}
        back={{ to: `/notebook/${notebookId}`, label: "Voltar ao caderno" }}
      />
    );
  if (error !== null) return <FormErrors error={error} onRetry={retry} />;
  if (!opened) return <LoadingState label="Abrindo anotação…" />;

  return (
    <div className="page note-page">
      <div className="page-topbar">
        <button type="button" className="btn btn--ghost mobile-only" onClick={showList}>
          <Notepad size={18} /> Ver anotações
        </button>
      </div>
      <NoteEditor
        key={opened.note.updatedAt}
        opened={opened}
        onReplace={setOpened}
        actions={
          <IconButton size="sm" label="Excluir anotação" onClick={() => void removeNote(opened.note)} disabled={removing}>
            <Trash size={16} />
          </IconButton>
        }
      />
    </div>
  );
}
