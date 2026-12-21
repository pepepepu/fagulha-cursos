import type { AdminQuiz, QuizInput, QuizQuestionInput, QuizQuestionType } from "../../api/quizzes";

const OPTIONS: Record<QuizQuestionType, QuizQuestionInput["options"]> = {
  MULTIPLE_CHOICE: [
    { text: "", isCorrect: true },
    { text: "", isCorrect: false },
  ],
  TRUE_FALSE: [
    { text: "Verdadeiro", isCorrect: true },
    { text: "Falso", isCorrect: false },
  ],
};

export const blankOptions = (type: QuizQuestionType) => OPTIONS[type].map((option) => ({ ...option }));

export const blankQuestion = (): QuizQuestionInput => ({
  type: "MULTIPLE_CHOICE",
  promptMd: "",
  explanationMd: null,
  options: blankOptions("MULTIPLE_CHOICE"),
});

export const blankQuiz = (): QuizInput => ({
  title: "",
  description: null,
  isRequired: true,
  passPercent: 70,
  shuffleQuestions: false,
  isPublished: false,
  lessonId: null,
  questions: [blankQuestion()],
});

export const toQuizInput = (quiz: AdminQuiz): QuizInput => ({
  title: quiz.title,
  description: quiz.description,
  isRequired: quiz.isRequired,
  passPercent: quiz.passPercent,
  shuffleQuestions: quiz.shuffleQuestions,
  isPublished: quiz.isPublished,
  lessonId: quiz.lessonId,
  questions: quiz.questions.map((q) => ({
    type: q.type,
    promptMd: q.promptMd,
    explanationMd: q.explanationMd,
    options: q.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect })),
  })),
});

export function quizProblems(input: QuizInput) {
  const problems: string[] = [];
  if (!input.title.trim()) problems.push("Dê um título ao questionário.");
  if (input.isPublished && input.questions.length === 0) problems.push("Adicione pelo menos uma questão para publicar.");
  input.questions.forEach((q, i) => {
    const n = i + 1;
    if (!q.promptMd.trim()) problems.push(`Questão ${n}: escreva o enunciado.`);
    if (q.options.some((o) => !o.text.trim())) problems.push(`Questão ${n}: há alternativa vazia.`);
    if (q.options.filter((o) => o.isCorrect).length !== 1) problems.push(`Questão ${n}: marque a alternativa correta.`);
  });
  return problems;
}
