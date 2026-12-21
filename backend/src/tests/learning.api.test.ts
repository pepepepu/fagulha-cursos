import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { answerQuiz, completeLesson, createCourse, createModule, createUser, quizInput, type Client } from "./support/api";

vi.mock("../lib/prisma", async () => (await import("./support/database")).createTestDatabase());

const { buildApp } = await import("../app");

let app: FastifyInstance;
let teacher: Client;
let student: Client;

beforeAll(async () => {
  app = await buildApp();
  teacher = await createUser(app, "TEACHER");
});
beforeEach(async () => {
  student = await createUser(app);
});
afterAll(() => app.close());

const addQuiz = async (courseId: string, overrides: object = {}) =>
  (await teacher.post("/admin/quizzes", { courseId, ...quizInput(overrides) })).body.id as string;

const courseOf = async (id: string) => (await student.get(`/learn/courses/${id}`)).body;
const statusesOf = async (moduleId: string) =>
  (await student.get(`/learn/modules/${moduleId}`)).body.courses.map((c: { status: string }) => c.status);

describe("conclusão do curso", () => {
  it("curso sem questionário ou com questionário opcional conclui só com as aulas", async () => {
    const course = await createCourse(teacher, "Sem obrigatório", 2);
    await addQuiz(course.id, { isRequired: false });
    await student.post(`/learn/enrollments/courses/${course.id}`);
    await completeLesson(student, course.lessonIds[0]!);
    const last = await completeLesson(student, course.lessonIds[1]!);
    expect(last.body.course).toMatchObject({ isCompleted: true, requiredQuizzes: 0 });
  });

  it("questionário obrigatório em rascunho não conta; publicado passa a contar", async () => {
    const course = await createCourse(teacher, "Rascunho");
    const quizId = await addQuiz(course.id, { isPublished: false });
    await student.post(`/learn/enrollments/courses/${course.id}`);
    await completeLesson(student, course.lessonIds[0]!);
    expect(await courseOf(course.id)).toMatchObject({ isCompleted: true, quizCount: 0 });
    expect((await student.get(`/learn/quizzes/${quizId}`)).status).toBe(404);

    await teacher.patch(`/admin/quizzes/${quizId}`, { isPublished: true });
    expect(await courseOf(course.id)).toMatchObject({ isCompleted: false, requiredQuizzes: 1, quizCount: 1 });
  });

  it("exige a nota mínima em todos e mantém a aprovação depois de uma nova reprovação", async () => {
    const course = await createCourse(teacher, "Dois obrigatórios");
    const [first, second] = [await addQuiz(course.id), await addQuiz(course.id)];
    await student.post(`/learn/enrollments/courses/${course.id}`);
    await completeLesson(student, course.lessonIds[0]!);

    expect((await answerQuiz(student, first, false)).body.attempt.passed).toBe(false);
    expect(await courseOf(course.id)).toMatchObject({ isCompleted: false, passedQuizzes: 0 });
    await answerQuiz(student, first, true);
    expect((await answerQuiz(student, second, true)).body.course.isCompleted).toBe(true);
    await answerQuiz(student, first, false);
    expect((await courseOf(course.id)).isCompleted).toBe(true);
  });

  it("nova aula ou novo questionário obrigatório reabre o curso sem apagar o progresso", async () => {
    const course = await createCourse(teacher, "Reaberto");
    await student.post(`/learn/enrollments/courses/${course.id}`);
    await completeLesson(student, course.lessonIds[0]!);
    await teacher.post("/admin/lessons", { courseId: course.id, title: "Aula nova", contentMd: "Texto" });
    expect(await courseOf(course.id)).toMatchObject({ isCompleted: false, completedLessons: 1, totalLessons: 2 });
  });

  it("curso só com o questionário pendente continua em Continue de onde parou", async () => {
    const course = await createCourse(teacher, "Falta a prova");
    await addQuiz(course.id);
    await student.post(`/learn/enrollments/courses/${course.id}`);
    await completeLesson(student, course.lessonIds[0]!);
    const { resume } = (await student.get("/learn/dashboard")).body;
    expect(resume).toEqual([expect.objectContaining({ courseId: course.id, lesson: null, pendingQuizzes: 1 })]);
  });
});

