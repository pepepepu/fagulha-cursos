import { ArrowCounterClockwise, CaretDown, MagnifyingGlass } from "@phosphor-icons/react";
import { Fragment, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { normalizeForSearch } from "../../lib/sanitize";
import { categoryStyle } from "../categories";
import { ICON_GROUPS, ICON_GROUP_LABEL, ICON_LIBRARY, type IconGroup } from "../iconLibrary";
import { focusSelected, handleOptionKeys, usePopover } from "../popover/usePopover";

const COLUMNS = 7;

type Option = { name: string | null; label: string; group: IconGroup };
const DEFAULT_OPTION: Option = { name: null, label: "Ícone padrão", group: ICON_GROUPS[0]! };
const OPTIONS: Option[] = [
  DEFAULT_OPTION,
  ...Object.entries(ICON_LIBRARY).map(([name, { label, group }]) => ({ name, label, group })),
];
const GROUPS: IconGroup[] = ICON_GROUPS;

export function IconPicker({
  value,
  onChange,
  slug,
  color,
}: {
  value: string | null;
  onChange: (icon: string | null) => void;
  slug?: string;
  color?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<Option | null>(null);
  const [query, setQuery] = useState("");
  const gridRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const close = (focusTrigger = true) => {
    setOpen(false);
    setHovered(null);
    setQuery("");
    if (focusTrigger) triggerRef.current?.focus();
  };
  const { rootRef, triggerRef, menuProps } = usePopover(open, () => close(false));

  const visible = useMemo(() => {
    const q = normalizeForSearch(query);
    if (!q) return OPTIONS;
    return OPTIONS.filter((o) => normalizeForSearch(`${o.label} ${o.name ?? ""}`).includes(q));
  }, [query]);

  const base = categoryStyle({ slug: slug ?? "", icon: null, color });
  const current = categoryStyle({ slug: slug ?? "", icon: value, color });
  const CurrentIcon = current.icon;
  const DefaultIcon = base.icon;
  const colors = { "--cat": base.color, "--cat-bg": base.bg } as CSSProperties;
  const selectedOption = OPTIONS.find((o) => o.name === value) ?? DEFAULT_OPTION;
  const preview = hovered ?? selectedOption;

  useEffect(() => {
    if (open) focusSelected(gridRef.current);
  }, [open]);

  const choose = (name: string | null) => {
    onChange(name);
    close();
  };

  return (
    <div ref={rootRef} className="icon-select" style={colors}>
      <button
        ref={triggerRef}
        type="button"
        className="icon-select__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`Ícone: ${selectedOption.label}`}
        title={`Ícone: ${selectedOption.label}`}
        onClick={() => (open ? close() : setOpen(true))}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className="icon-select__current" aria-hidden="true">
          <CurrentIcon size={20} weight="duotone" />
        </span>
        <CaretDown size={14} weight="bold" className="icon-select__caret" aria-hidden="true" />
      </button>

      {open && (
        <div className="popover icon-select__pop" {...menuProps}>
          <div className="icon-select__head">
            <span className="field__label">Ícone</span>
            <span className="icon-select__hint">{preview.label}</span>
          </div>
          <div className="dropdown__search">
            <MagnifyingGlass size={16} aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar (ex.: android, python, figma)"
              aria-label="Buscar ícone"
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  gridRef.current?.querySelector<HTMLElement>('[role="option"]')?.focus();
                } else if (event.key === "Enter") {
                  event.preventDefault();
                  if (visible[0]) choose(visible[0].name);
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  close();
                }
              }}
            />
          </div>
          <div
            ref={gridRef}
            id={listId}
            className="icon-select__grid"
            role="listbox"
            aria-label="Ícone da categoria"
            style={{ gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))` }}
            onKeyDown={(event) => handleOptionKeys(event, gridRef.current, COLUMNS, close)}
            onPointerLeave={() => setHovered(null)}
          >
            {visible.length === 0 && <p className="dropdown__empty icon-select__empty">Nenhum ícone encontrado</p>}
            {GROUPS.map((group) => {
              const items = visible.filter((o) => o.group === group);
              if (items.length === 0) return null;
              return (
                <Fragment key={group}>
                  {!query && (
                    <span className="icon-select__group" role="presentation">
                      {ICON_GROUP_LABEL[group]}
                    </span>
                  )}
                  {items.map((option) => renderOption(option))}
                </Fragment>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  function renderOption(option: Option) {
    const OptionIcon = (option.name && ICON_LIBRARY[option.name]?.icon) || DefaultIcon;
    const isDefault = option.name === null;
    return (
      <button
        key={option.name ?? "__default"}
        type="button"
        role="option"
        aria-selected={value === option.name}
        className="icon-select__option"
        title={option.label}
        onClick={() => choose(option.name)}
        onPointerEnter={() => setHovered(option)}
        onFocus={() => setHovered(option)}
      >
        {isDefault ? (
          <span className="icon-select__default">
            <OptionIcon size={18} weight="duotone" />
            <ArrowCounterClockwise size={10} weight="bold" className="icon-select__badge" />
          </span>
        ) : (
          <OptionIcon size={20} weight="duotone" />
        )}
        <span className="visually-hidden">{option.label}</span>
      </button>
    );
  }
}
