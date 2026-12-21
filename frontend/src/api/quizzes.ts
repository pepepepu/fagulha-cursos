import { api } from "./client";

export type QuizQuestionType = "MULTIPLE_CHOICE" | "TRUE_FALSE";
export type QuizStatus = "PENDING" | "PASSED" | "RETRY";

export type QuizSettings = {
  title: string;
  description: string | null;
  isRequired: boolean;
  passPercent: number;
  shuffleQuestions: boolean;
  isPublished: boolean;
  lessonId: string | null;
};

export type QuizQuestionInput = {
  type: QuizQuestionType;
  promptMd: string;
  explanationMd: string | null;
  options: { text: string; isCorrect: boolean }[];
};

export type QuizInput = QuizSettings & { questions: QuizQuestionInput[] };

export type AdminQuizSummary = QuizSettings & {
  id: string;
  courseId: string;
  orderIndex: number;
  updatedAt: string;
  lesson: { id: string; title: string } | null;
  questionCount: number;
  attemptCount: number;
};

export type AdminQuiz = QuizSettings & {
  id: string;
  courseId: string;
  questions: (QuizQuestionInput & { id: string; options: { id: string; text: string; isCorrect: boolean }[] })[];
};

export type QuizAttemptSummary = {
  id: string;
  scorePercent: number;
  correctCount: number;
  totalCount: number;
  passed: boolean;
  createdAt: string;
};

export type LearnQuizSummary = {
  id: string;
  title: string;
  description: string | null;
  isRequired: boolean;
  passPercent: number;
  lesson: { id: string; title: string } | null;
  questionCount: number;
  status: QuizStatus;
  bestScore: number | null;
  attempts: QuizAttemptSummary[];
};

export type LearnQuiz = {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  isRequired: boolean;
  passPercent: number;
  questions: { id: string; type: QuizQuestionType; promptMd: string; options: { id: string; text: string }[] }[];
};

export type QuizResult = {
  attempt: QuizAttemptSummary;
  passPercent: number;
  course: {
    id: string;
    totalLessons: number;
    completedLessons: number;
    requiredQuizzes: number;
    passedQuizzes: number;
    isCompleted: boolean;
  };
  review: {
    id: string;
    type: QuizQuestionType;
    promptMd: string;
    explanationMd: string | null;
    options: { id: string; text: string; isCorrect: boolean }[];
    selectedOptionId: string | null;
    isCorrect: boolean;
  }[];
};

const json = (body: unknown) => ({ body: JSON.stringify(body) });

export const quizzesAdminApi = {
  list: (courseId: string) => api<{ quizzes: AdminQuizSummary[] }>(`/admin/quizzes?courseId=${courseId}`),
  get: (id: string) => api<AdminQuiz>(`/admin/quizzes/${id}`),
  create: (courseId: string, input: QuizInput) =>
    api<AdminQuiz>("/admin/quizzes", { method: "POST", ...json({ courseId, ...input }) }),
  replace: (id: string, input: QuizInput) => api<AdminQuiz>(`/admin/quizzes/${id}`, { method: "PUT", ...json(input) }),
  patch: (id: string, input: Partial<QuizSettings>) =>
    api<AdminQuizSummary>(`/admin/quizzes/${id}`, { method: "PATCH", ...json(input) }),
  bulk: (courseId: string, items: QuizInput[]) =>
    api<{ created: number; questions: number }>("/admin/quizzes/bulk", { method: "POST", ...json({ courseId, items }) }),
  remove: (id: string) => api<void>(`/admin/quizzes/${id}`, { method: "DELETE" }),
};

export const quizzesLearnApi = {
  list: (courseId: string) => api<{ quizzes: LearnQuizSummary[] }>(`/learn/courses/${courseId}/quizzes`),
  get: (id: string) => api<LearnQuiz>(`/learn/quizzes/${id}`),
  submit: (id: string, answers: { questionId: string; optionId: string }[]) =>
    api<QuizResult>(`/learn/quizzes/${id}/attempts`, { method: "POST", ...json({ answers }) }),
};
