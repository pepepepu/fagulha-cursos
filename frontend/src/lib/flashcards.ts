import type { FlashcardSummary, StudyFlashcard } from "../api/flashcards";

export type StudyFilter = "all" | "pending" | "hard";

const isPending = (card: StudyFlashcard) => card.status === "NEW" || card.status === "DUE";

export function summarizeCards(cards: StudyFlashcard[]): FlashcardSummary {
  return {
    total: cards.length,
    reviewed: cards.filter((card) => card.status !== "NEW").length,
    due: cards.filter(isPending).length,
    hard: cards.filter((card) => card.isHard).length,
    mastered: cards.filter((card) => card.status === "MASTERED").length,
  };
}

export function filterCards(cards: StudyFlashcard[], filter: StudyFilter) {
  if (filter === "pending") return cards.filter(isPending);
  if (filter === "hard") return cards.filter((card) => card.isHard);
  return cards;
}
