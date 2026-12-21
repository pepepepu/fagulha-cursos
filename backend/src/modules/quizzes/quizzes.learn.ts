import type { FastifyInstance } from "fastify";
import { AppError, NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { idParams } from "../../lib/schemas";
import { PUBLISHED_QUIZ, activeLessonRef, lessonRefSelect } from "../content/content.queries";
import { courseCompletion } from "../progress/progress.engine";
import { assertCourseStudyAccess } from "../progress/study-access";
import { answersMatchQuiz, gradeQuiz, quizStatus, shuffle } from "./quizzes.engine";
import { questionsInclude } from "./quizzes.repository";
import { attemptSchema } from "./quizzes.schemas";

const attemptSummary = {
  id: true,
  scorePercent: true,
  correctCount: true,
  totalCount: true,
  passed: true,
  createdAt: true,
} as const;

async function findPublishedQuiz(id: string) {
  const quiz = await prisma.quiz.findFirst({ where: { id, ...PUBLISHED_QUIZ }, include: questionsInclude });
  if (!quiz) throw new NotFoundError("Questionário");
  return quiz;
}

export async function quizLearnRoutes(app: FastifyInstance) {
  app.get("/courses/:id/quizzes", async (request) => {
    const { id } = idParams.parse(request.params);
    const userId = request.user.sub;
    await assertCourseStudyAccess(id, userId);
    const quizzes = await prisma.quiz.findMany({
      where: { courseId: id, ...PUBLISHED_QUIZ },
      orderBy: { orderIndex: "asc" },
      select: {
        id: true,
        title: true,
        description: true,
        isRequired: true,
        passPercent: true,
        lesson: lessonRefSelect,
        _count: { select: { questions: true } },
        attempts: { where: { userId }, orderBy: { createdAt: "desc" }, select: attemptSummary },
      },
    });
    return {
      quizzes: quizzes.map(({ _count, attempts, lesson, ...quiz }) => ({
        ...quiz,
        lesson: activeLessonRef(lesson),
        questionCount: _count.questions,
        status: quizStatus(attempts),
        bestScore: attempts.length ? Math.max(...attempts.map((attempt) => attempt.scorePercent)) : null,
        attempts,
      })),
    };
  });

  app.get("/quizzes/:id", async (request) => {
    const quiz = await findPublishedQuiz(idParams.parse(request.params).id);
    await assertCourseStudyAccess(quiz.courseId, request.user.sub);
    const questions = quiz.questions.map((question) => ({
      id: question.id,
      type: question.type,
      promptMd: question.promptMd,
      options: question.options.map((option) => ({ id: option.id, text: option.text })),
    }));
    return {
      id: quiz.id,
      courseId: quiz.courseId,
      title: quiz.title,
      description: quiz.description,
      isRequired: quiz.isRequired,
      passPercent: quiz.passPercent,
      questions: quiz.shuffleQuestions ? shuffle(questions) : questions,
    };
  });

  app.post("/quizzes/:id/attempts", async (request, reply) => {
    const { id } = idParams.parse(request.params);
    const { answers } = attemptSchema.parse(request.body);
    const userId = request.user.sub;
    const quiz = await findPublishedQuiz(id);
    const access = await assertCourseStudyAccess(quiz.courseId, userId);

    if (!answersMatchQuiz(quiz.questions, answers)) {
      throw new AppError(
        "O professor atualizou este questionário enquanto você respondia. Abra de novo para responder à versão atual.",
        409,
        "QUIZ_CHANGED",
      );
    }

    const answerMap = new Map(answers.map((answer) => [answer.questionId, answer.optionId]));
    const graded = gradeQuiz(quiz.questions, answerMap, quiz.passPercent);
    const attempt = await prisma.quizAttempt.create({
      data: {
        quizId: quiz.id,
        userId,
        scorePercent: graded.scorePercent,
        correctCount: graded.correctCount,
        totalCount: graded.totalCount,
        passed: graded.passed,
        answers: graded.results.map((result) => ({ questionId: result.questionId, optionId: result.selectedOptionId })),
      },
      select: attemptSummary,
    });

    const passed = graded.passed ? new Set([...access.quizzes.passed, quiz.id]) : access.quizzes.passed;
    const requirement = { requiredIds: access.quizzes.requiredIds, passed };
    const resultOf = new Map(graded.results.map((result) => [result.questionId, result]));

    return reply.status(201).send({
      attempt,
      passPercent: quiz.passPercent,
      course: { id: quiz.courseId, ...courseCompletion(access.lessonIds, access.done, requirement) },
      review: quiz.questions.map((question) => {
        const result = resultOf.get(question.id);
        return {
          id: question.id,
          type: question.type,
          promptMd: question.promptMd,
          explanationMd: question.explanationMd,
          options: question.options.map(({ id: optionId, text, isCorrect }) => ({ id: optionId, text, isCorrect })),
          selectedOptionId: result?.selectedOptionId ?? null,
          isCorrect: result?.isCorrect ?? false,
        };
      }),
    });
  });
}
