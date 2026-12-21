import { ArrowCounterClockwise, Cards, CheckCircle, Shuffle } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  flashcardsLearnApi,
  type FlashcardRating,
  type FlashcardSummary,
  type StudyFlashcard,
} from "../../api/flashcards";
import { FormErrors } from "../../components/FormErrors";
import { MarkdownRenderer } from "../../components/MarkdownRenderer";
import { ProgressBar } from "../../components/Progress";
import { SegmentedTabs } from "../../components/SegmentedTabs";
import { EmptyState, LoadingState } from "../../components/StateViews";
import { useQuery } from "../../hooks/useQuery";
import { getEntry, setQueryData } from "../../lib/queryCache";
import { useToast } from "../../toast/ToastContext";

type Filter = "all" | "pending" | "hard";

const RATINGS: { value: FlashcardRating; label: string; key: string }[] = [
  { value: "AGAIN", label: "Revisar de novo", key: "1" },
  { value: "HARD", label: "Difícil", key: "2" },
  { value: "GOOD", label: "Bom", key: "3" },
  { value: "EASY", label: "Fácil", key: "4" },
];

const MASTERY_LABEL = ["Novo", "Revisar", "Aprendendo", "Firme", "Dominado"];

const isPending = (c: StudyFlashcard) => c.status === "NEW" || c.status === "DUE";

function shuffled<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

function summarize(cards: StudyFlashcard[]): FlashcardSummary {
  return {
    total: cards.length,
    reviewed: cards.filter((c) => c.status !== "NEW").length,
    due: cards.filter(isPending).length,
    hard: cards.filter((c) => c.isHard).length,
    mastered: cards.filter((c) => c.status === "MASTERED").length,
  };
}

