import { MagnifyingGlass } from "@phosphor-icons/react";
import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { CatalogCard, learnPath, plural } from "../../components/CatalogCard";
import { CategoryBadge } from "../../components/CategoryBadge";
import { FormErrors } from "../../components/FormErrors";
import type { Level } from "../../components/LevelShape";
import { StaggerList } from "../../components/StaggerList";
import { useCatalog } from "../../hooks/useCatalog";
import { AppShell } from "../../layout/AppShell";
import { SplitPage } from "../../components/ScrollPane";
import { cleanText } from "../../lib/sanitize";
import { searchCatalog } from "../../lib/search";
import { LoadingState } from "../../components/StateViews";

const SUGGESTIONS = ["UIUX", "Front-end", "API", "Banco de dados", "Git"];

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const { data, loading, error } = useCatalog();

  const results = useMemo(() => (data ? searchCatalog(data, query) : null), [data, query]);

  const setQuery = (value: string) => {
    const clean = cleanText(value).slice(0, 120);
    setParams(clean ? { q: value.slice(0, 120) } : {}, { replace: true });
  };

  return (
    <AppShell>
      <SplitPage
        head={
          <>
            <header className="page-head">
              <div>
                <span className="eyebrow">Busca global</span>
                <h1>O que você quer estudar?</h1>
              </div>
            </header>

            <div className="search-hero">
              <MagnifyingGlass size={22} className="search-hero__icon" aria-hidden="true" />
              <input
                className="input search-hero__input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Busque por título ou categoria (ex.: UIUX, react hooks)"
                aria-label="Buscar formações, módulos e cursos"
                autoFocus
                maxLength={120}
              />
            </div>

            {!query && (
              <div className="badge-row" aria-label="Sugestões">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" className="pill pill--button" onClick={() => setQuery(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
          </>
        }
      >
        {loading && !data && <LoadingState label="Carregando o catálogo…" />}
        {error !== null && <FormErrors error={error} />}

        {results && query && (
          <>
            <p className="muted" role="status">
              {results.total === 0
                ? `Nada encontrado para “${results.query}”.`
                : `${plural(results.total, "resultado", "resultados")} para “${results.query}”.`}
            </p>

            {results.matchedCategories.length > 0 && (
              <div className="badge-row">
                <span className="muted">Categorias:</span>
                {results.matchedCategories.map((c) => (
                  <CategoryBadge key={c.slug} {...c} />
                ))}
              </div>
            )}

            <StaggerList animationKey={results.query} className="catalog-groups">
              <ResultSection
                level="formation"
                items={results.formations.map((f) => ({ ...f, meta: plural(f.moduleCount, "módulo", "módulos") }))}
              />
              <ResultSection
                level="module"
                items={results.modules.map((m) => ({
                  ...m,
                  meta: plural(m.courseCount, "curso", "cursos"),
                  parents: m.formations,
                }))}
              />
              <ResultSection
                level="course"
                items={results.courses.map((c) => ({
                  ...c,
                  meta: plural(c.lessonCount, "aula", "aulas"),
                  parents: c.modules,
                }))}
              />
            </StaggerList>
          </>
        )}
      </SplitPage>
    </AppShell>
  );
}

const SECTION_TITLE: Record<Level, string> = { formation: "Formações", module: "Módulos", course: "Cursos" };

function ResultSection({
  level,
  items,
}: {
  level: Level;
  items: {
    id: string;
    title: string;
    description: string | null;
    categories: { slug: string; name: string }[];
    meta: string;
    parents?: { id: string; title: string }[];
    isEnrolled?: boolean;
  }[];
}) {
  if (items.length === 0) return null;
  return (
    <section className="catalog-group" aria-label={SECTION_TITLE[level]}>
      <header className="catalog-group__header">
        <h2 className="catalog-group__title">{SECTION_TITLE[level]}</h2>
        <span className="muted">{items.length}</span>
      </header>
      <div className="catalog-grid">
        {items.map((item) => (
          <CatalogCard key={item.id} level={level} {...item} to={learnPath(level, item.id)} />
        ))}
      </div>
    </section>
  );
}
