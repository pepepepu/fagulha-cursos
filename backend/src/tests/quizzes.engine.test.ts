import { describe, expect, it } from "vitest";
import { gradeQuiz, quizStatus, shuffle } from "../modules/quizzes/quizzes.engine";

const questions = [
  { id: "q1", options: [{ id: "a", isCorrect: false }, { id: "b", isCorrect: true }] },
  { id: "q2", options: [{ id: "v", isCorrect: true }, { id: "f", isCorrect: false }] },
  { id: "q3", options: [{ id: "x", isCorrect: true }, { id: "y", isCorrect: false }] },
];

describe("gradeQuiz", () => {
  it("calcula nota e aprovação pela nota mínima", () => {
    const result = gradeQuiz(questions, new Map([["q1", "b"], ["q2", "v"], ["q3", "y"]]), 70);
    expect(result).toMatchObject({ correctCount: 2, totalCount: 3, scorePercent: 67, passed: false });
    expect(gradeQuiz(questions, new Map([["q1", "b"], ["q2", "v"], ["q3", "y"]]), 60).passed).toBe(true);
  });

  it("questão sem resposta conta como errada e mostra a correta", () => {
    const result = gradeQuiz(questions, new Map([["q1", "b"]]), 70);
    expect(result.correctCount).toBe(1);
    expect(result.results[1]).toEqual({ questionId: "q2", selectedOptionId: null, correctOptionId: "v", isCorrect: false });
  });

  it("nota exatamente na mínima aprova; questionário vazio nunca aprova", () => {
    expect(gradeQuiz(questions.slice(0, 2), new Map([["q1", "b"]]), 50).passed).toBe(true);
    expect(gradeQuiz([], new Map(), 0).passed).toBe(false);
  });
});

describe("quizStatus e shuffle", () => {
  it("classifica pendente, tentar novamente e aprovado", () => {
    expect(quizStatus([])).toBe("PENDING");
    expect(quizStatus([{ passed: false }])).toBe("RETRY");
    expect(quizStatus([{ passed: false }, { passed: true }])).toBe("PASSED");
  });

  it("embaralha sem perder itens", () => {
    const items = [1, 2, 3, 4, 5];
    expect(shuffle(items, () => 0).sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5]);
  });
});
