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

export type NoteSummary = {
  id: string;
  title: string;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
  excerpt: string;
};

export type Note = {
  id: string;
  notebookId: string;
  title: string;
  contentMd: string;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
};

export type NotebookInput = { title: string; color: NotebookColor; cover: NotebookCover };

const json = (body: unknown) => JSON.stringify(body);

export const notebooksApi = {
  list: () => api<{ notebooks: Notebook[] }>("/notebooks"),
  create: (input: NotebookInput) => api<Notebook>("/notebooks", { method: "POST", body: json(input) }),
  update: (id: string, input: Partial<NotebookInput>) =>
    api<Notebook>(`/notebooks/${id}`, { method: "PATCH", body: json(input) }),
  remove: (id: string) => api<void>(`/notebooks/${id}`, { method: "DELETE" }),
  get: (id: string, q?: string) =>
    api<{ notebook: Omit<Notebook, "noteCount">; notes: NoteSummary[] }>(
      `/notebooks/${id}${q ? `?q=${encodeURIComponent(q)}` : ""}`,
    ),
  createNote: (notebookId: string, title?: string) =>
    api<Note>(`/notebooks/${notebookId}/notes`, { method: "POST", body: json(title ? { title } : {}) }),
  reorderNotes: (notebookId: string, ids: string[]) =>
    api<{ ok: true }>(`/notebooks/${notebookId}/notes/order`, { method: "PUT", body: json({ ids }) }),
  getNote: (id: string) => api<Note>(`/notebooks/notes/${id}`),
  updateNote: (id: string, input: { title?: string; contentMd?: string }) =>
    api<Note>(`/notebooks/notes/${id}`, { method: "PATCH", body: json(input) }),
  removeNote: (id: string) => api<void>(`/notebooks/notes/${id}`, { method: "DELETE" }),
};
