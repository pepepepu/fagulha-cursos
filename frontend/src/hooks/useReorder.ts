import { useRef, useState } from "react";
import { moveItem } from "../lib/order";
import { useToast } from "../toast/ToastContext";

export function useReorder<T extends { id: string }>(
  items: T[] | null,
  save: (ids: string[]) => Promise<unknown>,
) {
  const toast = useToast();
  const [draft, setDraft] = useState<T[] | null>(null);
  const [source, setSource] = useState(items);
  const queued = useRef<string[] | null>(null);
  const saving = useRef(false);

  if (items !== source) {
    setSource(items);
    if (!saving.current) setDraft(null);
  }

  const ordered = draft ?? items;

  const move = async (index: number, delta: number) => {
    if (!ordered) return;
    const next = moveItem(ordered, index, delta);
    setDraft(next);
    queued.current = next.map((item) => item.id);
    if (saving.current) return;
    saving.current = true;
    try {
      while (queued.current) {
        const ids: string[] = queued.current;
        queued.current = null;
        await save(ids);
      }
    } catch (error) {
      queued.current = null;
      setDraft(null);
      toast.error(error);
    } finally {
      saving.current = false;
    }
  };

  return { ordered, move };
}
