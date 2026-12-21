import { PencilSimple, Trash } from "@phosphor-icons/react";
import { useState, type CSSProperties } from "react";
import type { AdminCategory } from "../../api/admin";
import { useConfirm } from "../../dialog/ConfirmContext";
import { useAction } from "../../hooks/useAction";
import { plural } from "../../lib/plural";
import { categoryStyle } from "../categories";
import { IconButton } from "../IconButton";
import { LevelShape } from "../LevelShape";
import { Spinner } from "../Spinner";
import { CategoryForm, type CategoryInput } from "./CategoryForm";

export const usageOf = (category: AdminCategory) => category.usage ?? 0;

export function CategoryCard({
  category,
  onUpdate,
  onDelete,
}: {
  category: AdminCategory;
  onUpdate: (input: CategoryInput) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const confirm = useConfirm();
  const style = categoryStyle(category);
  const usage = usageOf(category);

  const [remove, removing] = useAction(async () => {
    const ok = await confirm({
      title: `Excluir a categoria “${category.name}”?`,
      description: usage
        ? `Ela sai de ${plural(usage, "item que a usa", "itens que a usam")} hoje. Não dá para desfazer.`
        : "Nenhum item usa esta categoria. Não dá para desfazer.",
      confirmLabel: "Excluir categoria",
      tone: "danger",
      icon: Trash,
    });
    if (ok) await onDelete();
  });

  if (editing) {
    return (
      <li
        className="category-card category-card--editing"
        style={{ "--cat": style.color, "--cat-bg": style.bg } as CSSProperties}
      >
        <CategoryForm
          category={category}
          onCancel={() => setEditing(false)}
          onSubmit={async (input) => {
            await onUpdate(input);
            setEditing(false);
          }}
        />
      </li>
    );
  }

  return (
    <li className="category-card">
      <LevelShape level="course" icon={style.icon} category={category} size={40} />
      <span className="category-card__text">
        <span className="category-card__name">{category.name}</span>
        <span className="category-card__usage">{usage} em uso</span>
      </span>
      <span className="category-card__actions">
        <IconButton
          label={`Editar ${category.name}`}
          size="sm"
          className="icon-btn--outline"
          onClick={() => setEditing(true)}
          disabled={removing}
        >
          <PencilSimple size={16} />
        </IconButton>
        <IconButton
          label={`Excluir ${category.name}`}
          size="sm"
          className="icon-btn--outline icon-btn--danger"
          onClick={() => void remove()}
          disabled={removing}
        >
          {removing ? <Spinner size={16} /> : <Trash size={16} />}
        </IconButton>
      </span>
    </li>
  );
}
