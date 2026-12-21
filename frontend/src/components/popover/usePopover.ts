import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";

export type Placement = { up: boolean; right: boolean };

const GAP = 8;
const EDGE = 12;

export function usePopover(open: boolean, close: () => void) {
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<Placement>({ up: false, right: false });
  const closeRef = useRef(close);
  closeRef.current = close;

  useLayoutEffect(() => {
    const menu = menuRef.current;
    const trigger = triggerRef.current;
    if (!open || !menu || !trigger) return;
    if (typeof menu.showPopover === "function" && !menu.matches(":popover-open")) menu.showPopover();

    const place = () => {
      const rect = trigger.getBoundingClientRect();
      menu.style.setProperty("--trigger-w", `${rect.width}px`);
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      const width = menu.offsetWidth;
      const height = menu.offsetHeight;
      const below = vh - rect.bottom;
      const up = below < height + GAP * 2 && rect.top > below;
      const right = rect.left + width > vw - EDGE;
      const left = Math.max(EDGE, Math.min(right ? rect.right - width : rect.left, vw - width - EDGE));
      const top = Math.max(EDGE, Math.min(up ? rect.top - GAP - height : rect.bottom + GAP, vh - height - EDGE));
      menu.style.left = `${left}px`;
      menu.style.top = `${top}px`;
      setPlacement((prev) => (prev.up === up && prev.right === right ? prev : { up, right }));
    };

    place();
    const observer = new ResizeObserver(place);
    observer.observe(menu);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) closeRef.current();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const menuProps = {
    ref: menuRef,
    popover: "manual" as const,
    "data-up": placement.up || undefined,
    "data-right": placement.right || undefined,
  };

  return { rootRef, triggerRef, menuProps };
}

export function handleOptionKeys(
  event: KeyboardEvent<HTMLElement>,
  container: HTMLElement | null,
  columns: number,
  onClose: (focusTrigger: boolean) => void,
) {
  const options = Array.from(
    container?.querySelectorAll<HTMLElement>('[role="option"]:not([aria-disabled="true"])') ?? [],
  );
  const index = options.indexOf(document.activeElement as HTMLElement);
  const move: Record<string, number> = { ArrowDown: columns, ArrowUp: -columns };
  if (columns > 1) Object.assign(move, { ArrowRight: 1, ArrowLeft: -1 });

  const delta = move[event.key];
  if (delta !== undefined) {
    event.preventDefault();
    const start = index < 0 ? (delta > 0 ? -delta : options.length) : index;
    const next = Math.min(options.length - 1, Math.max(0, start + delta));
    options[next]?.focus();
  } else if (event.key === "Home") {
    event.preventDefault();
    options[0]?.focus();
  } else if (event.key === "End") {
    event.preventDefault();
    options[options.length - 1]?.focus();
  } else if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    onClose(true);
  } else if (event.key === "Tab") {
    onClose(false);
  }
}

export function focusSelected(container: HTMLElement | null) {
  const target =
    container?.querySelector<HTMLElement>('[role="option"][aria-selected="true"]') ??
    container?.querySelector<HTMLElement>('[role="option"]');
  if (!target) return;
  target.focus({ preventScroll: true });
  const list = target.closest<HTMLElement>('[role="listbox"]');
  if (!list) return;
  const offset = target.offsetTop - list.offsetTop;
  if (offset < list.scrollTop) list.scrollTop = offset;
  else if (offset + target.offsetHeight > list.scrollTop + list.clientHeight)
    list.scrollTop = offset + target.offsetHeight - list.clientHeight;
}
