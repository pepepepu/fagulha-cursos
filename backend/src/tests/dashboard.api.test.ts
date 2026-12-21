import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { completeLesson, createCourse, createModule, createUser, type Client } from "./support/api";
import { queryLog } from "./support/database";

vi.mock("../lib/prisma", async () => (await import("./support/database")).createTestDatabase());

const { buildApp } = await import("../app");

let app: FastifyInstance;
let teacher: Client;

beforeAll(async () => {
  app = await buildApp();
  teacher = await createUser(app, "TEACHER");
});
afterAll(() => app.close());

async function createFormation(title: string, moduleCount: number) {
  const moduleIds: string[] = [];
  const courses: Awaited<ReturnType<typeof createCourse>>[] = [];
  for (let n = 1; n <= moduleCount; n += 1) {
    const pair = [await createCourse(teacher, `${title} ${n}A`, 2), await createCourse(teacher, `${title} ${n}B`)];
    courses.push(...pair);
    moduleIds.push(await createModule(teacher, `${title} ${n}`, pair.map((course) => course.id)));
  }
  const { id } = (await teacher.post("/admin/formations", { title, isPublished: true })).body;
  await teacher.put(`/admin/formations/${id}/modules`, { ids: moduleIds });
  return { id: id as string, moduleIds, courses };
}

async function dashboardOf(student: Client) {
  queryLog.count = 0;
  const { body } = await student.get("/learn/dashboard");
  return { body, queries: queryLog.count };
}

describe("início", () => {
  it("soma o progresso de cada formação e módulo sem misturar matrículas", async () => {
    const student = await createUser(app);
    const first = await createFormation("Primeira", 2);
    const second = await createFormation("Segunda", 1);
    await student.post(`/learn/enrollments/formations/${first.id}`);
    await student.post(`/learn/enrollments/formations/${second.id}`);
    await student.post(`/learn/enrollments/modules/${first.moduleIds[0]}`);
    const [started, next] = first.courses;
    for (const lessonId of [...started!.lessonIds, ...next!.lessonIds]) await completeLesson(student, lessonId);
    await completeLesson(student, second.courses[0]!.lessonIds[0]!);

    const { body } = await dashboardOf(student);
    const progressOf = (items: { id: string; progress: object }[], id: string) =>
      items.find((item) => item.id === id)?.progress;
    expect(progressOf(body.enrollments.formations, first.id)).toMatchObject({
      totalCourses: 4,
      completedCourses: 2,
      totalLessons: 6,
      completedLessons: 3,
    });
    expect(progressOf(body.enrollments.formations, second.id)).toMatchObject({ totalCourses: 2, completedLessons: 1 });
    expect(progressOf(body.enrollments.modules, first.moduleIds[0]!)).toMatchObject({ ratio: 1, completedCourses: 2 });
    expect(body.resume.map((item: { courseId: string }) => item.courseId)).toEqual([second.courses[0]!.id]);
  });

  it("não faz mais consultas quando há mais matrículas", async () => {
    const [few, many] = [await createUser(app), await createUser(app)];
    const small = await createFormation("Pequena", 1);
    const large = await createFormation("Grande", 5);
    await few.post(`/learn/enrollments/formations/${small.id}`);
    await few.post(`/learn/enrollments/modules/${small.moduleIds[0]}`);
    await completeLesson(few, small.courses[0]!.lessonIds[0]!);
    for (const formation of [small, large]) await many.post(`/learn/enrollments/formations/${formation.id}`);
    for (const id of large.moduleIds) await many.post(`/learn/enrollments/modules/${id}`);
    for (const course of large.courses.filter((_, index) => index % 2 === 0)) {
      await completeLesson(many, course.lessonIds[0]!);
    }

    const [fewQueries, manyQueries] = [(await dashboardOf(few)).queries, (await dashboardOf(many)).queries];
    expect(manyQueries).toBe(fewQueries);
  });
});
