import { TooManyRequestsError } from "./errors";

type Window = { count: number; resetAt: number };

const SWEEP_SIZE = 10_000;

export function createAttemptLimiter({
  limit,
  windowMs,
  now = Date.now,
}: {
  limit: number;
  windowMs: number;
  now?: () => number;
}) {
  const windows = new Map<string, Window>();

  const current = (key: string) => {
    const window = windows.get(key);
    if (window && window.resetAt > now()) return window;
    windows.delete(key);
    return null;
  };

  const sweep = () => {
    if (windows.size < SWEEP_SIZE) return;
    for (const key of [...windows.keys()]) current(key);
  };

  return {
    assertAllowed(key: string) {
      const window = current(key);
      if (window && window.count >= limit) throw new TooManyRequestsError(Math.ceil((window.resetAt - now()) / 1000));
    },
    add(key: string) {
      const window = current(key);
      if (window) {
        window.count += 1;
        return;
      }
      sweep();
      windows.set(key, { count: 1, resetAt: now() + windowMs });
    },
    refund(key: string) {
      const window = current(key);
      if (window) window.count = Math.max(0, window.count - 1);
    },
    clear: (key: string) => void windows.delete(key),
  };
}
