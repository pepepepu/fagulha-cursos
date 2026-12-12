import { CaretDown, Check } from "@phosphor-icons/react";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { CATEGORY_COLORS, defaultCategoryColor } from "../categories";
import { focusSelected, handleOptionKeys, usePopover } from "../popover/usePopover";

const COLUMNS = 7;

type Option = { key: string | null; label: string; color: string; bg: string };

export function ColorPicker({
  value,
  onChange,
  slug,
}: {
  value: string | null;
  onChange: (color: string | null) => void;
  slug?: string;
}) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<Option | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const close = (focusTrigger = true) => {
    setOpen(false);
    setHovered(null);
    if (focusTrigger) triggerRef.current?.focus();
  };
  const { rootRef, triggerRef, placement } = usePopover(open, () => close(false), { width: 300, height: 260 });

  const options: Option[] = [
    { key: null, label: "Cor padrão", ...defaultCategoryColor(slug ?? "") },
    ...Object.entries(CATEGORY_COLORS).map(([key, c]) => ({ key, ...c })),
  ];
  const selected = options.find((o) => o.key === value) ?? options[0]!;
  const preview = hovered ?? selected;

  useEffect(() => {
    if (open) focusSelected(gridRef.current);
  }, [open]);

  const choose = (key: string | null) => {
    onChange(key);
    close();
  };

  const swatch = (o: Option) => ({ "--swatch": o.color, "--swatch-bg": o.bg }) as CSSProperties;

  return (
    <div ref={rootRef} className="icon-select">
      <button
        ref={triggerRef}
        type="button"
        className="icon-select__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`Cor: ${selected.label}`}
        title={`Cor: ${selected.label}`}
        onClick={() => (open ? close() : setOpen(true))}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className="swatch swatch--lg" style={swatch(selected)} aria-hidden="true" />
        <CaretDown size={14} weight="bold" className="icon-select__caret" aria-hidden="true" />
      </button>

      {open && (
        <div
          className="popover icon-select__pop color-select__pop"
          data-up={placement.up || undefined}
          data-right={placement.right || undefined}
        >
          <div className="icon-select__head">
            <span className="field__label">Cor</span>
            <span className="icon-select__hint">{preview.label}</span>
          </div>
          <div
            ref={gridRef}
            id={listId}
            className="icon-select__grid"
            role="listbox"
            aria-label="Cor da categoria"
            style={{ gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))` }}
            onKeyDown={(event) => handleOptionKeys(event, gridRef.current, COLUMNS, close)}
            onPointerLeave={() => setHovered(null)}
          >
            {options.map((option) => {
              const isSelected = option.key === value;
              return (
                <button
                  key={option.key ?? "__default"}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className="color-select__option"
                  title={option.label}
                  style={swatch(option)}
                  onClick={() => choose(option.key)}
                  onPointerEnter={() => setHovered(option)}
                  onFocus={() => setHovered(option)}
                >
                  <span className={`swatch${option.key === null ? " swatch--default" : ""}`} aria-hidden="true">
                    {isSelected && <Check size={12} weight="bold" />}
                  </span>
                  <span className="visually-hidden">{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
