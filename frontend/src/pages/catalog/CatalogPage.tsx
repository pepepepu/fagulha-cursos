import { CaretLeft, CaretRight, MagnifyingGlass, Rows, SealCheck, SquaresFour } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import type { Catalog, CategoryRef } from "../../api/catalog";
import { useAuth } from "../../auth/useAuth";
import { CatalogCard, LEVEL_ICON, learnPath } from "../../components/CatalogCard";
import { CategoryBadge } from "../../components/CategoryBadge";
import { categoryStyle } from "../../components/categories";
import { FormErrors } from "../../components/FormErrors";
import { PageHeader } from "../../components/PageHeader";
import { SplitPage } from "../../components/ScrollPane";
import { SearchField } from "../../components/SearchField";
import { SegmentedTabs } from "../../components/SegmentedTabs";
import { JellyRadio, type JellyRadioItem } from "../../components/JellyRadio";
import { type Level } from "../../components/LevelShape";
import { StaggerList } from "../../components/StaggerList";
import { useCatalog } from "../../hooks/useCatalog";
import { AppShell } from "../../layout/AppShell";
import { plural } from "../../lib/plural";
import { normalizeForSearch } from "../../lib/sanitize";
import { readStorage, writeStorage } from "../../lib/storage";
import { groupByCategory } from "../../lib/search";
import { EmptyState, LoadingState } from "../../components/StateViews";

/** Valor do chip "Todas" (slugs de categoria nunca têm sublinhados duplos). */
const ALL = "__todas__";

type Item = {
  id: string;
  title: string;
  description: string | null;
  categories: CategoryRef[];
  meta: string;
  parents?: { id: string; title: string }[];
  isEnrolled?: boolean;
};

type LevelConfig = {
  title: string;
  subtitle: string;
  empty: string;
  emptyEnrolled: string;
  items: (catalog: Catalog) => Item[];
};

const CONFIG: Record<Level, LevelConfig> = {
  formation: {
    title: "Formações",
    subtitle: "Caminhos completos, do zero ao avançado.",
    empty: "Nenhuma formação publicada ainda.",
    emptyEnrolled: "Você ainda não está em nenhuma formação",
    items: (c) =>
      c.formations.map((f) => ({ ...f, meta: plural(f.moduleCount, "módulo", "módulos") })),
  },
  module: {
    title: "Módulos",
    subtitle: "Cursos reunidos em torno de um tema.",
    empty: "Nenhum módulo publicado ainda.",
    emptyEnrolled: "Você ainda não está em nenhum módulo",
    items: (c) =>
      c.modules.map((m) => ({ ...m, meta: plural(m.courseCount, "curso", "cursos"), parents: m.formations })),
  },
  course: {
    title: "Cursos",
    subtitle: "Sequências de aulas para estudar no seu ritmo.",
    empty: "Nenhum curso publicado ainda.",
    emptyEnrolled: "Você ainda não está em nenhum curso",
    items: (c) =>
      c.courses.map((co) => ({ ...co, meta: plural(co.lessonCount, "aula", "aulas"), parents: co.modules })),
  },
};

type Scope = "all" | "enrolled";

const inCategory = (item: Item, slug: string | null) => !slug || item.categories.some((c) => c.slug === slug);

const GROUP_KEY = "elux:catalog-grouped";

