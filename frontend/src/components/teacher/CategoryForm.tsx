import { Check, X } from "@phosphor-icons/react";
import { useState, type FormEvent } from "react";
import type { AdminCategory } from "../../api/admin";
import { useAction } from "../../hooks/useAction";
import { cleanText } from "../../lib/sanitize";
import { CategoryBadge } from "../CategoryBadge";
import { IconButton } from "../IconButton";
import { Spinner } from "../Spinner";
import { ColorPicker } from "./ColorPicker";
import { IconPicker } from "./IconPicker";

export type CategoryInput = { name: string; icon: string | null; color: string | null };

export function CategoryForm({
  category,
  onSubmit,
  onCancel,
}: {
  category?: AdminCategory;
  onSubmit: (input: CategoryInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(category?.name ?? "");
  const [icon, setIcon] = useState(category?.icon ?? null);
  const [color, setColor] = useState(category?.color ?? null);
  const cleanName = cleanText(name);
  const [save, saving] = useAction(() => onSubmit({ name: cleanName, icon, color }));
  const glyph = saving ? <Spinner /> : <Check size={18} weight="bold" />;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (cleanName) void save();
  };

  return (
    <form
      className="category-form"
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !saving) onCancel();
      }}
    >
      <div className="inline-form">
        <ColorPicker value={color} onChange={setColor} slug={category?.slug} />
        <IconPicker value={icon} onChange={setIcon} slug={category?.slug} color={color} />
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nome (ex.: Acessibilidade)"
          aria-label={category ? "Nome da categoria" : "Nome da nova categoria"}
          maxLength={40}
          autoFocus
        />
        {category ? (
          <IconButton type="submit" label={saving ? "Salvando…" : "Salvar"} disabled={!cleanName || saving}>
            {glyph}
          </IconButton>
        ) : (
          <button type="submit" className="btn btn--primary" disabled={!cleanName || saving}>
            {glyph} {saving ? "Criando…" : "Criar"}
          </button>
        )}
        <IconButton label="Cancelar" onClick={onCancel} disabled={saving}>
          <X size={18} />
        </IconButton>
      </div>
      <div className="category-form__preview muted" aria-hidden="true">
        Prévia{" "}
        <CategoryBadge
          slug={category?.slug ?? ""}
          name={cleanName || category?.name || "Nova categoria"}
          icon={icon}
          color={color}
        />
      </div>
    </form>
  );
}
