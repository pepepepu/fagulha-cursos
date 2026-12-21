export type Rating = "AGAIN" | "HARD" | "GOOD" | "EASY";

export type ReviewState = {
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
  reviewCount: number;
};

export type CardStatus = "NEW" | "DUE" | "LEARNING" | "MASTERED";

const DAY = 86_400_000;
const MIN_EASE = 1.3;
const MASTERED_DAYS = 21;

export const INITIAL_STATE: ReviewState = { ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, reviewCount: 0 };

export function schedule(prev: ReviewState, rating: Rating, now: Date) {
  let { ease, intervalDays, reps, lapses } = prev;

  if (rating === "AGAIN") {
    ease = Math.max(MIN_EASE, ease - 0.2);
    intervalDays = 0;
    reps = 0;
    lapses += 1;
  } else if (rating === "HARD") {
    ease = Math.max(MIN_EASE, ease - 0.15);
    intervalDays = Math.max(1, Math.round(intervalDays * 1.2));
    reps += 1;
  } else if (rating === "GOOD") {
    intervalDays = reps === 0 ? 1 : reps === 1 ? 3 : Math.max(intervalDays + 1, Math.round(intervalDays * ease));
    reps += 1;
  } else {
    intervalDays = reps === 0 ? 4 : Math.max(intervalDays + 1, Math.round(intervalDays * ease * 1.3));
    ease += 0.15;
    reps += 1;
  }

  const dueAt = new Date(now.getTime() + (intervalDays === 0 ? 60_000 : intervalDays * DAY));
  return {
    state: { ease: Math.round(ease * 100) / 100, intervalDays, reps, lapses, reviewCount: prev.reviewCount + 1 },
    dueAt,
  };
}

export function statusOf(review: { intervalDays: number; dueAt: Date } | null, now: Date): CardStatus {
  if (!review) return "NEW";
  if (review.dueAt.getTime() <= now.getTime()) return "DUE";
  if (review.intervalDays >= MASTERED_DAYS) return "MASTERED";
  return "LEARNING";
}

export const isHard = (review: { lastRating: Rating } | null) =>
  review !== null && (review.lastRating === "AGAIN" || review.lastRating === "HARD");

export function masteryLevel(review: { intervalDays: number; lastRating: Rating } | null): number {
  if (!review) return 0;
  if (review.lastRating === "AGAIN") return 1;
  if (review.intervalDays >= MASTERED_DAYS) return 4;
  if (review.intervalDays >= 7) return 3;
  return 2;
}
