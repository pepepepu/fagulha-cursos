import { randomUUID } from "node:crypto";
import type { FastifyInstance, InjectOptions } from "fastify";
import type { Role } from "../../generated/prisma/client";
import { prisma } from "../../lib/prisma";

export type Client = Awaited<ReturnType<typeof createUser>>;

export async function createUser(app: FastifyInstance, role: Role = "STUDENT") {
  const user = await prisma.user.create({
    data: { name: "Pessoa de Teste", email: `${randomUUID()}@example.test`, passwordHash: "x", role },
  });
  const authorization = `Bearer ${app.jwt.sign({ sub: user.id, role })}`;
  const call = async (method: InjectOptions["method"], url: string, payload?: object) => {
    const response = await app.inject({ method, url, payload, headers: { authorization } });
    return { status: response.statusCode, body: response.body ? response.json() : null };
  };
  return {
    id: user.id,
    get: (url: string) => call("GET", url),
    post: (url: string, payload?: object) => call("POST", url, payload),
    put: (url: string, payload: object) => call("PUT", url, payload),
    patch: (url: string, payload: object) => call("PATCH", url, payload),
    remove: (url: string) => call("DELETE", url),
  };
}

export async function createCourse(teacher: Client, title: string, lessonCount = 1) {
  const course = (await teacher.post("/admin/courses", { title })).body;
  const lessonIds: string[] = [];
  for (let n = 1; n <= lessonCount; n += 1) {
    const lesson = await teacher.post("/admin/lessons", { courseId: course.id, title: `Aula ${n}`, contentMd: "# Oi" });
    lessonIds.push(lesson.body.id);
  }
  await teacher.patch(`/admin/courses/${course.id}`, { isPublished: true });
  return { id: course.id as string, lessonIds };
}

export async function createModule(teacher: Client, title: string, courseIds: string[]) {
  const created = await teacher.post("/admin/modules", { title, isPublished: true });
  await teacher.put(`/admin/modules/${created.body.id}/courses`, { ids: courseIds });
  return created.body.id as string;
}

export const quizInput = (overrides: object = {}) => ({
  title: "Questionário",
  isPublished: true,
  questions: [
    {
      type: "MULTIPLE_CHOICE",
      promptMd: "Quanto é 1 + 1?",
      explanationMd: "Some as unidades.",
      options: [
        { text: "2", isCorrect: true },
        { text: "3", isCorrect: false },
      ],
    },
  ],
  ...overrides,
});

export async function answerQuiz(student: Client, quizId: string, correct: boolean) {
  const quiz = (await student.get(`/learn/quizzes/${quizId}`)).body;
  const answers = quiz.questions.map((question: { id: string; options: { id: string; text: string }[] }) => ({
    questionId: question.id,
    optionId: question.options.find((option) => (option.text === "2") === correct)?.id,
  }));
  return student.post(`/learn/quizzes/${quizId}/attempts`, { answers });
}

export const completeLesson = (student: Client, lessonId: string) =>
  student.post(`/learn/lessons/${lessonId}/complete`);