describe("desbloqueio sequencial", () => {
  it("libera o próximo curso só depois da aprovação e bloqueia as aulas até lá", async () => {
    const [a, b] = [await createCourse(teacher, "Primeiro"), await createCourse(teacher, "Segundo")];
    const quizId = await addQuiz(a.id);
    const moduleId = await createModule(teacher, "Trilha", [a.id, b.id]);
    await student.post(`/learn/enrollments/modules/${moduleId}`);
    await completeLesson(student, a.lessonIds[0]!);

    expect(await statusesOf(moduleId)).toEqual(["AVAILABLE", "LOCKED"]);
    expect((await student.get(`/learn/lessons/${b.lessonIds[0]}`)).status).toBe(403);
    await answerQuiz(student, quizId, true);
    expect(await statusesOf(moduleId)).toEqual(["COMPLETED", "AVAILABLE"]);
  });

  it("aula nova no primeiro curso não tranca o segundo para quem já começou", async () => {
    const [a, b, c] = [
      await createCourse(teacher, "Base"),
      await createCourse(teacher, "Meio", 2),
      await createCourse(teacher, "Fim"),
    ];
    const moduleId = await createModule(teacher, "Trilha viva", [a.id, b.id, c.id]);
    await student.post(`/learn/enrollments/modules/${moduleId}`);
    await completeLesson(student, a.lessonIds[0]!);
    await completeLesson(student, b.lessonIds[0]!);
    await teacher.post("/admin/lessons", { courseId: a.id, title: "Aula nova", contentMd: "Texto" });

    expect(await statusesOf(moduleId)).toEqual(["AVAILABLE", "AVAILABLE", "LOCKED"]);
    expect((await student.get(`/learn/lessons/${b.lessonIds[1]}`)).status).toBe(200);
  });

  it("arquivar o curso do meio tira ele da conta e não deixa buraco na trilha", async () => {
    const [a, b, c] = [
      await createCourse(teacher, "Um"),
      await createCourse(teacher, "Dois"),
      await createCourse(teacher, "Três"),
    ];
    const moduleId = await createModule(teacher, "Com arquivado", [a.id, b.id, c.id]);
    await student.post(`/learn/enrollments/modules/${moduleId}`);
    await completeLesson(student, a.lessonIds[0]!);
    await teacher.patch(`/admin/courses/${b.id}`, { isArchived: true });

    const track = (await student.get(`/learn/modules/${moduleId}`)).body;
    expect(track.courses.map((item: { status: string }) => item.status)).toEqual(["COMPLETED", "AVAILABLE"]);
    expect(track.progress).toMatchObject({ totalCourses: 2, completedCourses: 1, ratio: 0.5 });
  });
});

describe("rascunhos e arquivados", () => {
  it("não aparecem no catálogo, nas contagens, no Início nem por link direto", async () => {
    const visible = await createCourse(teacher, "Visível");
    const hidden = await createCourse(teacher, "Escondido");
    const moduleId = await createModule(teacher, "Módulo misto", [hidden.id, visible.id]);
    await student.post(`/learn/enrollments/courses/${hidden.id}`);
    await completeLesson(student, hidden.lessonIds[0]!);

    for (const patch of [{ isArchived: true }, { isArchived: false, isPublished: false }]) {
      await teacher.patch(`/admin/courses/${hidden.id}`, patch);
      const catalog = (await student.get("/catalog")).body;
      expect(catalog.courses.some((item: { id: string }) => item.id === hidden.id)).toBe(false);
      expect(catalog.modules.find((item: { id: string }) => item.id === moduleId).courseCount).toBe(1);
      expect((await student.get(`/learn/courses/${hidden.id}`)).status).toBe(404);
      expect((await student.get(`/learn/lessons/${hidden.lessonIds[0]}`)).status).toBe(404);
      expect((await student.post(`/learn/enrollments/courses/${hidden.id}`)).status).toBe(404);
      expect((await student.get("/learn/dashboard")).body.stats).toEqual({
        completedLessons: 0,
        completedCourses: 0,
        inProgressCourses: 0,
        enrollments: 0,
      });
    }

    await teacher.patch(`/admin/courses/${hidden.id}`, { isPublished: true });
    expect((await student.get("/learn/dashboard")).body.stats).toMatchObject({ completedCourses: 1, enrollments: 1 });
  });

  it("excluir aula, questionário e curso limpa o progresso sem quebrar as telas", async () => {
    const course = await createCourse(teacher, "Com exclusões", 2);
    const quizId = await addQuiz(course.id);
    await student.post(`/learn/enrollments/courses/${course.id}`);
    await completeLesson(student, course.lessonIds[0]!);
    await answerQuiz(student, quizId, false);

    expect((await teacher.remove(`/admin/lessons/${course.lessonIds[1]}`)).status).toBe(204);
    expect((await teacher.remove(`/admin/quizzes/${quizId}`)).status).toBe(204);
    expect(await courseOf(course.id)).toMatchObject({ isCompleted: true, totalLessons: 1, requiredQuizzes: 0 });
    expect((await teacher.remove(`/admin/lessons/${course.lessonIds[0]}`)).status).toBe(409);
    expect((await teacher.remove(`/admin/courses/${course.id}`)).status).toBe(204);
    expect((await student.get("/learn/dashboard")).body.enrollments.courses).toEqual([]);
  });

  it("aula arquivada some dos vínculos de flashcards e questionários", async () => {
    const course = await createCourse(teacher, "Vínculos", 2);
    const lessonId = course.lessonIds[1];
    await addQuiz(course.id, { lessonId });
    await teacher.post("/admin/flashcards", { courseId: course.id, lessonId, front: "F", back: "V" });
    await student.post(`/learn/enrollments/courses/${course.id}`);
    await teacher.patch(`/admin/lessons/${lessonId}`, { isArchived: true });

    const { flashcards } = (await student.get(`/learn/courses/${course.id}/flashcards`)).body;
    const { quizzes } = (await student.get(`/learn/courses/${course.id}/quizzes`)).body;
    expect([flashcards[0].lesson, quizzes[0].lesson]).toEqual([null, null]);
  });
});

