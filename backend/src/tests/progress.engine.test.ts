import { describe, expect, it } from "vitest";
import { courseAccess, courseCompletion, evaluateTrack, nextPendingLesson, summarize } from "../modules/progress/progress.engine";

const course = (id: string, n: number) => ({
  courseId: id,
  lessonIds: Array.from({ length: n }, (_, i) => `${id}-${i + 1}`),
});
const done = (...ids: string[]) => new Set(ids);

describe("evaluateTrack", () => {
  it("primeiro curso sempre desbloqueado; os seguintes bloqueados", () => {
    const result = evaluateTrack([course("a", 2), course("b", 2)], done());
    expect(result.map((r) => r.status)).toEqual(["AVAILABLE", "LOCKED"]);
  });

  it("concluir o curso 1 desbloqueia o 2", () => {
    const result = evaluateTrack([course("a", 2), course("b", 2)], done("a-1", "a-2"));
    expect(result.map((r) => r.status)).toEqual(["COMPLETED", "AVAILABLE"]);
  });

  it("exemplo do enunciado: curso 3 já concluído em outro módulo, 1 e 2 pendentes", () => {
    const result = evaluateTrack(
      [course("c1", 1), course("c2", 1), course("A", 2), course("c4", 1)],
      done("A-1", "A-2"),
    );
    const [c1, c2, a, c4] = result;
    expect(c1?.status).toBe("AVAILABLE");
    expect(c2?.status).toBe("LOCKED");
    expect(a?.isCompleted).toBe(true);
    expect(a?.status).toBe("COMPLETED");
    expect(a?.isUnlocked).toBe(false);
    expect(a?.isAccessible).toBe(true);
    expect(c4?.status).toBe("LOCKED");
  });

  it("um buraco no meio trava tudo depois", () => {
    const result = evaluateTrack(
      [course("a", 1), course("b", 1), course("c", 1)],
      done("a-1", "c-1"),
    );
    expect(result.map((r) => r.status)).toEqual(["COMPLETED", "AVAILABLE", "COMPLETED"]);
    expect(result[2]?.isUnlocked).toBe(false);
  });

  it("curso sem aulas não conta como concluído", () => {
    const result = evaluateTrack([course("vazio", 0), course("b", 1)], done());
    expect(result[0]?.isCompleted).toBe(false);
    expect(result[1]?.status).toBe("LOCKED");
  });

  it("nova aula faz o curso voltar a ficar incompleto", () => {
    const before = evaluateTrack([course("a", 2)], done("a-1", "a-2"));
    const after = evaluateTrack([course("a", 3)], done("a-1", "a-2"));
    expect(before[0]?.isCompleted).toBe(true);
    expect(after[0]?.isCompleted).toBe(false);
  });
});

const completion = (isCompleted: boolean, completedLessons = 0) => ({ isCompleted, completedLessons });

describe("courseAccess", () => {
  it("curso avulso (fora de módulos) é livre", () => {
    expect(courseAccess(completion(false), []).isAccessible).toBe(true);
  });
  it("basta estar desbloqueado em um dos módulos", () => {
    expect(courseAccess(completion(false), [false, true]).isAccessible).toBe(true);
  });
  it("bloqueado em todos e não concluído → sem acesso", () => {
    expect(courseAccess(completion(false), [false, false]).isAccessible).toBe(false);
  });
  it("curso já iniciado continua acessível se a trilha voltar a travar", () => {
    expect(courseAccess(completion(false, 1), [false])).toEqual({ isUnlocked: false, isAccessible: true });
    const result = evaluateTrack([course("a", 2), course("b", 2), course("c", 1)], done("a-1", "b-1"));
    expect(result.map((r) => r.status)).toEqual(["AVAILABLE", "AVAILABLE", "LOCKED"]);
  });
  it("concluído sempre pode revisar", () => {
    expect(courseAccess(completion(true, 1), [false]).isAccessible).toBe(true);
  });
});

describe("summarize / nextPendingLesson", () => {
  it("curso repetido em dois módulos conta uma vez", () => {
    const s = summarize([
      { courseId: "a", totalLessons: 2, completedLessons: 2, isCompleted: true },
      { courseId: "a", totalLessons: 2, completedLessons: 2, isCompleted: true },
      { courseId: "b", totalLessons: 2, completedLessons: 0, isCompleted: false },
    ]);
    expect(s).toMatchObject({ totalCourses: 2, completedCourses: 1, totalLessons: 4, completedLessons: 2, ratio: 0.5 });
  });
  it("próxima aula é a primeira pendente na ordem", () => {
    expect(nextPendingLesson(["x", "y", "z"], done("x", "z"))).toBe("y");
    expect(nextPendingLesson(["x"], done("x"))).toBeNull();
  });
});

describe("questionários obrigatórios", () => {
  const lessons = ["a", "b"];
  const allDone = new Set(lessons);

  it("sem questionários obrigatórios, concluir as aulas basta", () => {
    expect(courseCompletion(lessons, allDone).isCompleted).toBe(true);
    expect(courseCompletion(lessons, allDone, { requiredIds: [], passed: new Set() }).isCompleted).toBe(true);
  });

  it("aulas concluídas sem aprovação no questionário não concluem o curso", () => {
    const result = courseCompletion(lessons, allDone, { requiredIds: ["q1", "q2"], passed: new Set(["q1"]) });
    expect(result).toMatchObject({ isCompleted: false, requiredQuizzes: 2, passedQuizzes: 1 });
  });

  it("aprovação em todos sem concluir as aulas também não conclui", () => {
    const result = courseCompletion(lessons, new Set(["a"]), { requiredIds: ["q1"], passed: new Set(["q1"]) });
    expect(result.isCompleted).toBe(false);
  });

  it("aulas e questionários aprovados concluem o curso", () => {
    expect(courseCompletion(lessons, allDone, { requiredIds: ["q1"], passed: new Set(["q1", "outro"]) }).isCompleted).toBe(true);
  });

  it("a trilha só libera o próximo curso após a aprovação", () => {
    const track = [
      { courseId: "c1", lessonIds: ["a"], requiredQuizIds: ["q1"] },
      { courseId: "c2", lessonIds: ["b"] },
    ];
    const done = new Set(["a"]);
    expect(evaluateTrack(track, done)[1]?.status).toBe("LOCKED");
    const passed = evaluateTrack(track, done, new Set(["q1"]));
    expect(passed[0]?.status).toBe("COMPLETED");
    expect(passed[1]?.status).toBe("AVAILABLE");
  });
});
