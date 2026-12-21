import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createCourse, createUser, type Client } from "./support/api";

vi.mock("../lib/prisma", async () => (await import("./support/database")).createTestDatabase());

const { buildApp } = await import("../app");
const { prisma } = await import("../lib/prisma");

const MISSING_ID = "00000000-0000-4000-8000-000000000000";

let app: FastifyInstance;
let teacher: Client;
let student: Client;

beforeAll(async () => {
  app = await buildApp();
  teacher = await createUser(app, "TEACHER");
  student = await createUser(app);
});
afterAll(() => app.close());

describe("sessão e papéis", () => {
  it("sem token responde 401 e aluno em rota de professor responde 403", async () => {
    expect((await app.inject("/learn/dashboard")).statusCode).toBe(401);
    expect((await student.get("/admin/courses")).status).toBe(403);
    expect((await student.get("/users")).status).toBe(403);
  });

  it("professor rebaixado perde o acesso na hora, mesmo com o token antigo", async () => {
    const demoted = await createUser(app, "TEACHER");
    expect((await demoted.get("/admin/courses")).status).toBe(200);
    await teacher.patch(`/users/${demoted.id}/role`, { role: "STUDENT" });
    expect((await demoted.get("/admin/courses")).status).toBe(403);
  });

  it("token de conta excluída responde 401", async () => {
    const removed = await createUser(app, "TEACHER");
    await prisma.user.delete({ where: { id: removed.id } });
    expect((await removed.get("/auth/me")).status).toBe(401);
    expect((await removed.get("/admin/courses")).status).toBe(401);
  });

  it("cadastros simultâneos com o mesmo e-mail nunca viram erro 500", async () => {
    const payload = { name: "Duplicada", email: "dupla@example.test", password: "senha-de-teste" };
    const results = await Promise.all([1, 2].map(() => app.inject({ method: "POST", url: "/auth/register", payload })));
    expect(results.map((r) => r.statusCode).sort()).toEqual([201, 409]);
  });
});

describe("erros semânticos", () => {
  it("dados inválidos viram 400 com o campo, inexistentes viram 404 e rota desconhecida 404", async () => {
    const invalid = await teacher.post("/admin/courses", { title: "" });
    expect(invalid).toMatchObject({ status: 400, body: { error: "VALIDATION_ERROR", issues: [{ path: "title" }] } });
    expect((await teacher.get("/admin/courses/nao-e-uuid")).status).toBe(400);
    for (const path of ["courses", "modules", "formations", "lessons", "categories", "flashcards", "quizzes"]) {
      expect((await teacher.remove(`/admin/${path}/${MISSING_ID}`)).status).toBe(404);
    }
    expect((await teacher.patch(`/users/${MISSING_ID}/role`, { role: "STUDENT" })).status).toBe(404);
    expect((await teacher.get("/nao-existe")).status).toBe(404);
  });

  it("categoria duplicada é conflito, mesmo com outra caixa ou acento", async () => {
    expect((await teacher.post("/admin/categories", { name: "Matemática" })).status).toBe(201);
    expect((await teacher.post("/admin/categories", { name: "matematica" })).status).toBe(409);
    expect((await teacher.post("/admin/categories", { name: "数学" })).body.slug).toBe("item");
    expect((await teacher.post("/admin/categories", { name: "物理" })).body.slug).toBe("item-2");
  });

  it("curso sem aula ativa não publica e a última aula ativa não pode ser arquivada", async () => {
    const empty = (await teacher.post("/admin/courses", { title: "Sem aulas" })).body;
    expect((await teacher.patch(`/admin/courses/${empty.id}`, { isPublished: true })).status).toBe(409);
    const course = await createCourse(teacher, "Uma aula");
    expect((await teacher.patch(`/admin/lessons/${course.lessonIds[0]}`, { isArchived: true })).status).toBe(409);
  });

  it("reordenar com lista incompleta é recusado e a ordem válida é aplicada", async () => {
    const course = await createCourse(teacher, "Ordem", 3);
    const url = `/admin/courses/${course.id}/lessons/order`;
    expect((await teacher.put(url, { ids: course.lessonIds.slice(1) })).status).toBe(400);
    const reversed = [...course.lessonIds].reverse();
    const saved = await teacher.put(url, { ids: reversed });
    expect(saved.body.children.map((lesson: { id: string }) => lesson.id)).toEqual(reversed);
  });

  it("trocar categorias preserva a ordem escolhida", async () => {
    const ids: string[] = [];
    for (const name of ["Zeta", "Alfa"]) ids.push((await teacher.post("/admin/categories", { name })).body.id);
    const formation = (await teacher.post("/admin/formations", { title: "Base", categoryIds: ids })).body;
    const updated = await teacher.patch(`/admin/formations/${formation.id}`, { categoryIds: [...ids].reverse() });
    expect(updated.body.categories.map((c: { name: string }) => c.name)).toEqual(["Alfa", "Zeta"]);
  });
});

