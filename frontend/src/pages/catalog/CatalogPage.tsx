import { MagnifyingGlass, Rows, SealCheck, SquaresFour, type Icon } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useAuth } from "../../auth/useAuth";
import { CatalogCards } from "../../components/CatalogCard";
import { CategoryBadge } from "../../components/CategoryBadge";
import { CategoryChips } from "../../components/CategoryChips";
import { FormErrors } from "../../components/FormErrors";
import { LEVEL_ICON, LEVEL_TITLE, type Level } from "../../components/LevelShape";
import { PageHeader } from "../../components/PageHeader";
import { SplitPage } from "../../components/ScrollPane";
import { SearchField } from "../../components/SearchField";
import { SegmentedTabs } from "../../components/SegmentedTabs";
import { StaggerList } from "../../components/StaggerList";
import { EmptyState, LoadingState } from "../../components/StateViews";
import { useCatalog } from "../../hooks/useCatalog";
import { AppShell } from "../../layout/AppShell";
import { CATALOG_ITEMS, type CatalogItem } from "../../lib/catalogItems";
import { normalizeForSearch } from "../../lib/sanitize";
import { groupByCategory } from "../../lib/search";
import { readStorage, writeStorage } from "../../lib/storage";

type Scope = "all" | "enrolled";

const COPY: Record<Level, { subtitle: string; empty: string; emptyEnrolled: string }> = {
  formation: {
    subtitle: "Caminhos completos, do zero ao avançado.",
    empty: "Nenhuma formação publicada ainda.",
    emptyEnrolled: "Você ainda não está em nenhuma formação",
  },
  module: {
    subtitle: "Cursos reunidos em torno de um tema.",
    empty: "Nenhum módulo publicado ainda.",
    emptyEnrolled: "Você ainda não está em nenhum módulo",
  },
  course: {
    subtitle: "Sequências de aulas para estudar no seu ritmo.",
    empty: "Nenhum curso publicado ainda.",
    emptyEnrolled: "Você ainda não está em nenhum curso",
  },
};

const VIEWS: { grouped: boolean; label: string; icon: Icon }[] = [
  { grouped: false, label: "Grade", icon: SquaresFour },
  { grouped: true, label: "Agrupar por categoria", icon: Rows },
];

const GROUP_KEY = "elux:catalog-grouped";

const inCategory = (item: CatalogItem, slug: string | null) =>
  slug === null || item.categories.some((category) => category.slug === slug);

function matchesText(item: CatalogItem, query: string) {
  const needle = normalizeForSearch(query);
  return [item.title, ...item.categories.map((c) => c.name)].some((text) => normalizeForSearch(text).includes(needle));
}