export function CatalogPage({ level }: { level: Level }) {
  const config = CONFIG[level];
  const { data, loading, error, reload } = useCatalog();
  const [filter, setFilter] = useState<string | null>(null);
  const [scope, setScope] = useState<Scope>("all");
  const [query, setQuery] = useState("");
  const [grouped, setGrouped] = useState<boolean>(() => readStorage(GROUP_KEY, false));

  const items = useMemo(() => (data ? config.items(data) : []), [data, config]);
  const matching = useMemo(() => {
    const q = normalizeForSearch(query);
    if (!q) return items;
    return items.filter((i) =>
      [i.title, ...i.categories.map((c) => c.name)].some((text) => normalizeForSearch(text).includes(q)),
    );
  }, [items, query]);
  const scoped = useMemo(
    () => (scope === "enrolled" ? matching.filter((i) => i.isEnrolled) : matching),
    [matching, scope],
  );
  const categoriesInUse = useMemo(
    () =>
      (data?.categories ?? [])
        .map((category) => ({ category, count: scoped.filter((i) => inCategory(i, category.slug)).length }))
        .filter((c) => c.count > 0 || c.category.slug === filter),
    [data, scoped, filter],
  );
  const scopeCounts = useMemo(() => {
    const inFilter = matching.filter((i) => inCategory(i, filter));
    return { all: inFilter.length, enrolled: inFilter.filter((i) => i.isEnrolled).length };
  }, [matching, filter]);

  const visibleItems = useMemo(() => scoped.filter((i) => inCategory(i, filter)), [scoped, filter]);
  const hasEnrollments = items.some((i) => i.isEnrolled);
  const clearFilters = () => {
    setScope("all");
    setFilter(null);
    setQuery("");
  };
  const groups = useMemo(
    () =>
      groupByCategory(
        visibleItems,
        (data?.categories ?? []).filter((c) => !filter || c.slug === filter),
      ),
    [visibleItems, data, filter],
  );

  const changeView = (next: boolean) => {
    setGrouped(next);
    writeStorage(GROUP_KEY, next);
  };

  return (
    <AppShell>
      <SplitPage
        head={
          <>
            <PageHeader eyebrow="Catálogo" title={config.title} subtitle={config.subtitle} />

            {data && items.length > 0 && (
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
                  <SearchField
                    value={query}
                    onChange={setQuery}
                    placeholder={`Buscar em ${config.title.toLowerCase()}…`}
                    aria-label={`Buscar em ${config.title.toLowerCase()}`}
                  />
                  <div className="view-toggle" role="group" aria-label="Visualização">
                    <button
                      type="button"
                      className="view-toggle__btn"
                      aria-pressed={!grouped}
                      onClick={() => changeView(false)}
                      title="Grade"
                    >
                      <SquaresFour size={18} weight={grouped ? "regular" : "duotone"} />
                      <span className="visually-hidden">Grade</span>
                    </button>
                    <button
                      type="button"
                      className="view-toggle__btn"
                      aria-pressed={grouped}
                      onClick={() => changeView(true)}
                      title="Agrupar por categoria"
                    >
                      <Rows size={18} weight={grouped ? "duotone" : "regular"} />
                      <span className="visually-hidden">Agrupar por categoria</span>
                    </button>
                  </div>
                </div>
                <CategoryChips
                  total={scoped.length}
                  categories={categoriesInUse}
                  selected={filter}
                  onSelect={setFilter}
                />
              </div>
            )}
          </>
        }
      >
        {loading && !data && <LoadingState label={`Carregando ${config.title.toLowerCase()}…`} />}

        {error !== null && !data && <FormErrors error={error} onRetry={reload} />}

        {data && items.length === 0 && <CatalogEmpty level={level} message={config.empty} />}

        {data && items.length > 0 && visibleItems.length === 0 && (
          <EmptyState
            icon={scope === "enrolled" && !query ? SealCheck : MagnifyingGlass}
            title={scope === "enrolled" && !hasEnrollments ? config.emptyEnrolled : "Nada neste recorte"}
            description={
              scope === "enrolled"
                ? hasEnrollments
                  ? "Nenhuma matrícula sua combina com a categoria ou a busca escolhida."
                  : "Abra um item do catálogo e use Matricule-se para vê-lo aqui."
                : "Nenhum item combina com a categoria ou a busca escolhida."
            }
            action={
              <button type="button" className="btn" onClick={clearFilters}>
                {scope === "enrolled" && !hasEnrollments ? "Ver todo o catálogo" : "Limpar filtros"}
              </button>
            }
          />
        )}

        {visibleItems.length > 0 && grouped && (
          <StaggerList animationKey={`${level}-${scope}-${filter}-grouped`} className="catalog-groups">
            {groups.map((group) => (
              <section key={group.category?.slug ?? "none"} className="catalog-group">
                <header className="catalog-group__header">
                  {group.category ? (
                    <CategoryBadge {...group.category} />
                  ) : (
                    <span className="pill">Sem categoria</span>
                  )}
                  <span className="muted">{group.items.length}</span>
                </header>
                <div className="catalog-grid">
                  {group.items.map((item) => (
                    <CatalogCard key={item.id} level={level} {...item} to={learnPath(level, item.id)} />
                  ))}
                </div>
              </section>
            ))}
          </StaggerList>
        )}

        {visibleItems.length > 0 && !grouped && (
          <StaggerList animationKey={`${level}-${scope}-${filter}-flat`} className="catalog-grid">
            {visibleItems.map((item) => (
              <CatalogCard key={item.id} level={level} {...item} to={learnPath(level, item.id)} />
            ))}
          </StaggerList>
        )}
      </SplitPage>
    </AppShell>
  );
}

