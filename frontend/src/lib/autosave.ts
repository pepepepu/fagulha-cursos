export type SaveState = "idle" | "saving" | "saved" | "error";

type AutosaveOptions<T extends object> = {
  save: (patch: T) => Promise<void>;
  canRetry: (error: unknown) => boolean;
  onPending?: (patch: T | null) => void;
  delay?: number;
  retryDelays?: readonly number[];
};

export type Autosave<T extends object> = ReturnType<typeof createAutosave<T>>;

export function createAutosave<T extends object>({
  save,
  canRetry,
  onPending,
  delay = 800,
  retryDelays = [3_000, 10_000, 30_000],
}: AutosaveOptions<T>) {
  const listeners = new Set<() => void>();
  let state: SaveState = "idle";
  let pending: T | null = null;
  let sending: T | null = null;
  let running: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let failures = 0;
  let isClosed = false;

  const setState = (next: SaveState) => {
    if (state === next) return;
    state = next;
    listeners.forEach((listener) => listener());
  };

  const unsaved = (): T | null => (pending || sending ? ({ ...sending, ...pending } as T) : null);

  const clearTimer = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  const startTimer = (ms: number) => {
    clearTimer();
    timer = setTimeout(() => {
      timer = null;
      void flush();
    }, ms);
  };

  const run = async () => {
    while (pending && timer === null) {
      sending = pending;
      pending = null;
      setState("saving");
      try {
        await save(sending);
        sending = null;
        failures = 0;
        if (!isClosed) onPending?.(pending);
      } catch (error) {
        pending = isClosed ? null : unsaved();
        sending = null;
        if (isClosed) return;
        setState("error");
        const retryDelay = retryDelays[failures];
        failures += 1;
        if (canRetry(error) && retryDelay !== undefined && listeners.size > 0 && timer === null) startTimer(retryDelay);
        return;
      }
    }
    if (!pending) setState("saved");
  };

  function flush(): Promise<void> {
    clearTimer();
    if (running) return running;
    if (!pending) return Promise.resolve();
    running = run().finally(() => {
      running = null;
    });
    return running;
  }

  return {
    getState: () => state,
    getUnsaved: unsaved,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    schedule(patch: T) {
      if (isClosed) return;
      pending = { ...pending, ...patch };
      failures = 0;
      onPending?.(unsaved());
      setState("saving");
      startTimer(delay);
    },
    flush,
    discard() {
      isClosed = true;
      clearTimer();
      pending = null;
      onPending?.(null);
      return running ?? Promise.resolve();
    },
  };
}
