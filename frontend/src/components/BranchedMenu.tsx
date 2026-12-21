/*
 * BranchedMenu: menu em árvore com galhos desenhados em SVG.
 * Portado para TypeScript a partir do "BranchedMenu" do React Bits, com duas adaptações:
 * - ícones do Phosphor (o projeto não usa Hugeicons);
 * - itens com `to` viram <Link> do react-router e o item ativo pode ser controlado por `active`.
 */
import type { Icon } from "@phosphor-icons/react";
import { isValidElement, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";
import { Link } from "react-router";
import "./BranchedMenu.css";

export type BranchedMenuItem = {
  value?: string;
  label: string;
  icon?: Icon | ReactElement;
  /** Rota do react-router. Sem `to`, o item é um botão e dispara onSelect. */
  to?: string;
  children?: (BranchedMenuItem & { value: string })[];
};

const PAD = 6;
const MARK = 16;

const renderIcon = (icon: Icon | ReactElement, active: boolean) => {
  if (isValidElement(icon)) return icon;
  const Glyph = icon as Icon;
  return <Glyph size={17} weight={active ? "duotone" : "regular"} />;
};
const toSet = (open: number | number[]) => new Set(Array.isArray(open) ? open : open >= 0 ? [open] : []);

type Props = {
  items: BranchedMenuItem[];
  /** Índice (ou índices) das seções abertas no início. */
  defaultOpen?: number | number[];
  defaultActive?: string;
  /** Item ativo controlado (por exemplo, derivado da rota atual). */
  active?: string;
  onSelect?: (value: string, item: BranchedMenuItem) => void;
  onToggle?: (index: number, isOpen: boolean) => void;
  color?: string;
  accentColor?: string;
  lineColor?: string;
  width?: number;
  rowHeight?: number;
  indent?: number;
  trunk?: number;
  radius?: number;
  lineWidth?: number;
  fontSize?: number;
  className?: string;
  "aria-label"?: string;
};

export function BranchedMenu({
  items,
  defaultOpen = 0,
  defaultActive = "",
  active: controlled,
  onSelect,
  onToggle,
  color,
  accentColor,
  lineColor,
  width = 240,
  rowHeight = 36,
  indent = 40,
  trunk = 14,
  radius = 10,
  lineWidth = 1.5,
  fontSize = 14,
  className = "",
  "aria-label": ariaLabel,
}: Props) {
  // A seção do item ativo já nasce aberta: abrir depois de montar faria o menu
  // "se reorganizar" (dobra + galho desenhando) logo após a tela aparecer.
  const [open, setOpen] = useState(() => {
    const initial = toSet(defaultOpen);
    const current = controlled ?? defaultActive;
    const section = current ? items.findIndex((it) => it.children?.some((kid) => kid.value === current)) : -1;
    if (section >= 0) initial.add(section);
    return initial;
  });
  const [inner, setInner] = useState(() => {
    if (defaultActive) return defaultActive;
    const first = items.find((it, i) => it.children && toSet(defaultOpen).has(i));
    return first?.children?.[0]?.value ?? "";
  });
  const active = controlled ?? inner;
  const navRef = useRef<HTMLElement>(null);
  const heads = useRef<(HTMLElement | null)[]>([]);
  const markerRef = useRef<HTMLSpanElement>(null);
  const placedOnce = useRef(false);
  const latest = useRef({ onSelect, onToggle });
  latest.current = { onSelect, onToggle };

  const activeSection = items.findIndex((it) =>
    it.children ? it.children.some((kid) => kid.value === active) : (it.value ?? it.label) === active,
  );
  const activeIsLeaf = activeSection >= 0 && !items[activeSection]?.children;

  // Ao navegar para um item de uma seção fechada, abre a seção para o galho ativo aparecer.
  useEffect(() => {
    if (activeSection < 0 || activeIsLeaf) return;
    setOpen((prev) => (prev.has(activeSection) ? prev : new Set(prev).add(activeSection)));
  }, [activeSection, activeIsLeaf]);

  const markerShown = activeSection >= 0 && (activeIsLeaf || open.has(activeSection));
  useLayoutEffect(() => {
    const place = (glide: boolean) => {
      const m = markerRef.current;
      const el = heads.current[activeSection];
      if (!m) return;
      const on = markerShown && el;
      if (!glide) m.style.transition = "none";
      if (on) m.style.transform = `translateY(${el.offsetTop + (el.offsetHeight - MARK) / 2}px)`;
      m.toggleAttribute("data-on", Boolean(on));
      if (!glide) {
        void m.offsetHeight;
        m.style.transition = "";
      }
    };
    // Na primeira colocação o marcador já aparece no lugar; só desliza nas trocas seguintes.
    place(placedOnce.current);
    placedOnce.current = true;
    let first = true;
    const ro = new ResizeObserver(() => {
      if (first) {
        first = false;
        return;
      }
      place(false);
    });
    if (navRef.current) ro.observe(navRef.current);
    return () => ro.disconnect();
  }, [activeSection, markerShown, items, fontSize, rowHeight]);

  const select = (value: string, item: BranchedMenuItem) => {
    setInner(value);
    latest.current.onSelect?.(value, item);
  };
  const toggle = (i: number) => {
    setOpen((prev) => {
      const next = new Set(prev);
      const isOpen = !next.has(i);
      if (isOpen) next.add(i);
      else next.delete(i);
      latest.current.onToggle?.(i, isOpen);
      return next;
    });
  };

  const r = Math.min(radius, rowHeight / 2 - 2);
  const endX = indent - 8;
  const rowY = (k: number) => PAD + k * rowHeight + rowHeight / 2;
  const branch = (k: number) => `M ${trunk} ${rowY(k) - r} A ${r} ${r} 0 0 0 ${trunk + r} ${rowY(k)} H ${endX}`;
  const reach = (k: number) => `M ${trunk} 0 V ${rowY(k) - r} A ${r} ${r} 0 0 0 ${trunk + r} ${rowY(k)} H ${endX}`;
  const length = (k: number) => rowY(k) - r + (Math.PI * r) / 2 + (endX - trunk - r);

  const vars: Record<string, string | number | undefined> = {
    "--bm-w": `${width}px`,
    "--bm-ink": color,
    "--bm-accent": accentColor,
    "--bm-line": lineColor,
    "--bm-font": `${fontSize}px`,
    "--bm-row": `${rowHeight}px`,
    "--bm-indent": `${indent}px`,
    "--bm-line-w": lineWidth,
  };

  return (
    <nav
      ref={navRef}
      className={`branched-menu${className ? ` ${className}` : ""}`}
      aria-label={ariaLabel}
      style={vars as CSSProperties}
    >
      <span ref={markerRef} className="branched-menu__marker" aria-hidden="true" />
      {items.map((item, i) => {
        const kids = item.children;
        const isOpen = kids ? open.has(i) : false;
        const leafValue = item.value ?? item.label;
        const leafActive = !kids && leafValue === active;
        const bodyH = kids ? PAD * 2 + kids.length * rowHeight : 0;
        const headRef = (el: HTMLElement | null) => {
          heads.current[i] = el;
        };
        const headContent = (
          <>
            {item.icon ? (
              <span className="branched-menu__head-icon" aria-hidden="true">
                {renderIcon(item.icon, leafActive)}
              </span>
            ) : null}
            {item.label}
          </>
        );
        return (
          <div key={item.value ?? item.label} className="branched-menu__section" data-open={isOpen ? "" : undefined}>
            {!kids && item.to ? (
              <Link
                ref={headRef}
                to={item.to}
                className="branched-menu__head"
                aria-current={leafActive ? "page" : undefined}
                data-active={leafActive ? "" : undefined}
                onClick={() => select(leafValue, item)}
              >
                {headContent}
              </Link>
            ) : (
              <button
                ref={headRef}
                type="button"
                className="branched-menu__head"
                aria-expanded={kids ? isOpen : undefined}
                aria-current={leafActive ? "true" : undefined}
                data-active={leafActive ? "" : undefined}
                onClick={() => (kids ? toggle(i) : select(leafValue, item))}
              >
                {headContent}
              </button>
            )}
            {kids ? (
              <div className="branched-menu__body">
                <div className="branched-menu__fold">
                  <div className="branched-menu__tree" style={{ height: bodyH }}>
                    <svg className="branched-menu__lines" width={indent} height={bodyH} aria-hidden="true">
                      <path className="branched-menu__base" d={`M ${trunk} 0 V ${rowY(kids.length - 1) - r}`} />
                      {kids.map((kid, k) => (
                        <path key={kid.value} className="branched-menu__base" d={branch(k)} />
                      ))}
                      {kids.map((kid, k) => (
                        <path
                          key={kid.value}
                          className="branched-menu__reach"
                          d={reach(k)}
                          style={{
                            strokeDasharray: length(k),
                            strokeDashoffset: kid.value === active ? 0 : length(k),
                          }}
                        />
                      ))}
                    </svg>
                    {kids.map((kid) => {
                      const on = kid.value === active;
                      const inner = (
                        <>
                          {kid.icon ? (
                            <span className="branched-menu__icon" aria-hidden="true">
                              {renderIcon(kid.icon, on)}
                            </span>
                          ) : null}
                          <span className="branched-menu__label">{kid.label}</span>
                        </>
                      );
                      return kid.to ? (
                        <Link
                          key={kid.value}
                          to={kid.to}
                          className="branched-menu__item"
                          aria-current={on ? "page" : undefined}
                          data-active={on ? "" : undefined}
                          tabIndex={isOpen ? 0 : -1}
                          onClick={() => select(kid.value, kid)}
                        >
                          {inner}
                        </Link>
                      ) : (
                        <button
                          key={kid.value}
                          type="button"
                          className="branched-menu__item"
                          aria-current={on ? "true" : undefined}
                          data-active={on ? "" : undefined}
                          tabIndex={isOpen ? 0 : -1}
                          onClick={() => select(kid.value, kid)}
                        >
                          {inner}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}

export default BranchedMenu;
