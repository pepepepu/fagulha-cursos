import { api } from "./client";

export type Role = "STUDENT" | "TEACHER";

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
};

type AuthResponse = { token: string; user: User };

export type RegisterInput = { name: string; email: string; password: string };
export type LoginInput = { email: string; password: string };

export const authApi = {
  register: (input: RegisterInput) =>
    api<AuthResponse>("/auth/register", { method: "POST", body: input }),

  login: (input: LoginInput) =>
    api<AuthResponse>("/auth/login", { method: "POST", body: input }),

  me: () => api<{ user: User }>("/auth/me"),
};
