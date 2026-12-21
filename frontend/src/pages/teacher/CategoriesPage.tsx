import { Check, MagnifyingGlass, PencilSimple, Plus, Tag, Trash, X } from "@phosphor-icons/react";
import { useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { adminApi, type AdminCategory } from "../../api/admin";
import { CategoryBadge } from "../../components/CategoryBadge";
import { FormErrors } from "../../components/FormErrors";
import { LevelShape } from "../../components/LevelShape";
import { PageHeader } from "../../components/PageHeader";
import { Dropdown } from "../../components/popover/Dropdown";
import { SearchField } from "../../components/SearchField";
import { SegmentedTabs } from "../../components/SegmentedTabs";
import { categoryStyle } from "../../components/categories";
import { IconButton } from "../../components/IconButton";
import { EmptyState, LoadingState } from "../../components/StateViews";
import { ColorPicker } from "../../components/teacher/ColorPicker";
import { IconPicker } from "../../components/teacher/IconPicker";
import { useQuery } from "../../hooks/useQuery";
import { AppShell } from "../../layout/AppShell";
import { SplitPage } from "../../components/ScrollPane";
import { cleanText, normalizeForSearch } from "../../lib/sanitize";
import { useToast } from "../../toast/ToastContext";
import { useConfirm } from "../../dialog/ConfirmContext";
import { Spinner } from "../../components/Spinner";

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

const usageOf = (category: AdminCategory) => category.usage ?? 0;
const matchesUsage = (category: AdminCategory, filter: UsageFilter) =>
  filter === "all" || (filter === "used") === usageOf(category) > 0;

export function CategoriesPage() {
  const list = useQuery("admin:categories", () => adminApi.categories.list());
  const toast = useToast();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<UsageFilter>("all");
  const [sort, setSort] = useState<Sort>("name");

  const openForm = () => setFormOpen(true);
  const closeForm = () => {
    setFormOpen(false);
    setName("");
    setIcon(null);
    setColor(null);
  };

  const run = async (action: () => Promise<unknown>, success: string) => {
    try {
      await action();
      await list.reload();
      toast.success(success);
    } catch (err) {
      toast.error(err);
      throw err;
    }
  };

  const create = (event: FormEvent) => {
    event.preventDefault();
    const clean = cleanText(name);
    if (!clean) return;
    setCreating(true);
    run(() => adminApi.categories.create({ name: clean, icon, color }), `Categoria “${clean}” criada`)
      .then(closeForm)
      .catch(() => {})
      .finally(() => setCreating(false));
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
          <form
            className="card stack"
            onSubmit={create}
            onKeyDown={(e) => {
              if (e.key === "Escape" && !creating) closeForm();
            }}
          >
            <h2 className="section-title">Nova categoria</h2>
            <div className="inline-form">
              <ColorPicker value={color} onChange={setColor} />
              <IconPicker value={icon} onChange={setIcon} color={color} />
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nome (ex.: Acessibilidade)"
                aria-label="Nome da nova categoria"
                maxLength={40}
                autoFocus
              />
              <button type="submit" className="btn btn--primary" disabled={!name.trim() || creating}>
                {creating ? <Spinner /> : <Check size={18} weight="bold" />} {creating ? "Criando…" : "Criar"}
              </button>
              <IconButton label="Cancelar" onClick={closeForm} disabled={creating}>
                <X size={18} />
              </IconButton>
            </div>
            <div className="category-form__preview muted" aria-hidden="true">
              Prévia <CategoryBadge slug="" name={cleanText(name) || "Nova categoria"} icon={icon} color={color} />
            </div>
          </form>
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
                onUpdate={(input) => run(() => adminApi.categories.update(category.id, input), "Categoria atualizada")}
                onDelete={() =>
                  run(() => adminApi.categories.remove(category.id), `Categoria “${category.name}” excluída`).catch(() => {})
                }
              />
            ))}
          </ul>
        )}
      </SplitPage>
    </AppShell>
  );
}

function CategoryCard({
  category,
  onUpdate,
  onDelete,
}: {
  category: AdminCategory;
  onUpdate: (input: { name: string; icon: string | null; color: string | null }) => Promise<unknown>;
  onDelete: () => Promise<unknown>;
}) {
  const [editing, setEditing] = useState(false);
  const confirm = useConfirm();
  const [name, setName] = useState(category.name);
  const [icon, setIcon] = useState<string | null>(category.icon);
  const [color, setColor] = useState<string | null>(category.color);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const startEditing = () => {
    setName(category.name);
    setIcon(category.icon);
    setColor(category.color);
    setEditing(true);
  };

  const save = () => {
    const clean = cleanText(name);
    if (!clean) return;
    setSaving(true);
    onUpdate({ name: clean, icon, color })
      .then(() => setEditing(false))
      .catch(() => {})
      .finally(() => setSaving(false));
  };

  const style = categoryStyle(category);

  const askDelete = async () => {
    const usage = category.usage ?? 0;
    const ok = await confirm({
      title: `Excluir a categoria “${category.name}”?`,
      description: usage
        ? `Ela sai de ${usage} ${usage === 1 ? "item" : "itens"} que a usam hoje. Não dá para desfazer.`
        : "Nenhum item usa esta categoria. Não dá para desfazer.",
      confirmLabel: "Excluir categoria",
      tone: "danger",
      icon: Trash,
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await onDelete();
    } finally {
      setDeleting(false);
    }
  };

  if (editing) {
    return (
      <li className="category-card category-card--editing" style={{ "--cat": style.color, "--cat-bg": style.bg } as CSSProperties}>
        <div className="inline-form">
          <ColorPicker value={color} onChange={setColor} slug={category.slug} />
          <IconPicker value={icon} onChange={setIcon} slug={category.slug} color={color} />
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            aria-label="Nome da categoria"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
              if (e.key === "Escape") setEditing(false);
            }}
          />
          <IconButton label={saving ? "Salvando…" : "Salvar"} onClick={save} disabled={saving || !name.trim()}>
            {saving ? <Spinner /> : <Check size={18} weight="bold" />}
          </IconButton>
          <IconButton label="Cancelar" onClick={() => setEditing(false)} disabled={saving}>
            <X size={18} />
          </IconButton>
        </div>
        <div className="category-form__preview muted" aria-hidden="true">
          Prévia <CategoryBadge slug={category.slug} name={cleanText(name) || category.name} icon={icon} color={color} />
        </div>
      </li>
    );
  }

  return (
    <li className="category-card">
      <LevelShape level="course" icon={style.icon} category={category} size={40} />
      <span className="category-card__text">
        <span className="category-card__name">{category.name}</span>
        <span className="category-card__usage">{usageOf(category)} em uso</span>
      </span>
      <span className="category-card__actions">
        <IconButton label={`Editar ${category.name}`} size="sm" className="icon-btn--outline" onClick={startEditing} disabled={deleting}>
          <PencilSimple size={16} />
        </IconButton>
        <IconButton
          label={deleting ? "Excluindo…" : `Excluir ${category.name}`}
          size="sm"
          className="icon-btn--outline icon-btn--danger"
          onClick={() => void askDelete()}
          disabled={deleting}
        >
          {deleting ? <Spinner size={16} /> : <Trash size={16} />}
        </IconButton>
      </span>
    </li>
  );
}