export function CatalogPage({ level }: { level: Level }) {
  const copy = COPY[level];
  const title = LEVEL_TITLE[level];
  const { data, error, reload } = useCatalog();
  const [category, setCategory] = useState<string | null>(null);
  const [scope, setScope] = useState<Scope>("all");
  const [query, setQuery] = useState("");
  const [grouped, setGrouped] = useState(() => readStorage(GROUP_KEY, false));

  const items = useMemo(() => (data ? CATALOG_ITEMS[level](data) : []), [data, level]);
  const results = useMemo(() => {
    const categories = data?.categories ?? [];
    const matching = items.filter((item) => matchesText(item, query));
    const scoped = scope === "enrolled" ? matching.filter((item) => item.isEnrolled) : matching;
    const inSelected = matching.filter((item) => inCategory(item, category));
    const visible = scoped.filter((item) => inCategory(item, category));
    return {
      visible,
      total: scoped.length,
      scopeCounts: { all: inSelected.length, enrolled: inSelected.filter((item) => item.isEnrolled).length },
      categories: categories
        .map((c) => ({ category: c, count: scoped.filter((item) => inCategory(item, c.slug)).length }))
        .filter(({ category: c, count }) => count > 0 || c.slug === category),
      groups: groupByCategory(
        visible,
        categories.filter((c) => category === null || c.slug === category),
      ),
    };
  }, [data, items, query, scope, category]);

  const { visible, groups, scopeCounts } = results;
  const neverEnrolled = scope === "enrolled" && !items.some((item) => item.isEnrolled);
  const searchLabel = `Buscar em ${title.toLowerCase()}`;

  const clearFilters = () => {
    setScope("all");
    setCategory(null);
    setQuery("");
  };

  const changeView = (next: boolean) => {
    setGrouped(next);
    writeStorage(GROUP_KEY, next);
  };

  return (
    <AppShell>
      <SplitPage
        head={
          <>
            <PageHeader eyebrow="Catálogo" title={title} subtitle={copy.subtitle} />

            {items.length > 0 && (
              <div className="catalog-filters">
                <div className="list-toolbar">
                  <SegmentedTabs<Scope>
                    inline
                    label="Filtrar por matrícula"
                    value={scope}
                    onChange={setScope}
                    options={[
                      { value: "all", label: "Todos", count: scopeCounts.all },
                      { value: "enrolled", label: "Matriculados", count: scopeCounts.enrolled },
                    ]}
                  />
                  <SearchField value={query} onChange={setQuery} placeholder={`${searchLabel}…`} aria-label={searchLabel} />
                  <div className="view-toggle" role="group" aria-label="Visualização">
                    {VIEWS.map(({ grouped: value, label, icon: Glyph }) => (
                      <button
                        key={label}
                        type="button"
                        className="view-toggle__btn"
                        aria-pressed={grouped === value}
                        onClick={() => changeView(value)}
                        title={label}
                      >
                        <Glyph size={18} weight={grouped === value ? "duotone" : "regular"} />
                        <span className="visually-hidden">{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <CategoryChips
                  total={results.total}
                  categories={results.categories}
                  selected={category}
                  onSelect={setCategory}
                />
              </div>
            )}
          </>
        }
      >
        {!data && error === null && <LoadingState label={`Carregando ${title.toLowerCase()}…`} />}
        {!data && error !== null && <FormErrors error={error} onRetry={() => void reload()} />}

        {data && items.length === 0 && <CatalogEmpty level={level} message={copy.empty} />}

        {items.length > 0 && visible.length === 0 && (
          <EmptyState
            icon={scope === "enrolled" && !query ? SealCheck : MagnifyingGlass}
            title={neverEnrolled ? copy.emptyEnrolled : "Nada neste recorte"}
            description={
              neverEnrolled
                ? "Abra um item do catálogo e use Matricule-se para vê-lo aqui."
                : `${scope === "enrolled" ? "Nenhuma matrícula sua" : "Nenhum item"} combina com a categoria ou a busca escolhida.`
            }
            action={
              <button type="button" className="btn" onClick={clearFilters}>
                {neverEnrolled ? "Ver todo o catálogo" : "Limpar filtros"}
              </button>
            }
          />
        )}

        {visible.length > 0 && grouped && (
          <StaggerList animationKey={`${level}-${scope}-${category}-grouped`} className="catalog-groups">
            {groups.map((group) => (
              <section key={group.category?.slug ?? "none"} className="catalog-group">
                <header className="catalog-group__header">
                  {group.category ? <CategoryBadge {...group.category} /> : <span className="pill">Sem categoria</span>}
                  <span className="muted">{group.items.length}</span>
                </header>
                <div className="catalog-grid">
                  <CatalogCards level={level} items={group.items} />
                </div>
              </section>
            ))}
          </StaggerList>
        )}

        {visible.length > 0 && !grouped && (
          <StaggerList animationKey={`${level}-${scope}-${category}-flat`} className="catalog-grid">
            <CatalogCards level={level} items={visible} />
          </StaggerList>
        )}
      </SplitPage>
    </AppShell>
  );
}

function CatalogEmpty({ level, message }: { level: Level; message: string }) {
  const { user } = useAuth();
  return (
    <EmptyState
      level={level}
      icon={LEVEL_ICON[level]}
      title={message}
      description={
        user?.role === "TEACHER" ? (
          <>
            Crie e publique conteúdo no <Link to="/teacher">Painel do professor</Link>.
          </>
        ) : (
          "Assim que o professor publicar, aparece aqui."
        )
      }
    />
  );
}
