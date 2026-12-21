import { MagnifyingGlass, Plus } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { Link, NavLink } from "react-router";
import type { AdminContainer, ContainerKind } from "../../api/admin";
import { useShell } from "../../layout/AppShell";
import { plural } from "../../lib/plural";
import { normalizeForSearch } from "../../lib/sanitize";
import { FormErrors } from "../FormErrors";
import { LevelShape } from "../LevelShape";
import { ListPane } from "../ScrollPane";
import { SearchField } from "../SearchField";
import { SegmentedTabs } from "../SegmentedTabs";
import { EmptyState, LoadingState } from "../StateViews";
import { KIND_META, STATUS_LABEL, statusOf, type Status } from "./meta";
import { StatusPill } from "./StatusPill";

type Filter = Status | "all";
const FILTERS: Filter[] = ["all", "published", "draft", "archived"];

export function ContainerList({
  kind,
  items,
  loading,
  error,
  selectedId,
  onReload,
}: {
  kind: ContainerKind;
  items: AdminContainer[] | null;
  loading: boolean;
  error: unknown;
  selectedId?: string;
  onReload: () => void;
}) {
  const meta = KIND_META[kind];
  const { showContent } = useShell();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const matching = useMemo(() => {
    const q = normalizeForSearch(query);
    return (items ?? []).filter(
      (item) => !q || normalizeForSearch(`${item.title} ${item.categories.map((c) => c.name).join(" ")}`).includes(q),
    );
  }, [items, query]);

  const counts = useMemo(() => {
    const result: Record<Filter, number> = { all: matching.length, published: 0, draft: 0, archived: 0 };
    matching.forEach((item) => (result[statusOf(item)] += 1));
    return result;
  }, [matching]);

  const visible = filter === "all" ? matching : matching.filter((item) => statusOf(item) === filter);
  const total = items?.length ?? 0;

  return (
    <ListPane
      head={
        <>
          <div className="list-pane__title-row">
            <div>
              <span className="eyebrow">Gerenciar</span>
              <h2>
                {meta.title}
                {items && <span className="count-pill" title={`${total} no total`}>{total}</span>}
              </h2>
            </div>
            <Link
              to={`/teacher/${kind}/new`}
              className="icon-btn icon-btn--primary"
              aria-label={meta.newLabel}
              title={meta.newLabel}
              onClick={showContent}
            >
              <Plus size={18} weight="bold" aria-hidden="true" />
            </Link>
          </div>

          <SearchField
            value={query}
            onChange={setQuery}
            placeholder={`Filtrar ${meta.title.toLowerCase()}…`}
            aria-label={`Filtrar ${meta.title.toLowerCase()}`}
          />

          <SegmentedTabs
            label="Filtrar por situação"
            value={filter}
            onChange={setFilter}
            options={FILTERS.map((f) => ({
              value: f,
              label: f === "all" ? "Todos" : STATUS_LABEL[f],
              count: items ? counts[f] : undefined,
            }))}
          />
        </>
      }
    >
      {error !== null && items === null && <FormErrors error={error} onRetry={onReload} />}
      {items === null && loading && <LoadingState label={`Carregando ${meta.title.toLowerCase()}…`} />}

      {items !== null && visible.length === 0 && (
        <EmptyState
          level={total === 0 ? meta.level : undefined}
          icon={total === 0 ? meta.icon : MagnifyingGlass}
          title={total === 0 ? `Nenhum${meta.article === "a" ? "a" : ""} ${meta.singular} ainda` : "Nada por aqui"}
          description={
            total === 0
              ? `Use o + acima para criar ${meta.article === "a" ? "a primeira" : "o primeiro"}.`
              : "Nenhum item com esse filtro ou busca."
          }
        />
      )}

      <div className="admin-list">
        {visible.map((item) => (
          <NavLink
            key={item.id}
            to={`/teacher/${kind}/${item.id}`}
            className="admin-list__item"
            aria-current={item.id === selectedId ? "page" : undefined}
            onClick={showContent}
          >
            <LevelShape level={meta.level} category={item.categories[0]} size={38} />
            <span className="admin-list__text">
              <span className="admin-list__title">{item.title}</span>
              <span className="admin-list__meta">
                <StatusPill item={item} />
                <span>{plural(item.childCount, meta.childSingular, meta.childPlural)}</span>
              </span>
            </span>
          </NavLink>
        ))}
      </div>
    </ListPane>
  );
}
