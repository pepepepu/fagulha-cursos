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
const MAX_EASE = 4;
const MAX_INTERVAL_DAYS = 365;
const MASTERED_DAYS = 21;

export const INITIAL_STATE: ReviewState = { ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, reviewCount: 0 };

export function schedule(prev: ReviewState & { dueAt?: Date }, rating: Rating, now: Date) {
  const reviewCount = prev.reviewCount + 1;
  const isEarly = prev.dueAt !== undefined && prev.intervalDays > 0 && prev.dueAt.getTime() > now.getTime();
  if (isEarly && prev.dueAt && rating !== "AGAIN") {
    const { ease, intervalDays, reps, lapses } = prev;
    return { state: { ease, intervalDays, reps, lapses, reviewCount }, dueAt: prev.dueAt };
  }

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
    ease = Math.min(MAX_EASE, ease + 0.15);
    reps += 1;
  }
  intervalDays = Math.min(MAX_INTERVAL_DAYS, intervalDays);

  const dueAt = new Date(now.getTime() + (intervalDays === 0 ? 60_000 : intervalDays * DAY));
  return {
    state: { ease: Math.round(ease * 100) / 100, intervalDays, reps, lapses, reviewCount },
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

export function summarizeCards(cards: { status: CardStatus; isHard: boolean }[]) {
  const count = (test: (card: { status: CardStatus; isHard: boolean }) => boolean) => cards.filter(test).length;
  return {
    total: cards.length,
    reviewed: count((card) => card.status !== "NEW"),
    due: count((card) => card.status === "NEW" || card.status === "DUE"),
    hard: count((card) => card.isHard),
    mastered: count((card) => card.status === "MASTERED"),
  };
}
