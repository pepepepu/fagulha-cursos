import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { FlashcardReview } from "../../generated/prisma/client";
import { NotFoundError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { idParams } from "../../lib/schemas";
import { activeLessonRef, lessonRefSelect } from "../content/content.queries";
import { assertCourseStudyAccess } from "../progress/study-access";
import { INITIAL_STATE, isHard, masteryLevel, schedule, statusOf, summarizeCards } from "./flashcards.engine";

const reviewSchema = z.object({ rating: z.enum(["AGAIN", "HARD", "GOOD", "EASY"]) });

const reviewDto = (review: FlashcardReview | null, now: Date) => ({
  status: statusOf(review, now),
  isHard: isHard(review),
  mastery: masteryLevel(review),
  reviewCount: review?.reviewCount ?? 0,
  dueAt: review?.dueAt ?? null,
});

export async function flashcardLearnRoutes(app: FastifyInstance) {
  app.get("/courses/:id/flashcards", async (request) => {
    const { id } = idParams.parse(request.params);
    const userId = request.user.sub;
    await assertCourseStudyAccess(id, userId);
    const cards = await prisma.flashcard.findMany({
      where: { courseId: id },
      orderBy: { orderIndex: "asc" },
      select: {
        id: true,
        front: true,
        back: true,
        lesson: lessonRefSelect,
        reviews: { where: { userId }, take: 1 },
      },
    });
    const now = new Date();
    const flashcards = cards.map(({ reviews, lesson, ...card }) => ({
      ...card,
      lesson: activeLessonRef(lesson),
      ...reviewDto(reviews[0] ?? null, now),
    }));
    return { flashcards, summary: summarizeCards(flashcards) };
  });

  app.post("/flashcards/:id/review", async (request) => {
    const { id } = idParams.parse(request.params);
    const { rating } = reviewSchema.parse(request.body);
    const userId = request.user.sub;
    const card = await prisma.flashcard.findUnique({ where: { id }, select: { courseId: true } });
    if (!card) throw new NotFoundError("Flashcard");
    await assertCourseStudyAccess(card.courseId, userId);

    const key = { userId_flashcardId: { userId, flashcardId: id } };
    const previous = await prisma.flashcardReview.findUnique({ where: key });
    const now = new Date();
    const { state, dueAt } = schedule(previous ?? INITIAL_STATE, rating, now);
    const data = { ...state, lastRating: rating, dueAt, lastReviewedAt: now };
    const review = await prisma.flashcardReview.upsert({
      where: key,
      create: { userId, flashcardId: id, ...data },
      update: data,
    });
    return { id, ...reviewDto(review, now) };
  });
}
