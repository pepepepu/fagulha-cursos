import { Check, MagnifyingGlass, Plus, X } from "@phosphor-icons/react";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import type { AdminCategory, ContainerKind } from "../../api/admin";
import { normalizeForSearch as normalize } from "../../lib/sanitize";
import { categoryStyle } from "../categories";
import { handleOptionKeys, usePopover } from "../popover/usePopover";

export const MAX_CATEGORIES: Record<ContainerKind, number> = { formations: 3, modules: 5, courses: 3 };

const MENU_WIDTH = 320;
const MENU_HEIGHT = 340;

/*
 * Escolha de categorias em duas partes: só as escolhidas aparecem (como etiquetas
 * removíveis) e o resto fica num menu com busca. Assim a tela não cresce junto
 * com a quantidade de categorias cadastradas.
 */
export function CategoryPicker({
  categories,
  value,
  onChange,
  max,
}: {
  categories: AdminCategory[];
  value: string[];
  onChange: (ids: string[]) => void;
  max: number;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const labelId = useId();
  const full = value.length >= max;

  const close = (focusTrigger = true) => {
    setOpen(false);
    setQuery("");
    if (focusTrigger) triggerRef.current?.focus();
  };
  const { rootRef, triggerRef, placement } = usePopover(open, () => close(false), {
    width: MENU_WIDTH,
    height: MENU_HEIGHT,
  });

  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const selected = value.map((id) => byId.get(id)).filter((c): c is AdminCategory => Boolean(c));
  const visible = useMemo(() => {
    const q = normalize(query.trim());
    return q ? categories.filter((c) => normalize(c.name).includes(q)) : categories;
  }, [categories, query]);

  useEffect(() => {
    if (open) searchRef.current?.focus({ preventScroll: true });
  }, [open]);

  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((v) => v !== id) : full ? value : [...value, id]);

  return (
    <div className="category-picker" role="group" aria-labelledby={labelId}>
      <span id={labelId} className="field__label">
        Categorias <span className="muted">({value.length}/{max})</span>
      </span>

      <div ref={rootRef} className="category-picker__row">
        {selected.map((category, index) => {
          const style = categoryStyle(category);
          const Icon = style.icon;
          return (
            <span
              key={category.id}
              className="badge category-picker__chip"
              style={{ "--cat": style.color, "--cat-bg": style.bg } as CSSProperties}
            >
              <Icon size={14} weight="duotone" aria-hidden="true" />
              {category.name}
              {index === 0 && <span className="category-picker__main">principal</span>}
              <button
                type="button"
                className="category-picker__remove"
                aria-label={`Remover ${category.name}`}
                onClick={() => toggle(category.id)}
              >
                <X size={12} weight="bold" />
              </button>
            </span>
          );
        })}

        <button
          ref={triggerRef}
          type="button"
          className="pill pill--button category-picker__add"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          onClick={() => (open ? close() : setOpen(true))}
          disabled={categories.length === 0}
        >
          <Plus size={14} weight="bold" aria-hidden="true" />
          {selected.length ? "Editar" : "Escolher categorias"}
        </button>

        {open && (
          <div
            className="popover dropdown__menu category-picker__menu"
            data-up={placement.up || undefined}
            data-right={placement.right || undefined}
            onKeyDown={(event) => handleOptionKeys(event, listRef.current, 1, close)}
          >
            <div className="dropdown__search">
              <MagnifyingGlass size={16} aria-hidden="true" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar categoria…"
                aria-label="Buscar categoria"
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    event.stopPropagation();
                    listRef.current?.querySelector<HTMLElement>('[role="option"]:not([aria-disabled="true"])')?.focus();
                  } else if (event.key === "Enter") {
                    event.preventDefault();
                    const first = visible.find((c) => value.includes(c.id) || !full);
                    if (first) toggle(first.id);
                  }
                }}
              />
            </div>
            <p className="category-picker__hint">
              {full ? `Limite de ${max} atingido. Remova uma para trocar.` : `Escolha até ${max}. A primeira define o ícone.`}
            </p>
            <div
              ref={listRef}
              id={listId}
              className="dropdown__list"
              role="listbox"
              aria-multiselectable="true"
              aria-label="Categorias"
            >
              {visible.length === 0 ? (
                <p className="dropdown__empty">Nada encontrado</p>
              ) : (
                visible.map((category) => {
                  const style = categoryStyle(category);
                  const Icon = style.icon;
                  const isSelected = value.includes(category.id);
                  const disabled = !isSelected && full;
                  return (
                    <button
                      key={category.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      aria-disabled={disabled || undefined}
                      className="dropdown__option category-picker__option"
                      style={{ "--cat": style.color, "--cat-bg": style.bg } as CSSProperties}
                      onClick={() => !disabled && toggle(category.id)}
                    >
                      <span className="category-picker__icon">
                        <Icon size={16} weight="duotone" />
                      </span>
                      <span className="dropdown__text">
                        <span className="dropdown__label">{category.name}</span>
                      </span>
                      {isSelected && <Check size={16} weight="bold" className="dropdown__check" aria-hidden="true" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
