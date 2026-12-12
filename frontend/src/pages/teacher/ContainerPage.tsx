import { ArrowLeft, MagnifyingGlass, Plus } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { Link, NavLink, useNavigate, useParams } from "react-router";
import { adminApi, type AdminContainer, type ContainerKind } from "../../api/admin";
import { LEVEL_ICON } from "../../components/CatalogCard";
import { categoryStyle } from "../../components/categories";
import { FormErrors } from "../../components/FormErrors";
import { GradualBlur } from "../../components/GradualBlur";
import { LevelShape } from "../../components/LevelShape";
import { SegmentedTabs } from "../../components/SegmentedTabs";
import { EmptyState, LoadingState } from "../../components/StateViews";
import { StatusPill } from "../../components/teacher/StatusPill";
import { useQuery } from "../../hooks/useQuery";
import { AppShell, useShell } from "../../layout/AppShell";
import { normalizeForSearch } from "../../lib/sanitize";
import { ContainerEditor } from "./ContainerEditor";
import { KIND_META, STATUS_LABEL, statusOf, type Status } from "./teacherMeta";

export function ContainerPage({ kind }: { kind: ContainerKind }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const list = useQuery(`admin:list:${kind}`, () => adminApi.list(kind));

  return (
    <AppShell
      key={kind}
      initialMobilePane={id ? "content" : "list"}
      listScroll="content"
      list={
        <ContainerList
          kind={kind}
          items={list.data?.items ?? null}
          loading={list.loading}
          error={list.error}
          selectedId={id}
        />
      }
    >
      {id ? (
        <ContainerEditor
          key={id}
          kind={kind}
          id={id}
          onSaved={(saved) => {
            void list.reload();
            if (id === "new") navigate(`/teacher/${kind}/${saved.id}`, { replace: true });
          }}
          onDeleted={() => {
            void list.reload();
            navigate(`/teacher/${kind}`, { replace: true });
          }}
          onCancelNew={() => navigate(`/teacher/${kind}`, { replace: true })}
        />
      ) : (
        <NothingSelected kind={kind} />
      )}
    </AppShell>
  );
}

type Filter = Status | "all";
const FILTERS: Filter[] = ["all", "published", "draft", "archived"];

function ContainerList({
  kind,
  items,
  loading,
  error,
  selectedId,
}: {
  kind: ContainerKind;
  items: AdminContainer[] | null;
  loading: boolean;
  error: unknown;
  selectedId?: string;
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
    <div className="list-pane">
      <div className="list-pane__head">
        <div className="list-pane__title-row">
          <div>
            <span className="eyebrow">Gerenciar</span>
            <h2>
              {meta.title}
              {items && <span className="count-pill" title={`${total} no total`}>{total}</span>}
            </h2>
          </div>
          <Link to={`/teacher/${kind}/new`} className="btn btn--primary" onClick={showContent}>
            <Plus size={18} weight="bold" /> Novo
          </Link>
        </div>

        <div className="search-hero">
          <MagnifyingGlass size={18} className="search-hero__icon" aria-hidden="true" />
          <input
            className="input"
            style={{ paddingLeft: 44 }}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Filtrar ${meta.title.toLowerCase()}…`}
            aria-label={`Filtrar ${meta.title.toLowerCase()}`}
          />
        </div>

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
      </div>

      <div className="list-pane__body scroll-area">
        {error !== null && <FormErrors error={error} />}
        {items === null && loading && <LoadingState label={`Carregando ${meta.title.toLowerCase()}…`} />}

        {items !== null && visible.length === 0 && (
          <EmptyState
            level={total === 0 ? meta.level : undefined}
            icon={total === 0 ? meta.icon : MagnifyingGlass}
            title={total === 0 ? `Nenhum${meta.article === "a" ? "a" : ""} ${meta.singular} ainda` : "Nada por aqui"}
            description={
              total === 0
                ? `Crie ${meta.article === "a" ? "a primeira" : "o primeiro"} para começar.`
                : "Nenhum item com esse filtro ou busca."
            }
            action={
              total === 0 ? (
                <Link to={`/teacher/${kind}/new`} className="btn btn--primary" onClick={showContent}>
                  <Plus size={18} weight="bold" /> {meta.newLabel}
                </Link>
              ) : undefined
            }
          />
        )}

        <div className="admin-list">
          {visible.map((item) => {
            const main = item.categories[0];
            return (
              <NavLink
                key={item.id}
                to={`/teacher/${kind}/${item.id}`}
                className="admin-list__item"
                aria-current={item.id === selectedId ? "page" : undefined}
                onClick={showContent}
              >
                <LevelShape
                  level={meta.level}
                  icon={main ? categoryStyle(main).icon : LEVEL_ICON[meta.level]}
                  category={main}
                  size={38}
                />
                <span className="admin-list__text">
                  <span className="admin-list__title">{item.title}</span>
                  <span className="admin-list__meta">
                    <StatusPill item={item} />
                    <span>
                      {item.childCount} {item.childCount === 1 ? meta.childSingular : `${meta.childSingular}s`}
                    </span>
                  </span>
                </span>
              </NavLink>
            );
          })}
        </div>
      </div>
      <GradualBlur
        position="bottom"
        height="3.5rem"
        strength={1.2}
        layers={6}
        autoHide
        zIndex={2}
        tint="color-mix(in srgb, var(--panel) 80%, transparent)"
        style={{ left: -16, right: -16 }}
      />
    </div>
  );
}

function NothingSelected({ kind }: { kind: ContainerKind }) {
  const meta = KIND_META[kind];
  const { showList } = useShell();
  return (
    <div className="page page--fill">
      <button type="button" className="btn btn--ghost mobile-only" onClick={showList}>
        <ArrowLeft size={18} /> {meta.title}
      </button>
      <EmptyState
        level={meta.level}
        icon={meta.icon}
        title={`Escolha ${meta.article === "a" ? "uma" : "um"} ${meta.singular} na lista`}
        description={`Ou crie ${meta.article === "a" ? "uma nova" : "um novo"}.`}
        action={
          <Link to={`/teacher/${kind}/new`} className="btn btn--primary">
            <Plus size={18} weight="bold" /> {meta.newLabel}
          </Link>
        }
      />
    </div>
  );
}
