import { CaretDown, Check, MagnifyingGlass } from "@phosphor-icons/react";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { normalizeForSearch as normalize } from "../../lib/sanitize";
import { focusSelected, handleOptionKeys, usePopover } from "./usePopover";

export type DropdownOption<T extends string> = {
  value: T;
  label: string;
  description?: string;
  icon?: ReactNode;
  disabled?: boolean;
};

type Props<T extends string> = {
  value: T | null;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  label: string;
  placeholder?: string;
  disabled?: boolean;
  searchable?: boolean;
  emptyText?: string;
  size?: "md" | "sm";
  title?: string;
  className?: string;
};


export function Dropdown<T extends string>({
  value,
  options,
  onChange,
  label,
  placeholder = "Selecione…",
  disabled,
  searchable,
  emptyText = "Nenhuma opção",
  size = "md",
  title,
  className,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const close = (focusTrigger = true) => {
    setOpen(false);
    setQuery("");
    if (focusTrigger) triggerRef.current?.focus();
  };
  const { rootRef, triggerRef, menuProps } = usePopover(open, () => close(false));

  const withSearch = searchable ?? options.length > 7;
  const selected = options.find((o) => o.value === value) ?? null;
  const visible = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return options;
    return options.filter((o) => normalize(`${o.label} ${o.description ?? ""}`).includes(q));
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    if (withSearch) searchRef.current?.focus({ preventScroll: true });
    else focusSelected(listRef.current);
  }, [open, withSearch]);

  const choose = (option: DropdownOption<T>) => {
    if (option.disabled) return;
    onChange(option.value);
    close();
  };

  return (
    <div ref={rootRef} className={`dropdown dropdown--${size}${className ? ` ${className}` : ""}`}>
      <button
        ref={triggerRef}
        type="button"
        className="dropdown__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={selected ? `${label}: ${selected.label}` : label}
        title={title}
        disabled={disabled}
        onClick={() => (open ? close() : setOpen(true))}
        onKeyDown={(event) => {
          if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {selected?.icon && <span className="dropdown__icon">{selected.icon}</span>}
        <span className={`dropdown__value${selected ? "" : " dropdown__value--placeholder"}`}>
          {selected?.label ?? placeholder}
        </span>
        <CaretDown size={14} weight="bold" className="dropdown__caret" aria-hidden="true" />
      </button>

      {open && (
        <div
          className="popover dropdown__menu" {...menuProps}
          onKeyDown={(event) => handleOptionKeys(event, listRef.current, 1, close)}
        >
          {withSearch && (
            <div className="dropdown__search">
              <MagnifyingGlass size={16} aria-hidden="true" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar…"
                aria-label={`Buscar em ${label}`}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    event.stopPropagation();
                    listRef.current?.querySelector<HTMLElement>('[role="option"]:not([aria-disabled="true"])')?.focus();
                  } else if (event.key === "Enter") {
                    event.preventDefault();
                    const first = visible.find((o) => !o.disabled);
                    if (first) choose(first);
                  }
                }}
              />
            </div>
          )}
          <div ref={listRef} id={listId} className="dropdown__list" role="listbox" aria-label={label}>
            {visible.length === 0 ? (
              <p className="dropdown__empty">{query ? "Nada encontrado" : emptyText}</p>
            ) : (
              visible.map((option) => {
                const isSelected = option.value === value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={option.disabled || undefined}
                    className="dropdown__option"
                    onClick={() => choose(option)}
                  >
                    {option.icon && <span className="dropdown__icon">{option.icon}</span>}
                    <span className="dropdown__text">
                      <span className="dropdown__label">{option.label}</span>
                      {option.description && <span className="dropdown__desc">{option.description}</span>}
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
  );
}
