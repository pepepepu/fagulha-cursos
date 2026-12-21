const STALE_MS = 10 * 60_000;

type Listener = () => void;

type Entry = {
  data: unknown;
  hasData: boolean;
  error: unknown;
  updatedAt: number;
  gen: number;
  stale: boolean;
  promise: Promise<unknown> | null;
  promiseGen: number;
  loader: (() => Promise<unknown>) | null;
  listeners: Set<Listener>;
};

const entries = new Map<string, Entry>();
let session = 0;

export function getEntry(key: string): Entry {
  let entry = entries.get(key);
  if (!entry) {
    entry = {
      data: undefined,
      hasData: false,
      error: null,
      updatedAt: 0,
      gen: 0,
      stale: false,
      promise: null,
      promiseGen: -1,
      loader: null,
      listeners: new Set(),
    };
    entries.set(key, entry);
  }
  return entry;
}

const notify = (entry: Entry) => entry.listeners.forEach((listener) => listener());

export const needsFetch = (entry: Entry) =>
  !entry.promise && (!entry.hasData || entry.stale || Date.now() - entry.updatedAt > STALE_MS);

export function fetchQuery<T>(key: string, loader: () => Promise<T>, force = false): Promise<T> {
  const entry = getEntry(key);
  entry.loader = loader;
  if (entry.promise && entry.promiseGen === entry.gen) return entry.promise as Promise<T>;
  if (!force && entry.hasData && !needsFetch(entry)) return Promise.resolve(entry.data as T);

  const gen = entry.gen;
  const startedIn = session;
  const isCurrent = () => entries.get(key) === entry && entry.gen === gen && session === startedIn;

  entry.error = null;
  const promise: Promise<T> = loader().then(
    (data) => {
      if (isCurrent()) {
        entry.data = data;
        entry.hasData = true;
        entry.stale = false;
        entry.updatedAt = Date.now();
      }
      return data;
    },
    (error: unknown) => {
      if (isCurrent()) entry.error = error;
      throw error;
    },
  );
  entry.promise = promise;
  entry.promiseGen = gen;
  const settle = () => {
    if (entry.promise === promise) entry.promise = null;
    notify(entry);
  };
  promise.then(settle, settle);
  notify(entry);
  return promise;
}

export function setQueryData<T>(key: string, data: T) {
  const entry = getEntry(key);
  entry.data = data;
  entry.hasData = true;
  entry.stale = false;
  entry.error = null;
  entry.updatedAt = Date.now();
  notify(entry);
}

export function updateQueryData<T>(key: string, update: (current: T) => T) {
  const entry = getEntry(key);
  if (entry.hasData) setQueryData(key, update(entry.data as T));
}

export function invalidateQueries(...prefixes: string[]) {
  for (const [key, entry] of entries) {
    if (!prefixes.some((prefix) => key.startsWith(prefix))) continue;
    entry.gen += 1;
    entry.stale = true;
    entry.promise = null;
    if (entry.listeners.size === 0) {
      entries.delete(key);
    } else if (entry.loader) {
      fetchQuery(key, entry.loader).catch(() => {});
    }
  }
}

export function clearQueries() {
  session += 1;
  entries.clear();
}

export function notifyMutation(path: string) {
  if (path.startsWith("/auth")) return;
  if (path.startsWith("/notebooks")) {
    invalidateQueries("notebooks");
    return;
  }
  if (path.startsWith("/admin") || path.startsWith("/users")) {
    invalidateQueries("admin:", "catalog", "learn:");
    return;
  }
  if (path.startsWith("/learn/enrollments")) {
    invalidateQueries("learn:", "catalog");
    return;
  }
  if (path.startsWith("/learn/flashcards")) return;
  if (path.startsWith("/learn")) {
    invalidateQueries("learn:dashboard", "learn:formation", "learn:module", "learn:course", "learn:quizzes");
  }
}
