import { api } from "./client";

export type FlashcardRating = "AGAIN" | "HARD" | "GOOD" | "EASY";
export type FlashcardStatus = "NEW" | "DUE" | "LEARNING" | "MASTERED";

export type AdminFlashcard = {
  id: string;
  courseId: string;
  lessonId: string | null;
  front: string;
  back: string;
  orderIndex: number;
  updatedAt: string;
  lesson: { id: string; title: string } | null;
};

export type FlashcardInput = { front: string; back: string; lessonId?: string | null };

export type StudyFlashcard = {
  id: string;
  front: string;
  back: string;
  lesson: { id: string; title: string } | null;
  status: FlashcardStatus;
  isHard: boolean;
  mastery: number;
  reviewCount: number;
  dueAt: string | null;
};

export type FlashcardSummary = { total: number; reviewed: number; due: number; hard: number; mastered: number };

const json = (body: unknown) => ({ body: JSON.stringify(body) });

export const flashcardsAdminApi = {
  list: (courseId: string) => api<{ flashcards: AdminFlashcard[] }>(`/admin/flashcards?courseId=${courseId}`),
  create: (courseId: string, input: FlashcardInput) =>
    api<AdminFlashcard>("/admin/flashcards", { method: "POST", ...json({ courseId, ...input }) }),
  bulk: (courseId: string, items: FlashcardInput[]) =>
    api<{ created: number }>("/admin/flashcards/bulk", { method: "POST", ...json({ courseId, items }) }),
  update: (id: string, input: Partial<FlashcardInput>) =>
    api<AdminFlashcard>(`/admin/flashcards/${id}`, { method: "PATCH", ...json(input) }),
  reorder: (courseId: string, ids: string[]) =>
    api<{ ok: true }>("/admin/flashcards/order", { method: "PUT", ...json({ courseId, ids }) }),
  remove: (id: string) => api<void>(`/admin/flashcards/${id}`, { method: "DELETE" }),
};

export const flashcardsLearnApi = {
  list: (courseId: string) =>
    api<{ flashcards: StudyFlashcard[]; summary: FlashcardSummary }>(`/learn/courses/${courseId}/flashcards`),
  review: (id: string, rating: FlashcardRating) =>
    api<Pick<StudyFlashcard, "id" | "status" | "isHard" | "mastery" | "reviewCount" | "dueAt">>(
      `/learn/flashcards/${id}/review`,
      { method: "POST", ...json({ rating }) },
    ),
};
