import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { CategoryRef } from "../api/catalog";
import { categoryStyle } from "./categories";
import { JellyRadio, type JellyRadioItem } from "./JellyRadio";

const ALL = "__todas__";

const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

export function CategoryChips({
  total,
  categories,
  selected,
  onSelect,
}: {
  total: number;
  categories: { category: CategoryRef; count: number }[];
  selected: string | null;
  onSelect: (slug: string | null) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  useEffect(() => {
    const scroller = scrollRef.current;
    const chip = scroller?.querySelector<HTMLElement>('[data-on="true"]');
    if (!scroller || !chip) return;
    const left = chip.offsetLeft - (scroller.clientWidth - chip.offsetWidth) / 2;
    scroller.scrollTo({ left: Math.max(0, left), behavior: scrollBehavior() });
  }, [selected]);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const update = () => {
      const max = scroller.scrollWidth - scroller.clientWidth;
      const next = { start: scroller.scrollLeft > 1, end: scroller.scrollLeft < max - 1 };
      setEdges((prev) => (prev.start === next.start && prev.end === next.end ? prev : next));
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    if (scroller.firstElementChild) observer.observe(scroller.firstElementChild);
    return () => {
      scroller.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  const scrollChips = (direction: 1 | -1) => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    scroller.scrollBy({ left: direction * scroller.clientWidth * 0.7, behavior: scrollBehavior() });
  };

  const items: JellyRadioItem[] = [
    {
      value: ALL,
      label: (
        <>
          Todas <span className="jelly-radio__count">{total}</span>
        </>
      ),
      ariaLabel: `Todas (${total})`,
    },
    ...categories.map(({ category, count }) => {
      const style = categoryStyle(category);
      const Icon = style.icon;
      return {
        value: category.slug,
        icon: <Icon size={16} weight="duotone" aria-hidden="true" />,
        label: (
          <>
            {category.name} <span className="jelly-radio__count">{count}</span>
          </>
        ),
        ariaLabel: `${category.name} (${count})`,
        style: { "--cat": style.color, "--cat-bg": style.bg } as CSSProperties,
      };
    }),
  ];

  return (
    <div className="category-radio" data-fade-start={edges.start || undefined} data-fade-end={edges.end || undefined}>
      <div ref={scrollRef} className="category-radio__scroll">
        <JellyRadio
          ariaLabel="Filtrar por categoria"
          items={items}
          value={selected ?? ALL}
          onChange={(value) => onSelect(value === ALL ? null : value)}
        />
      </div>
      {edges.start && (
        <button
          type="button"
          className="category-radio__nav category-radio__nav--start"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => scrollChips(-1)}
        >
          <CaretLeft size={16} weight="bold" />
        </button>
      )}
      {edges.end && (
        <button
          type="button"
          className="category-radio__nav category-radio__nav--end"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => scrollChips(1)}
        >
          <CaretRight size={16} weight="bold" />
        </button>
      )}
    </div>
  );
}