describe("cadernos", () => {
  it("cada pessoa só enxerga e altera os próprios cadernos e anotações", async () => {
    const other = await createUser(app);
    const notebook = (await student.post("/notebooks", { title: "Meu caderno" })).body;
    const note = (await student.post(`/notebooks/${notebook.id}/notes`, {})).body;

    expect((await other.get("/notebooks")).body.notebooks).toEqual([]);
    expect((await other.get(`/notebooks/${notebook.id}`)).status).toBe(404);
    expect((await other.get(`/notebooks/notes/${note.id}`)).status).toBe(404);
    expect((await other.patch(`/notebooks/notes/${note.id}`, { contentMd: "invadido" })).status).toBe(404);
    expect((await other.remove(`/notebooks/notes/${note.id}`)).status).toBe(404);
    expect((await other.remove(`/notebooks/${notebook.id}`)).status).toBe(404);
  });

  it("recusa salvar por cima de uma versão mais nova, mas aceita repetir o mesmo envio", async () => {
    const notebook = (await student.post("/notebooks", { title: "Duas abas" })).body;
    const note = (await student.post(`/notebooks/${notebook.id}/notes`, {})).body;
    const url = `/notebooks/notes/${note.id}`;
    const base = { baseUpdatedAt: note.updatedAt };

    const first = await student.patch(url, { ...base, contentMd: "aba um" });
    expect(first.status).toBe(200);
    const repeated = await student.patch(url, { ...base, contentMd: "aba um" });
    expect(repeated).toMatchObject({ status: 200, body: { updatedAt: first.body.updatedAt } });
    expect(await student.patch(url, { ...base, contentMd: "aba dois" })).toMatchObject({
      status: 409,
      body: { error: "NOTE_CHANGED" },
    });
    expect((await student.get(url)).body.contentMd).toBe("aba um");
    const next = await student.patch(url, { baseUpdatedAt: first.body.updatedAt, contentMd: "aba dois" });
    expect(next.body.contentMd).toBe("aba dois");
  });

  it("reordenar anotações muda a ordem sem marcar as anotações como editadas", async () => {
    const notebook = (await student.post("/notebooks", { title: "Ordem" })).body;
    for (const title of ["A", "B", "C"]) await student.post(`/notebooks/${notebook.id}/notes`, { title });
    const before = (await student.get(`/notebooks/${notebook.id}`)).body.notes;
    const reversed = [...before].reverse();
    await student.put(`/notebooks/${notebook.id}/notes/order`, { ids: reversed.map((n: { id: string }) => n.id) });
    const after = (await student.get(`/notebooks/${notebook.id}`)).body.notes;
    expect(after).toEqual(reversed.map((n: object, orderIndex: number) => ({ ...n, orderIndex })));
  });

  it("aceita anotações longas dentro do limite", async () => {
    const notebook = (await student.post("/notebooks", { title: "Longo" })).body;
    const note = (await student.post(`/notebooks/${notebook.id}/notes`, {})).body;
    const saved = await student.patch(`/notebooks/notes/${note.id}`, { contentMd: "ação ".repeat(90_000) });
    expect(saved.status).toBe(200);
  });
});
