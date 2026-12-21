import { describe, expect, it } from "vitest";
import type { StudyFlashcard } from "../api/flashcards";
import type { CourseCompletion } from "../api/learn";
import type { Note } from "../api/notebooks";
import { safeRedirect } from "../auth/redirect";
import { pendingDraft } from "../components/notebook/noteAutosave";
import { filterCards, summarizeCards } from "../lib/flashcards";
import { firstName, formatClock, formatRelative, initialsOf } from "../lib/format";
import { moveItem, shuffled } from "../lib/order";
import { coursePath, learnPath } from "../lib/paths";
import { plural, pluralize } from "../lib/plural";
import { onlyQuizzesLeft, pendingSummary, ratioOf } from "../lib/progress";

const course = (patch: Partial<CourseCompletion>): CourseCompletion => ({
  totalLessons: 3,
  completedLessons: 3,
  requiredQuizzes: 0,
  passedQuizzes: 0,
  isCompleted: false,
  ...patch,
});

describe("pluralização e formatação", () => {
  it("usa o singular apenas para 1", () => {
    expect([0, 1, 2].map((n) => plural(n, "aula", "aulas"))).toEqual(["0 aulas", "1 aula", "2 aulas"]);
    expect(pluralize(1, "matrícula", "matrículas")).toBe("matrícula");
  });

  it("formata relógio, nomes e iniciais", () => {
    expect([0, 65, 7200].map(formatClock)).toEqual(["00:00", "01:05", "120:00"]);
    expect([firstName("  Ana Maria "), firstName(""), firstName(undefined)]).toEqual(["Ana", "", ""]);
    expect([initialsOf("Ana Maria Souza"), initialsOf("ana"), initialsOf("")]).toEqual(["AS", "A", ""]);
  });

  it("descreve o tempo decorrido", () => {
    const now = Date.parse("2026-01-10T12:00:00Z");
    expect(formatRelative("2026-01-10T11:59:30Z", now)).toBe("agora há pouco");
    expect(formatRelative("2026-01-10T11:15:00Z", now)).toBe("há 45 min");
    expect(formatRelative("2026-01-10T07:00:00Z", now)).toBe("há 5 h");
  });
});

describe("progresso do curso", () => {
  it("não divide por zero em curso sem aulas", () => {
    expect(ratioOf(0, 0)).toBe(0);
    expect(ratioOf(1, 4)).toBe(0.25);
  });

  it("reconhece quando só faltam questionários obrigatórios", () => {
    expect(onlyQuizzesLeft(course({ requiredQuizzes: 2, passedQuizzes: 1 }))).toBe(true);
    expect(onlyQuizzesLeft(course({ requiredQuizzes: 1, completedLessons: 2 }))).toBe(false);
    expect(onlyQuizzesLeft(course({ requiredQuizzes: 1, passedQuizzes: 1, isCompleted: true }))).toBe(false);
  });

  it("resume o que falta", () => {
    expect(pendingSummary(course({ completedLessons: 2, requiredQuizzes: 2 }))).toBe(
      "1 aula pendente e 2 questionários obrigatórios pendentes",
    );
    expect(pendingSummary(course({ requiredQuizzes: 1 }))).toBe("1 questionário obrigatório pendente");
  });
});

describe("rotas", () => {
  it("monta caminhos de estudo preservando o módulo de origem", () => {
    expect(learnPath("formation", "f1")).toBe("/learn/formations/f1");
    expect(coursePath("c1")).toBe("/learn/courses/c1");
    expect(coursePath("c1", { target: "quizzes", from: "m1" })).toBe("/learn/courses/c1/quizzes?from=m1");
    expect(coursePath("c1", { target: null, from: null })).toBe("/learn/courses/c1");
  });

  it("só redireciona para destinos internos e permitidos ao papel", () => {
    expect(safeRedirect("/notebook/1", "STUDENT")).toBe("/notebook/1");
    expect(safeRedirect("//site.com", "STUDENT")).toBe("/");
    expect(safeRedirect("https://site.com", "STUDENT")).toBe("/");
    expect(safeRedirect("/teacher/courses", "STUDENT")).toBe("/");
    expect(safeRedirect("/login", "TEACHER")).toBe("/teacher");
    expect(safeRedirect({ pathname: "/" }, "TEACHER")).toBe("/teacher");
  });
});

describe("ordenação", () => {
  it("move sem alterar a lista original e ignora posições inválidas", () => {
    const items = ["a", "b", "c"];
    expect(moveItem(items, 0, 1)).toEqual(["b", "a", "c"]);
    expect(moveItem(items, 2, 1)).toEqual(items);
    expect(moveItem(items, 0, -1)).toEqual(items);
    expect(items).toEqual(["a", "b", "c"]);
  });

  it("embaralha mantendo os mesmos itens", () => {
    const items = Array.from({ length: 20 }, (_, i) => i);
    expect(shuffled(items).sort((a, b) => a - b)).toEqual(items);
  });
});

describe("flashcards", () => {
  const card = (id: string, patch: Partial<StudyFlashcard>): StudyFlashcard => ({
    id,
    front: "f",
    back: "v",
    lesson: null,
    status: "NEW",
    isHard: false,
    mastery: 0,
    reviewCount: 0,
    dueAt: null,
    ...patch,
  });
  const cards = [
    card("novo", {}),
    card("vencido", { status: "DUE", isHard: true }),
    card("firme", { status: "LEARNING" }),
    card("dominado", { status: "MASTERED" }),
  ];

  it("resume e filtra por situação", () => {
    expect(summarizeCards(cards)).toEqual({ total: 4, reviewed: 3, due: 2, hard: 1, mastered: 1 });
    expect(filterCards(cards, "pending").map((c) => c.id)).toEqual(["novo", "vencido"]);
    expect(filterCards(cards, "hard").map((c) => c.id)).toEqual(["vencido"]);
    expect(filterCards(cards, "all")).toHaveLength(4);
  });
});

describe("rascunho local da anotação", () => {
  const note = { id: "n1", title: "Título", contentMd: "servidor", updatedAt: "2026-01-10T12:00:00.000Z" } as Note;

  it("recupera o que não chegou ao servidor", () => {
    const patch = { contentMd: "local" };
    expect(pendingDraft(note, { patch, baseUpdatedAt: note.updatedAt, savedAt: "2026-01-10T12:01:00.000Z" })).toEqual(patch);
  });

  it("ignora rascunho igual, antigo ou inexistente", () => {
    const old = { baseUpdatedAt: "2026-01-09T00:00:00.000Z", savedAt: "2026-01-09T00:01:00.000Z" };
    expect(pendingDraft(note, null)).toBeNull();
    expect(pendingDraft(note, { patch: { contentMd: "local" }, ...old })).toBeNull();
    expect(
      pendingDraft(note, { patch: { contentMd: "servidor" }, baseUpdatedAt: note.updatedAt, savedAt: note.updatedAt }),
    ).toBeNull();
  });
});