describe("questionários", () => {
  it("nunca expõe o gabarito antes do envio e corrige no servidor", async () => {
    const course = await createCourse(teacher, "Gabarito");
    const quizId = await addQuiz(course.id);
    await student.post(`/learn/enrollments/courses/${course.id}`);
    const raw = JSON.stringify((await student.get(`/learn/quizzes/${quizId}`)).body);
    expect(raw).not.toMatch(/isCorrect|explanationMd|Some as unidades/);
    const sent = await answerQuiz(student, quizId, true);
    expect(sent.status).toBe(201);
    expect(sent.body).toMatchObject({ attempt: { scorePercent: 100, passed: true }, review: [{ isCorrect: true }] });
  });

  it("recusa respostas de uma versão antiga em vez de zerar a nota", async () => {
    const course = await createCourse(teacher, "Editado no meio");
    const quizId = await addQuiz(course.id);
    await student.post(`/learn/enrollments/courses/${course.id}`);
    const question = (await student.get(`/learn/quizzes/${quizId}`)).body.questions[0];
    const answers = [{ questionId: question.id, optionId: question.options[0].id }];

    await teacher.put(`/admin/quizzes/${quizId}`, quizInput({ title: "Só o título mudou" }));
    expect((await student.post(`/learn/quizzes/${quizId}/attempts`, { answers })).status).toBe(201);

    const edited = quizInput();
    edited.questions[0]!.promptMd = "Quanto é 2 + 0?";
    await teacher.put(`/admin/quizzes/${quizId}`, edited);
    const stale = await student.post(`/learn/quizzes/${quizId}/attempts`, { answers });
    expect(stale).toMatchObject({ status: 409, body: { error: "QUIZ_CHANGED" } });
  });

  it("não deixa publicado um questionário sem questões", async () => {
    const course = await createCourse(teacher, "Vazio");
    const quizId = await addQuiz(course.id);
    const emptied = await teacher.put(`/admin/quizzes/${quizId}`, { title: "Vazio", questions: [] });
    expect(emptied).toMatchObject({ status: 400, body: { error: "EMPTY_QUIZ" } });
  });
});

describe("flashcards", () => {
  it("revisar de novo antes do prazo não infla o intervalo", async () => {
    const course = await createCourse(teacher, "Cards");
    const card = (await teacher.post("/admin/flashcards", { courseId: course.id, front: "F", back: "V" })).body;
    await student.post(`/learn/enrollments/courses/${course.id}`);
    const first = (await student.post(`/learn/flashcards/${card.id}/review`, { rating: "GOOD" })).body;
    const again = (await student.post(`/learn/flashcards/${card.id}/review`, { rating: "GOOD" })).body;
    expect(again).toMatchObject({ dueAt: first.dueAt, reviewCount: 2, status: "LEARNING" });
  });
});
