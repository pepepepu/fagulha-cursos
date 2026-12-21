import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ApiError, isRetryableError } from "../../api/client";
import { notebooksApi, type Note, type NotePatch } from "../../api/notebooks";
import { createAutosave } from "../../lib/autosave";
import { readStorage, removeStorage, writeStorage } from "../../lib/storage";
import { fingerprint } from "../../lib/fingerprint";

type NoteContent = Pick<Note, "title" | "contentMd">;
type NoteDraft = { patch: NotePatch; baseUpdatedAt: string; sent?: string[] };
type NoteApi = Pick<typeof notebooksApi, "getNote" | "updateNote">;

export type OpenedNote = { note: Note; recovered: NoteDraft | null };
type NoteSession = ReturnType<typeof createNoteSession>;

const SENT_LIMIT = 20;

const sessions = new Map<string, NoteSession>();
const draftKey = (noteId: string) => `elux:note-draft:${noteId}`;
const signatureOf = ({ title, contentMd }: NoteContent) => fingerprint(`${title}\n${contentMd}`);
const isConflictError = (error: unknown) => error instanceof ApiError && error.code === "NOTE_CHANGED";

export function pendingDraft(note: NoteContent, draft: NoteDraft | null): NoteDraft | null {
  if (!draft?.patch) return null;
  return signatureOf({ ...note, ...draft.patch }) === signatureOf(note) ? null : draft;
}

export function createNoteSession({ note, recovered }: OpenedNote, api: NoteApi = notebooksApi) {
  let baseUpdatedAt = recovered?.baseUpdatedAt ?? note.updatedAt;
  let known: NoteContent = { title: note.title, contentMd: note.contentMd };
  let sent = recovered?.sent ?? [];
  let conflict: unknown = null;

  const save = async (patch: NotePatch): Promise<void> => {
    if (conflict) throw conflict;
    const next = { ...known, ...patch };
    sent = [...sent, signatureOf(next)].slice(-SENT_LIMIT);
    try {
      baseUpdatedAt = (await api.updateNote(note.id, { ...patch, baseUpdatedAt })).updatedAt;
      known = next;
      sent = [];
    } catch (error) {
      if (!isConflictError(error)) throw error;
      const latest = await api.getNote(note.id);
      if (!sent.includes(signatureOf(latest))) {
        conflict = error;
        throw error;
      }
      baseUpdatedAt = latest.updatedAt;
      known = { title: latest.title, contentMd: latest.contentMd };
      sent = [];
      await save(patch);
    }
  };

  const autosave = createAutosave<NotePatch>({
    save,
    canRetry: isRetryableError,
    onPending: (patch) => {
      if (!patch) return removeStorage(draftKey(note.id));
      const draft: NoteDraft = { patch, baseUpdatedAt, sent };
      writeStorage(draftKey(note.id), draft);
    },
  });

  return {
    ...autosave,
    hasConflict: () => conflict !== null,
    async findNewer(): Promise<Note | null> {
      const isBusy = () => conflict !== null || autosave.getUnsaved() !== null;
      if (isBusy()) return null;
      const latest = await api.getNote(note.id).catch(() => null);
      return latest && !isBusy() && latest.updatedAt > baseUpdatedAt ? latest : null;
    },
    async overwrite(content: NoteContent) {
      const latest = await api.getNote(note.id);
      baseUpdatedAt = latest.updatedAt;
      known = { title: latest.title, contentMd: latest.contentMd };
      sent = [];
      conflict = null;
      autosave.schedule(content);
      await autosave.flush();
    },
  };
}

export async function openNote(noteId: string): Promise<OpenedNote> {
  await sessions.get(noteId)?.flush();
  sessions.delete(noteId);
  const note = await notebooksApi.getNote(noteId);
  const recovered = pendingDraft(note, readStorage<NoteDraft | null>(draftKey(noteId), null));
  if (!recovered) removeStorage(draftKey(noteId));
  return { note, recovered };
}

export async function deleteNote(noteId: string) {
  const session = sessions.get(noteId);
  await session?.flush();
  await notebooksApi.removeNote(noteId);
  await closeSession(noteId);
}

async function closeSession(noteId: string) {
  await sessions.get(noteId)?.discard();
  sessions.delete(noteId);
  removeStorage(draftKey(noteId));
}

function sessionOf(opened: OpenedNote) {
  const existing = sessions.get(opened.note.id);
  if (existing) return existing;
  const session = createNoteSession(opened);
  sessions.set(opened.note.id, session);
  return session;
}

export function useNoteAutosave(opened: OpenedNote, onReplace: (opened: OpenedNote) => void) {
  const [session] = useState(() => sessionOf(opened));
  const state = useSyncExternalStore(session.subscribe, session.getState);
  const noteId = opened.note.id;
  const recovered = opened.recovered;
  const replace = useRef(onReplace);
  replace.current = onReplace;

  useEffect(() => {
    if (recovered) session.schedule(recovered.patch);
  }, [session, recovered]);

  useEffect(() => {
    const flush = () => void session.flush();
    const retryWhenOnline = () => {
      if (session.getUnsaved()) flush();
    };
    const refresh = async () => {
      const newer = await session.findNewer();
      if (!newer || sessions.get(noteId) !== session) return;
      await closeSession(noteId);
      replace.current({ note: newer, recovered: null });
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    const onFocus = () => void refresh();
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      flush();
      if (session.getState() === "error") event.preventDefault();
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("online", retryWhenOnline);
    window.addEventListener("focus", onFocus);
    window.addEventListener("beforeunload", warnBeforeLeaving);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("online", retryWhenOnline);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("beforeunload", warnBeforeLeaving);
      document.removeEventListener("visibilitychange", onVisibility);
      flush();
    };
  }, [session, noteId]);

  return {
    state,
    hasConflict: session.hasConflict(),
    schedule: session.schedule,
    retry: useCallback(() => void session.flush(), [session]),
    keepMine: session.overwrite,
    loadLatest: useCallback(async () => {
      const note = await notebooksApi.getNote(noteId);
      await closeSession(noteId);
      replace.current({ note, recovered: null });
    }, [noteId]),
  };
}
