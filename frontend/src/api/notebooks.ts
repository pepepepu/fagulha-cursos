import { api } from "./client";

export type NotebookColor =
  | "ember"
  | "amber"
  | "sand"
  | "sage"
  | "teal"
  | "sky"
  | "indigo"
  | "plum"
  | "rose"
  | "graphite";

export type NotebookCover = "plain" | "dots" | "grid" | "lines" | "geometric" | "organic";

export type Notebook = {
  id: string;
  title: string;
  color: NotebookColor;
  cover: NotebookCover;
  createdAt: string;
  updatedAt: string;
  noteCount: number;
};

type NoteSummary = {
  id: string;
  title: string;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
  excerpt: string;
};

export type NotebookDetail = { notebook: Omit<Notebook, "noteCount">; notes: NoteSummary[] };

export type Note = {
  id: string;
  notebookId: string;
  title: string;
  contentMd: string;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
};

export type NotePatch = Partial<Pick<Note, "title" | "contentMd">>;

export type NotebookInput = { title: string; color: NotebookColor; cover: NotebookCover };

export const notebooksApi = {
  list: () => api<{ notebooks: Notebook[] }>("/notebooks"),
  create: (input: NotebookInput) => api<Notebook>("/notebooks", { method: "POST", body: input }),
  update: (id: string, input: Partial<NotebookInput>) =>
    api<Notebook>(`/notebooks/${id}`, { method: "PATCH", body: input }),
  remove: (id: string) => api<void>(`/notebooks/${id}`, { method: "DELETE" }),
  get: (id: string, q?: string) =>
    api<NotebookDetail>(`/notebooks/${id}${q ? `?q=${encodeURIComponent(q)}` : ""}`),
  createNote: (notebookId: string) =>
    api<Note>(`/notebooks/${notebookId}/notes`, { method: "POST", body: {} }),
  reorderNotes: (notebookId: string, ids: string[]) =>
    api<{ ok: true }>(`/notebooks/${notebookId}/notes/order`, { method: "PUT", body: { ids } }),
  getNote: (id: string) => api<Note>(`/notebooks/notes/${id}`),
  updateNote: (id: string, input: NotePatch & { baseUpdatedAt: string }) =>
    api<Note>(`/notebooks/notes/${id}`, { method: "PATCH", body: input, keepalive: true }),
  removeNote: (id: string) => api<void>(`/notebooks/notes/${id}`, { method: "DELETE" }),
};
