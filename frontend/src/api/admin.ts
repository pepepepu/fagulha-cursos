import type { Role, User } from "./auth";
import { api } from "./client";

export type AdminCategory = {
  id: string;
  slug: string;
  name: string;
  icon: string | null;
  color: string | null;
  usage?: number;
};

export type ContainerKind = "formations" | "modules" | "courses";

export type ChildRef = {
  id: string;
  title: string;
  isPublished: boolean;
  isArchived: boolean;
  childCount?: number;
  updatedAt?: string;
};

export type AdminContainer = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  isPublished: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  categories: AdminCategory[];
  childCount: number;
};

export type AdminContainerDetail = AdminContainer & {
  children: ChildRef[];
  usedIn?: { id: string; title: string }[];
};

type ContainerInput = {
  title?: string;
  slug?: string;
  description?: string | null;
  categoryIds?: string[];
  isPublished?: boolean;
  isArchived?: boolean;
};

export type AdminLesson = {
  id: string;
  courseId: string;
  course: { id: string; title: string };
  title: string;
  slug: string;
  contentMd: string;
  orderIndex: number;
  isArchived: boolean;
  updatedAt: string;
};

const CHILDREN_PATH: Record<ContainerKind, string> = {
  formations: "modules",
  modules: "courses",
  courses: "lessons/order",
};

export const adminApi = {
  list: (kind: ContainerKind) => api<{ items: AdminContainer[] }>(`/admin/${kind}`),
  get: (kind: ContainerKind, id: string) => api<AdminContainerDetail>(`/admin/${kind}/${id}`),
  create: (kind: ContainerKind, input: ContainerInput) =>
    api<AdminContainerDetail>(`/admin/${kind}`, { method: "POST", body: input }),
  update: (kind: ContainerKind, id: string, input: ContainerInput) =>
    api<AdminContainerDetail>(`/admin/${kind}/${id}`, { method: "PATCH", body: input }),
  remove: (kind: ContainerKind, id: string) => api<void>(`/admin/${kind}/${id}`, { method: "DELETE" }),
  setChildren: (kind: ContainerKind, id: string, ids: string[]) =>
    api<AdminContainerDetail>(`/admin/${kind}/${id}/${CHILDREN_PATH[kind]}`, { method: "PUT", body: { ids } }),

  lesson: {
    get: (id: string) => api<AdminLesson>(`/admin/lessons/${id}`),
    create: (input: { courseId: string; title: string; contentMd: string }) =>
      api<AdminLesson>("/admin/lessons", { method: "POST", body: input }),
    update: (id: string, input: { title?: string; contentMd?: string; isArchived?: boolean }) =>
      api<AdminLesson>(`/admin/lessons/${id}`, { method: "PATCH", body: input }),
    remove: (id: string) => api<void>(`/admin/lessons/${id}`, { method: "DELETE" }),
  },

  categories: {
    list: () => api<{ items: AdminCategory[] }>("/admin/categories"),
    create: (input: { name: string; icon: string | null; color: string | null }) =>
      api<AdminCategory>("/admin/categories", { method: "POST", body: input }),
    update: (id: string, input: { name?: string; icon?: string | null; color?: string | null }) =>
      api<AdminCategory>(`/admin/categories/${id}`, { method: "PATCH", body: input }),
    remove: (id: string) => api<void>(`/admin/categories/${id}`, { method: "DELETE" }),
  },

  users: {
    list: () => api<{ users: User[] }>("/users"),
    setRole: (id: string, role: Role) => api<{ user: User }>(`/users/${id}/role`, { method: "PATCH", body: { role } }),
  },
};