function CategoryChips({
  total,
  categories,
  selected,
  onSelect,
}: {
  total: number;
  categories: { category: CategoryRef; count: number }[];
  selected: string | null;
  onSelect: (slug: string | null) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Mantém o chip escolhido à vista quando a fileira rola (no celular ela quase sempre rola).
  useEffect(() => {
    const scroller = scrollRef.current;
    const chip = scroller?.querySelector<HTMLElement>('[data-on="true"]');
    if (!scroller || !chip) return;
    const left = chip.offsetLeft - (scroller.clientWidth - chip.offsetWidth) / 2;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.scrollTo({ left: Math.max(0, left), behavior: reduce ? "auto" : "smooth" });
  }, [selected]);

  // Bordas da fileira: esmaecem só quando há chips escondidos daquele lado.
  const [edges, setEdges] = useState({ start: false, end: false });
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const update = () => {
      const max = scroller.scrollWidth - scroller.clientWidth;
      const next = { start: scroller.scrollLeft > 1, end: scroller.scrollLeft < max - 1 };
      setEdges((prev) => (prev.start === next.start && prev.end === next.end ? prev : next));
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    if (scroller.firstElementChild) observer.observe(scroller.firstElementChild);
    return () => {
      scroller.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  const scrollChips = (direction: 1 | -1) => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.scrollBy({ left: direction * scroller.clientWidth * 0.7, behavior: reduce ? "auto" : "smooth" });
  };

  const items: JellyRadioItem[] = [
    {
      value: ALL,
      label: (
        <>
          Todas <span className="jelly-radio__count">{total}</span>
        </>
      ),
      ariaLabel: `Todas (${total})`,
    },
    ...categories.map(({ category, count }) => {
      const style = categoryStyle(category);
      const Icon = style.icon;
      return {
        value: category.slug,
        icon: <Icon size={16} weight="duotone" aria-hidden="true" />,
        label: (
          <>
            {category.name} <span className="jelly-radio__count">{count}</span>
          </>
        ),
        ariaLabel: `${category.name} (${count})`,
        style: { "--cat": style.color, "--cat-bg": style.bg } as CSSProperties,
      };
    }),
  ];

  return (
    <div className="category-radio" data-fade-start={edges.start || undefined} data-fade-end={edges.end || undefined}>
      <div ref={scrollRef} className="category-radio__scroll">
        <JellyRadio
          ariaLabel="Filtrar por categoria"
          items={items}
          value={selected ?? ALL}
          onChange={(value) => onSelect(value === ALL ? null : value)}
        />
      </div>
      {edges.start && (
        <button
          type="button"
          className="category-radio__nav category-radio__nav--start"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => scrollChips(-1)}
        >
          <CaretLeft size={16} weight="bold" />
        </button>
      )}
      {edges.end && (
        <button
          type="button"
          className="category-radio__nav category-radio__nav--end"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => scrollChips(1)}
        >
          <CaretRight size={16} weight="bold" />
        </button>
      )}
    </div>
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
