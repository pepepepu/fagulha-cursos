import { MagnifyingGlass, Plus } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { Link, NavLink, useNavigate, useParams } from "react-router";
import { adminApi, type AdminContainer, type ContainerKind } from "../../api/admin";
import { LEVEL_ICON } from "../../components/CatalogCard";
import { categoryStyle } from "../../components/categories";
import { FormErrors } from "../../components/FormErrors";
import { ListPane } from "../../components/ScrollPane";
import { LevelShape } from "../../components/LevelShape";
import { SearchField } from "../../components/SearchField";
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
        <NothingSelected kind={kind} total={list.data?.items.length ?? null} />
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
      {error !== null && <FormErrors error={error} />}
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
    </ListPane>
  );
}

function NothingSelected({ kind, total }: { kind: ContainerKind; total: number | null }) {
  const meta = KIND_META[kind];
  const feminine = meta.article === "a";
  if (total === null) return <div className="page page--fill" />;

  return (
    <div className="page page--fill">
      {total === 0 ? (
        <EmptyState
          level={meta.level}
          icon={meta.icon}
          title={`Crie ${feminine ? "sua primeira" : "seu primeiro"} ${meta.singular}`}
          description="O que estiver em rascunho não aparece para os alunos."
          action={
            <Link to={`/teacher/${kind}/new`} className="btn btn--primary">
              <Plus size={18} weight="bold" /> {meta.newLabel}
            </Link>
          }
        />
      ) : (
        <EmptyState
          level={meta.level}
          icon={meta.icon}
          title={`Escolha ${feminine ? "uma" : "um"} ${meta.singular}`}
          description={`Selecione na lista à esquerda ou clique no + acima dela para criar ${feminine ? "outra" : "outro"}.`}
        />
      )}
    </div>
  );
}
