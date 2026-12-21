import type { CategoryRef } from "./catalog";
import { api } from "./client";

export type CourseStatus = "COMPLETED" | "AVAILABLE" | "LOCKED";

export type EnrollmentType = "courses" | "modules" | "formations";

export type Enrollment = { isEnrolled: boolean; isDirect: boolean };

export type ProgressSummary = {
  totalCourses: number;
  completedCourses: number;
  totalLessons: number;
  completedLessons: number;
  ratio: number;
};

export type ModuleCourse = {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  categories: CategoryRef[];
  position: number;
  totalLessons: number;
  completedLessons: number;
  isCompleted: boolean;
  isUnlocked: boolean;
  isAccessible: boolean;
  status: CourseStatus;
  isEnrolled: boolean;
  nextLessonId: string | null;
};

export type LearnModule = {
  id: string;
  title: string;
  description: string | null;
  categories: CategoryRef[];
  enrollment: Enrollment;
  progress: ProgressSummary;
  courses: ModuleCourse[];
  currentCourseId: string | null;
};

export type LearnFormation = {
  id: string;
  title: string;
  description: string | null;
  categories: CategoryRef[];
  enrollment: Enrollment;
  progress: ProgressSummary;
  modules: {
    id: string;
    title: string;
    description: string | null;
    categories: CategoryRef[];
    isEnrolled: boolean;
    progress: ProgressSummary;
  }[];
};

export type LearnCourse = {
  id: string;
  title: string;
  description: string | null;
  categories: CategoryRef[];
  totalLessons: number;
  completedLessons: number;
  requiredQuizzes: number;
  passedQuizzes: number;
  isCompleted: boolean;
  enrollment: Enrollment;
  isUnlocked: boolean;
  isAccessible: boolean;
  nextLessonId: string | null;
  flashcardCount: number;
  quizCount: number;
  modules: { module: { id: string; title: string }; isUnlocked: boolean; position: number; missing: { id: string; title: string }[] }[];
  lessons: { id: string; title: string; position: number; isCompleted: boolean }[];
};

export type LearnLesson = {
  id: string;
  title: string;
  contentMd: string;
  course: { id: string; title: string };
  position: number;
  total: number;
  prevId: string | null;
  nextId: string | null;
  isCompleted: boolean;
};

export type CompletionResult = {
  lessonId: string;
  isCompleted: boolean;
  course: {
    id: string;
    totalLessons: number;
    completedLessons: number;
    requiredQuizzes: number;
    passedQuizzes: number;
    isCompleted: boolean;
  };
  nextLessonId: string | null;
};

export type DashboardCourse = {
  id: string;
  title: string;
  categories: CategoryRef[];
  totalLessons: number;
  completedLessons: number;
  isCompleted: boolean;
  isDirect: boolean;
  lastActivity: string | null;
  next: { id: string; title: string } | null;
};

export type DashboardEnrollment = {
  id: string;
  title: string;
  categories: CategoryRef[];
  progress: ProgressSummary | null;
};

export type Dashboard = {
  flashcards?: { due: number; courses: { id: string; title: string; due: number }[] };
  stats: { completedLessons: number; completedCourses: number; inProgressCourses: number; enrollments: number };
  enrollments: { formations: DashboardEnrollment[]; modules: DashboardEnrollment[]; courses: DashboardCourse[] };
  resume: {
    courseId: string;
    courseTitle: string;
    lesson: { id: string; title: string };
    completedLessons: number;
    totalLessons: number;
    isStarted: boolean;
  }[];
  inProgress: DashboardCourse[];
  notStarted: DashboardCourse[];
  completed: DashboardCourse[];
  recent: { lessonId: string; lessonTitle: string; courseId: string; courseTitle: string; completedAt: string }[];
};

export const learnApi = {
  dashboard: () => api<Dashboard>("/learn/dashboard"),
  formation: (id: string) => api<LearnFormation>(`/learn/formations/${id}`),
  module: (id: string) => api<LearnModule>(`/learn/modules/${id}`),
  course: (id: string) => api<LearnCourse>(`/learn/courses/${id}`),
  lesson: (id: string) => api<LearnLesson>(`/learn/lessons/${id}`),
  complete: (id: string) => api<CompletionResult>(`/learn/lessons/${id}/complete`, { method: "POST" }),
  uncomplete: (id: string) => api<CompletionResult>(`/learn/lessons/${id}/complete`, { method: "DELETE" }),
  enroll: (type: EnrollmentType, id: string) =>
    api<{ isEnrolled: true }>(`/learn/enrollments/${type}/${id}`, { method: "POST" }),
  unenroll: (type: EnrollmentType, id: string) =>
    api<{ isEnrolled: false }>(`/learn/enrollments/${type}/${id}`, { method: "DELETE" }),
};
