export type GradableQuestion = { id: string; options: { id: string; isCorrect: boolean }[] };

export type QuizStatus = "PENDING" | "PASSED" | "RETRY";

export function gradeQuiz(questions: GradableQuestion[], answers: ReadonlyMap<string, string>, passPercent: number) {
  const results = questions.map((q) => {
    const selectedOptionId = answers.get(q.id) ?? null;
    const correctOptionId = q.options.find((o) => o.isCorrect)?.id ?? null;
    return { questionId: q.id, selectedOptionId, correctOptionId, isCorrect: selectedOptionId !== null && selectedOptionId === correctOptionId };
  });
  const totalCount = questions.length;
  const correctCount = results.filter((r) => r.isCorrect).length;
  const scorePercent = totalCount === 0 ? 0 : Math.round((correctCount / totalCount) * 100);
  return { results, totalCount, correctCount, scorePercent, passed: totalCount > 0 && scorePercent >= passPercent };
}

export function quizStatus(attempts: { passed: boolean }[]): QuizStatus {
  if (attempts.some((a) => a.passed)) return "PASSED";
  return attempts.length > 0 ? "RETRY" : "PENDING";
}

export function shuffle<T>(items: T[], random: () => number = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

export function answersMatchQuiz(questions: GradableQuestion[], answers: { questionId: string; optionId: string }[]) {
  const optionsOf = new Map(questions.map((q) => [q.id, new Set(q.options.map((o) => o.id))]));
  return answers.every((answer) => optionsOf.get(answer.questionId)?.has(answer.optionId));
}