export function FlashcardsStudy({ courseId, courseTitle }: { courseId: string; courseTitle: string }) {
  const query = useQuery(`learn:flashcards:${courseId}`, () => flashcardsLearnApi.list(courseId));
  const [filter, setFilter] = useState<Filter>("pending");
  const [shuffle, setShuffle] = useState(false);
  const [session, setSession] = useState<StudyFlashcard[] | null>(null);

  const cards = query.data?.flashcards ?? null;
  const summary = useMemo(() => (cards ? summarize(cards) : null), [cards]);
  const filtered = useMemo(() => {
    if (!cards) return [];
    if (filter === "pending") return cards.filter(isPending);
    if (filter === "hard") return cards.filter((c) => c.isHard);
    return cards;
  }, [cards, filter]);

  const key = `learn:flashcards:${courseId}`;
  const updateCard = useCallback(
    (patch: Partial<StudyFlashcard> & { id: string }) => {
      const entry = getEntry(key);
      if (!entry.hasData) return;
      const current = entry.data as { flashcards: StudyFlashcard[] };
      const flashcards = current.flashcards.map((c) => (c.id === patch.id ? { ...c, ...patch } : c));
      setQueryData(key, { flashcards, summary: summarize(flashcards) });
    },
    [key],
  );

  if (query.error !== null && !cards) return <FormErrors error={query.error} onRetry={() => void query.reload()} />;
  if (!cards || !summary) return <LoadingState label="Carregando flashcards…" />;

  if (session) {
    return (
      <StudySession
        key={session.map((c) => c.id).join()}
        cards={session}
        onReviewed={updateCard}
        onExit={() => setSession(null)}
      />
    );
  }

  if (cards.length === 0) {
    return (
      <EmptyState
        icon={Cards}
        title="Nenhum flashcard neste curso"
        description="Quando houver cards para revisar, eles aparecem aqui."
      />
    );
  }

  return (
    <div className="fc-overview">
      <header className="fc-overview__head">
        <span className="eyebrow">{courseTitle}</span>
        <h1>Flashcards</h1>
      </header>

      <section className="card stack">
        <div className="course-card__meta">
          <span>Cards já estudados</span>
          <span className="pill">
            {summary.reviewed}/{summary.total}
          </span>
        </div>
        <ProgressBar value={summary.total ? summary.reviewed / summary.total : 0} label="Cards já estudados" />
        <dl className="fc-stats">
          <div>
            <dt>Pendentes</dt>
            <dd>{summary.due}</dd>
          </div>
          <div>
            <dt>Difíceis</dt>
            <dd>{summary.hard}</dd>
          </div>
          <div>
            <dt>Dominados</dt>
            <dd>{summary.mastered}</dd>
          </div>
        </dl>
      </section>

      <section className="card stack">
        <SegmentedTabs<Filter>
          label="Quais cards estudar"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "pending", label: "Pendentes", count: summary.due },
            { value: "hard", label: "Difíceis", count: summary.hard },
            { value: "all", label: "Todos", count: summary.total },
          ]}
        />
        <div className="fc-overview__actions">
          <button type="button" className="btn" aria-pressed={shuffle} onClick={() => setShuffle((v) => !v)}>
            <Shuffle size={18} /> {shuffle ? "Embaralhado" : "Embaralhar"}
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={filtered.length === 0}
            onClick={() => setSession(shuffle ? shuffled(filtered) : filtered)}
          >
            <Cards size={18} /> Estudar {filtered.length} {filtered.length === 1 ? "card" : "cards"}
          </button>
        </div>
        {filtered.length === 0 && (
          <p className="muted">
            {filter === "pending" ? "Nada pendente agora. Volte mais tarde ou estude todos." : "Nenhum card marcado como difícil."}
          </p>
        )}
      </section>

      <ol className="fc-list">
        {filtered.map((card) => (
          <li key={card.id} className="fc-list__item">
            <MarkdownRenderer markdown={card.front} className="prose--compact" />
            <span className="fc-mastery" data-level={card.mastery}>
              {MASTERY_LABEL[card.mastery]}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function StudySession({
  cards,
  onReviewed,
  onExit,
}: {
  cards: StudyFlashcard[];
  onReviewed: (patch: Partial<StudyFlashcard> & { id: string }) => void;
  onExit: () => void;
}) {
  const toast = useToast();
  const [queue, setQueue] = useState(cards);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [tally, setTally] = useState<Record<FlashcardRating, number>>({ AGAIN: 0, HARD: 0, GOOD: 0, EASY: 0 });
  const card = queue[index] ?? null;
  const finished = card === null;

  const rate = useCallback(
    (rating: FlashcardRating) => {
      if (!card) return;
      setTally((t) => ({ ...t, [rating]: t[rating] + 1 }));
      if (rating === "AGAIN") setQueue((q) => [...q, card]);
      setIndex((i) => i + 1);
      setFlipped(false);
      flashcardsLearnApi.review(card.id, rating).then(onReviewed, (err: unknown) => toast.error(err));
    },
    [card, onReviewed, toast],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (finished || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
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
  }, [finished, flipped, rate]);

  if (finished) {
    const total = Object.values(tally).reduce((a, b) => a + b, 0);
    return (
      <div className="fc-session fc-session--done">
        <CheckCircle size={56} weight="duotone" className="fc-session__done-icon" />
        <h2>Sessão concluída</h2>
        <p className="muted">
          {total} {total === 1 ? "revisão" : "revisões"} nesta sessão.
        </p>
        <dl className="fc-stats">
          {RATINGS.map((r) => (
            <div key={r.value}>
              <dt>{r.label}</dt>
              <dd>{tally[r.value]}</dd>
            </div>
          ))}
        </dl>
        <button type="button" className="btn btn--primary" onClick={onExit}>
          Voltar aos flashcards
        </button>
      </div>
    );
  }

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
        onClick={(e) => {
          if (!(e.target as HTMLElement).closest("a")) setFlipped((f) => !f);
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
          {RATINGS.map((r) => (
            <button
              key={r.value}
              type="button"
              className="btn fc-rating"
              data-rating={r.value}
              onClick={() => rate(r.value)}
            >
              {r.label}
              <kbd>{r.key}</kbd>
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
