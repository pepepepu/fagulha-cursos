import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { CatalogCards } from "../../components/CatalogCard";
import { plural } from "../../lib/plural";
import { CategoryBadge } from "../../components/CategoryBadge";
import { FormErrors } from "../../components/FormErrors";
import { LEVEL_TITLE, type Level } from "../../components/LevelShape";
import { StaggerList } from "../../components/StaggerList";
import { useCatalog } from "../../hooks/useCatalog";
import { AppShell } from "../../layout/AppShell";
import { SearchField } from "../../components/SearchField";
import { PageHeader } from "../../components/PageHeader";
import { SplitPage } from "../../components/ScrollPane";
import { CATALOG_ITEMS, type CatalogItem } from "../../lib/catalogItems";
import { cleanText } from "../../lib/sanitize";
import { searchCatalog } from "../../lib/search";
import { LoadingState } from "../../components/StateViews";

const LEVELS: Level[] = ["formation", "module", "course"];
const SUGGESTIONS = ["UIUX", "Front-end", "API", "Banco de dados", "Git"];

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const { data, error, reload } = useCatalog();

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
            <PageHeader eyebrow="Busca global" title="O que você quer estudar?" />

            <SearchField
              size="lg"
              value={query}
              onChange={setQuery}
              placeholder="Busque por título ou categoria (ex.: UIUX, react hooks)"
              aria-label="Buscar formações, módulos e cursos"
              autoFocus
              maxLength={120}
            />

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
        {!data && error === null && <LoadingState label="Carregando o catálogo…" />}
        {!data && error !== null && <FormErrors error={error} onRetry={() => void reload()} />}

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
              {LEVELS.map((level) => (
                <ResultSection key={level} level={level} items={CATALOG_ITEMS[level](results)} />
              ))}
            </StaggerList>
          </>
        )}
      </SplitPage>
    </AppShell>
  );
}

function ResultSection({ level, items }: { level: Level; items: CatalogItem[] }) {
  if (items.length === 0) return null;
  return (
    <section className="catalog-group" aria-label={LEVEL_TITLE[level]}>
      <header className="catalog-group__header">
        <h2 className="catalog-group__title">{LEVEL_TITLE[level]}</h2>
        <span className="muted">{items.length}</span>
      </header>
      <div className="catalog-grid">
        <CatalogCards level={level} items={items} />
      </div>
    </section>
  );
}
