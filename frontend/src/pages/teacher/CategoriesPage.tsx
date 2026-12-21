import { MagnifyingGlass, Plus, Tag } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { adminApi, type AdminCategory } from "../../api/admin";
import { FormErrors } from "../../components/FormErrors";
import { PageHeader } from "../../components/PageHeader";
import { Dropdown } from "../../components/popover/Dropdown";
import { SplitPage } from "../../components/ScrollPane";
import { SearchField } from "../../components/SearchField";
import { SegmentedTabs } from "../../components/SegmentedTabs";
import { EmptyState, LoadingState } from "../../components/StateViews";
import { CategoryCard, usageOf } from "../../components/teacher/CategoryCard";
import { CategoryForm } from "../../components/teacher/CategoryForm";
import { useQuery } from "../../hooks/useQuery";
import { AppShell } from "../../layout/AppShell";
import { normalizeForSearch } from "../../lib/sanitize";
import { useToast } from "../../toast/ToastContext";

type UsageFilter = "all" | "used" | "unused";
type Sort = "name" | "usage";

const FILTERS: { value: UsageFilter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "used", label: "Em uso" },
  { value: "unused", label: "Sem uso" },
];

const SORTS: { value: Sort; label: string }[] = [
  { value: "name", label: "A–Z" },
  { value: "usage", label: "Mais usadas" },
];

const matchesUsage = (category: AdminCategory, filter: UsageFilter) =>
  filter === "all" || (filter === "used") === usageOf(category) > 0;

export function CategoriesPage() {
  const list = useQuery("admin:categories", () => adminApi.categories.list());
  const toast = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<UsageFilter>("all");
  const [sort, setSort] = useState<Sort>("name");

  const openForm = () => setFormOpen(true);
  const closeForm = () => setFormOpen(false);

  const apply = async (action: Promise<unknown>, success: string) => {
    await action;
    await list.reload();
    toast.success(success);
  };

  const items = list.data?.items ?? null;
  const matching = useMemo(() => {
    const q = normalizeForSearch(query);
    return (items ?? []).filter((c) => !q || normalizeForSearch(c.name).includes(q));
  }, [items, query]);
  const visible = useMemo(
    () =>
      matching
        .filter((c) => matchesUsage(c, filter))
        .sort((a, b) => (sort === "usage" ? usageOf(b) - usageOf(a) : 0) || a.name.localeCompare(b.name, "pt-BR")),
    [matching, filter, sort],
  );

  return (
    <AppShell>
      <SplitPage
        head={
          <>
            <PageHeader
              eyebrow="Painel do professor"
              title="Categorias"
              subtitle="Organize formações, módulos e cursos por tema."
              action={
                !formOpen &&
                items &&
                items.length > 0 && (
                  <button type="button" className="btn btn--primary" onClick={openForm}>
                    <Plus size={18} weight="bold" /> Nova categoria
                  </button>
                )
              }
            />
            {items && items.length > 0 && (
              <div className="list-toolbar">
                <SearchField
                  value={query}
                  onChange={setQuery}
                  placeholder="Buscar…"
                  aria-label="Buscar categoria por nome"
                />
                <SegmentedTabs
                  inline
                  label="Filtrar por uso"
                  value={filter}
                  onChange={setFilter}
                  options={FILTERS.map((f) => ({
                    ...f,
                    count: matching.filter((c) => matchesUsage(c, f.value)).length,
                  }))}
                />
                <Dropdown<Sort>
                  size="sm"
                  className="list-toolbar__sort"
                  label="Ordenar"
                  value={sort}
                  onChange={setSort}
                  options={SORTS}
                />
              </div>
            )}
          </>
        }
      >
        {formOpen && (
          <section className="card stack">
            <h2 className="section-title">Nova categoria</h2>
            <CategoryForm
              onCancel={closeForm}
              onSubmit={async (input) => {
                await apply(adminApi.categories.create(input), `Categoria “${input.name}” criada`);
                closeForm();
              }}
            />
          </section>
        )}

        {list.error !== null && !items && <FormErrors error={list.error} onRetry={() => void list.reload()} />}
        {list.loading && !items && <LoadingState label="Carregando categorias…" />}
        {items && items.length === 0 && !formOpen && (
          <EmptyState
            icon={Tag}
            title="Nenhuma categoria ainda"
            description="Categorias ajudam o aluno a encontrar formações, módulos e cursos."
            action={
              <button type="button" className="btn btn--primary" onClick={openForm}>
                <Plus size={18} weight="bold" /> Nova categoria
              </button>
            }
          />
        )}
        {items && items.length > 0 && visible.length === 0 && (
          <EmptyState
            icon={MagnifyingGlass}
            title="Nada por aqui"
            description="Nenhuma categoria com esse filtro ou busca."
          />
        )}

        {visible.length > 0 && (
          <ul className="category-grid">
            {visible.map((category) => (
              <CategoryCard
                key={category.id}
                category={category}
                onUpdate={(input) => apply(adminApi.categories.update(category.id, input), "Categoria atualizada")}
                onDelete={() =>
                  apply(adminApi.categories.remove(category.id), `Categoria “${category.name}” excluída`)
                }
              />
            ))}
          </ul>
        )}
      </SplitPage>
    </AppShell>
  );
}
