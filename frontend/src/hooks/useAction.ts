import { useCallback, useRef, useState } from "react";
import { useToast } from "../toast/ToastContext";

export function useAction<Args extends unknown[]>(
  action: (...args: Args) => Promise<unknown>,
  onError?: (error: unknown) => void,
) {
  const toast = useToast();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const latest = useRef({ action, onError });
  latest.current = { action, onError };

  const run = useCallback(
    async (...args: Args) => {
      if (running.current) return false;
      running.current = true;
      setBusy(true);
      try {
        await latest.current.action(...args);
        return true;
      } catch (error) {
        (latest.current.onError ?? toast.error)(error);
        return false;
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
    [toast],
  );

  return [run, busy] as const;
}
