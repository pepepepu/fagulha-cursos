import { notifyMutation } from "../lib/queryCache";

const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:3333").replace(/\/+$/, "");

if (import.meta.env.PROD && !import.meta.env.VITE_API_URL) {
  console.error("[fagulha] VITE_API_URL não foi definida no build: a API vai apontar para localhost.");
}
export const TOKEN_KEY = "auth_token";

export const UNAUTHORIZED_EVENT = "elux:unauthorized";
export const FORBIDDEN_EVENT = "elux:forbidden";

export const tokenStorage = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (token: string) => {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
    }
  },
};

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly issues?: { path: string; message: string }[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const isNotFoundError = (error: unknown): error is ApiError =>
  error instanceof ApiError &&
  (error.status === 404 || (error.status === 400 && (error.issues ?? []).some((issue) => issue.path === "id")));

export const isUnauthorizedError = (error: unknown): error is ApiError =>
  error instanceof ApiError && error.status === 401;

export const isRetryableError = (error: unknown) => !(error instanceof ApiError) || error.status >= 500;

type ApiOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  keepalive?: boolean;
};

const KEEPALIVE_LIMIT = 60_000;
const TEACHER_PATHS = /^\/(admin|users)\b/;

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const result = await request<T>(path, options);
  if ((options.method ?? "GET") !== "GET") notifyMutation(path);
  return result;
}

async function request<T>(path: string, { method = "GET", body: payload, keepalive = false }: ApiOptions): Promise<T> {
  const headers = new Headers();
  const content = payload === undefined ? undefined : JSON.stringify(payload);
  if (content !== undefined) headers.set("Content-Type", "application/json");

  const token = tokenStorage.get();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: content,
    keepalive: keepalive && new Blob([content ?? ""]).size < KEEPALIVE_LIMIT,
  });

  if (response.status === 204) return undefined as T;

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && token && tokenStorage.get() === token) {
      tokenStorage.clear();
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    if (response.status === 403 && TEACHER_PATHS.test(path)) window.dispatchEvent(new Event(FORBIDDEN_EVENT));
    throw new ApiError(body?.message ?? `Erro ${response.status}`, response.status, body?.error, body?.issues);
  }

  return body as T;
}
