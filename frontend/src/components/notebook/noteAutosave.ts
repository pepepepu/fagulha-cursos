import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { isRetryableError } from "../../api/client";
import { notebooksApi, type Note, type NotePatch } from "../../api/notebooks";
import { createAutosave, type Autosave } from "../../lib/autosave";
import { readStorage, removeStorage, writeStorage } from "../../lib/storage";

type NoteDraft = { patch: NotePatch; baseUpdatedAt: string; savedAt: string };

const sessions = new Map<string, Autosave<NotePatch>>();
const draftKey = (noteId: string) => `elux:note-draft:${noteId}`;

export function pendingDraft(note: Note, draft: NoteDraft | null): NotePatch | null {
  if (!draft?.patch) return null;
  const isCurrent = draft.baseUpdatedAt === note.updatedAt || draft.savedAt >= note.updatedAt;
  const { title, contentMd } = draft.patch;
  const differs =
    (title !== undefined && title !== note.title) || (contentMd !== undefined && contentMd !== note.contentMd);
  return isCurrent && differs ? draft.patch : null;
}

function startSession(note: Note) {
  let baseUpdatedAt = note.updatedAt;
  const session = createAutosave<NotePatch>({
    save: async (patch) => {
      baseUpdatedAt = (await notebooksApi.updateNote(note.id, patch)).updatedAt;
    },
    canRetry: isRetryableError,
    onPending: (patch) => {
      if (!patch) return removeStorage(draftKey(note.id));
      const draft: NoteDraft = { patch, baseUpdatedAt, savedAt: new Date().toISOString() };
      writeStorage(draftKey(note.id), draft);
    },
  });
  sessions.set(note.id, session);
  return session;
}

export async function openNote(noteId: string): Promise<{ note: Note; recovered: NotePatch | null }> {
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
  await session?.discard();
  sessions.delete(noteId);
  removeStorage(draftKey(noteId));
}

export function useNoteAutosave(note: Note, recovered: NotePatch | null) {
  const [session] = useState(() => sessions.get(note.id) ?? startSession(note));
  const state = useSyncExternalStore(session.subscribe, session.getState);

  useEffect(() => {
    if (recovered) session.schedule(recovered);
  }, [session, recovered]);

  useEffect(() => {
    const flush = () => void session.flush();
    const retryWhenOnline = () => {
      if (session.getUnsaved()) flush();
    };
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      flush();
      if (session.getState() === "error") event.preventDefault();
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("online", retryWhenOnline);
    window.addEventListener("beforeunload", warnBeforeLeaving);
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("online", retryWhenOnline);
      window.removeEventListener("beforeunload", warnBeforeLeaving);
      document.removeEventListener("visibilitychange", flushWhenHidden);
      flush();
    };
  }, [session]);

  return {
    state,
    schedule: session.schedule,
    retry: useCallback(() => void session.flush(), [session]),
  };
}
