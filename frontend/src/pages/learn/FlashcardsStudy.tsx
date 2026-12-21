import { Cards, Shuffle } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import { flashcardsLearnApi, type FlashcardSummary, type StudyFlashcard } from "../../api/flashcards";
import { FormErrors } from "../../components/FormErrors";
import { ProgressTally } from "../../components/learn/ProgressTally";
import { MarkdownRenderer } from "../../components/MarkdownRenderer";
import { SegmentedTabs } from "../../components/SegmentedTabs";
import { EmptyState, LoadingState } from "../../components/StateViews";
import { useQuery } from "../../hooks/useQuery";
import { filterCards, summarizeCards, type StudyFilter } from "../../lib/flashcards";
import { shuffled } from "../../lib/order";
import { plural } from "../../lib/plural";
import { updateQueryData } from "../../lib/queryCache";
import { FlashcardSession, type ReviewedCard } from "./FlashcardSession";

type StudyData = { flashcards: StudyFlashcard[]; summary: FlashcardSummary };

const MASTERY_LABEL = ["Novo", "Revisar", "Aprendendo", "Firme", "Dominado"];

const EMPTY_FILTER: Record<StudyFilter, string> = {
  pending: "Nada pendente agora. Volte mais tarde ou estude todos.",
  hard: "Nenhum card marcado como difícil.",
  all: "",
};

export function FlashcardsStudy({ courseId, courseTitle }: { courseId: string; courseTitle: string }) {
  const key = `learn:flashcards:${courseId}`;
  const query = useQuery<StudyData>(key, () => flashcardsLearnApi.list(courseId));
  const [filter, setFilter] = useState<StudyFilter>("pending");
  const [shuffle, setShuffle] = useState(false);
  const [session, setSession] = useState<StudyFlashcard[] | null>(null);

  const cards = query.data?.flashcards ?? null;
  const summary = useMemo(() => summarizeCards(cards ?? []), [cards]);
  const filtered = useMemo(() => filterCards(cards ?? [], filter), [cards, filter]);

  const applyReview = useCallback(
    (reviewed: ReviewedCard) =>
      updateQueryData<StudyData>(key, ({ flashcards }) => {
        const next = flashcards.map((card) => (card.id === reviewed.id ? { ...card, ...reviewed } : card));
        return { flashcards: next, summary: summarizeCards(next) };
      }),
    [key],
  );

  if (query.error !== null && !cards) return <FormErrors error={query.error} onRetry={() => void query.reload()} />;
  if (!cards) return <LoadingState label="Carregando flashcards…" />;
  if (session) return <FlashcardSession cards={session} onReviewed={applyReview} onExit={() => setSession(null)} />;
  if (cards.length === 0)
    return (
      <EmptyState
        icon={Cards}
        title="Nenhum flashcard neste curso"
        description="Quando houver cards para revisar, eles aparecem aqui."
      />
    );

  return (
    <div className="fc-overview">
      <header className="fc-overview__head">
        <span className="eyebrow">{courseTitle}</span>
        <h1>Flashcards</h1>
      </header>

      <section className="card stack">
        <ProgressTally label="Cards já estudados" done={summary.reviewed} total={summary.total} />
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
        <SegmentedTabs<StudyFilter>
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
            <Cards size={18} /> Estudar {plural(filtered.length, "card", "cards")}
          </button>
        </div>
        {filtered.length === 0 && <p className="muted">{EMPTY_FILTER[filter]}</p>}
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
