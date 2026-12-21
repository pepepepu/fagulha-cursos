import { ArrowCounterClockwise, CheckCircle } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
import { flashcardsLearnApi, type FlashcardRating, type StudyFlashcard } from "../../api/flashcards";
import { MarkdownRenderer } from "../../components/MarkdownRenderer";
import { ProgressBar } from "../../components/Progress";
import { plural } from "../../lib/plural";
import { useToast } from "../../toast/ToastContext";

export type ReviewedCard = Awaited<ReturnType<typeof flashcardsLearnApi.review>>;

const RATINGS: { value: FlashcardRating; label: string; key: string }[] = [
  { value: "AGAIN", label: "Revisar de novo", key: "1" },
  { value: "HARD", label: "Difícil", key: "2" },
  { value: "GOOD", label: "Bom", key: "3" },
  { value: "EASY", label: "Fácil", key: "4" },
];

const NO_REVIEWS: Record<FlashcardRating, number> = { AGAIN: 0, HARD: 0, GOOD: 0, EASY: 0 };

export function FlashcardSession({
  cards,
  onReviewed,
  onExit,
}: {
  cards: StudyFlashcard[];
  onReviewed: (card: ReviewedCard) => void;
  onExit: () => void;
}) {
  const toast = useToast();
  const [queue, setQueue] = useState(cards);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [tally, setTally] = useState(NO_REVIEWS);
  const card = queue[index] ?? null;

  const rate = useCallback(
    (rating: FlashcardRating) => {
      if (!card) return;
      const count = (delta: number) => setTally((t) => ({ ...t, [rating]: t[rating] + delta }));
      const comesBack = rating === "AGAIN";
      count(1);
      if (comesBack) setQueue((q) => [...q, card]);
      setIndex((i) => i + 1);
      setFlipped(false);
      flashcardsLearnApi.review(card.id, rating).then(onReviewed, (error: unknown) => {
        count(-1);
        if (!comesBack) setQueue((q) => [...q, card]);
        toast.error(error);
      });
    },
    [card, onReviewed, toast],
  );

  useEffect(() => {
    if (!card) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest("input, textarea, [contenteditable='true'], dialog")) return;
      if (event.key === " " || event.key === "Enter") {
        if (target?.closest("button, a")) return;
        event.preventDefault();
        setFlipped((f) => !f);
        return;
      }
      const rating = RATINGS.find((r) => r.key === event.key);
      if (rating && flipped) {
        event.preventDefault();
        rate(rating.value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card, flipped, rate]);

  if (!card) return <SessionSummary tally={tally} onExit={onExit} />;

  return (
    <div className="fc-session">
      <div className="fc-session__top">
        <button type="button" className="btn btn--ghost" onClick={onExit}>
          <ArrowCounterClockwise size={18} /> Encerrar
        </button>
        <span className="pill">
          {index + 1}/{queue.length}
        </span>
      </div>
      <ProgressBar value={index / queue.length} label="Progresso da sessão" />

      <div
        role="button"
        tabIndex={0}
        className="fc-card"
        data-flipped={flipped}
        aria-label={flipped ? "Verso do card. Toque para ver a frente" : "Frente do card. Toque para ver o verso"}
        onClick={(event) => {
          if (!(event.target instanceof Element && event.target.closest("a"))) setFlipped((f) => !f);
        }}
      >
        <div className="fc-card__inner">
          <div className="fc-card__face fc-card__face--front" aria-hidden={flipped}>
            <span className="fc-card__label">Frente</span>
            <MarkdownRenderer markdown={card.front} />
          </div>
          <div className="fc-card__face fc-card__face--back" aria-hidden={!flipped}>
            <span className="fc-card__label">Verso</span>
            <MarkdownRenderer markdown={card.back} />
          </div>
        </div>
      </div>

      {flipped ? (
        <div className="fc-ratings" role="group" aria-label="Como foi lembrar este card?">
          {RATINGS.map(({ value, label, key }) => (
            <button key={value} type="button" className="btn fc-rating" data-rating={value} onClick={() => rate(value)}>
              {label}
              <kbd>{key}</kbd>
            </button>
          ))}
        </div>
      ) : (
        <p className="fc-session__hint muted">Toque no card ou aperte Espaço para virar.</p>
      )}
      {card.lesson && <p className="fc-session__hint muted">Da aula: {card.lesson.title}</p>}
    </div>
  );
}

function SessionSummary({ tally, onExit }: { tally: Record<FlashcardRating, number>; onExit: () => void }) {
  const total = Object.values(tally).reduce((sum, count) => sum + count, 0);
  return (
    <div className="fc-session fc-session--done">
      <CheckCircle size={56} weight="duotone" className="fc-session__done-icon" />
      <h2>Sessão concluída</h2>
      <p className="muted">{plural(total, "revisão", "revisões")} nesta sessão.</p>
      <dl className="fc-stats">
        {RATINGS.map(({ value, label }) => (
          <div key={value}>
            <dt>{label}</dt>
            <dd>{tally[value]}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="btn btn--primary" onClick={onExit}>
        Voltar aos flashcards
      </button>
    </div>
  );
}
