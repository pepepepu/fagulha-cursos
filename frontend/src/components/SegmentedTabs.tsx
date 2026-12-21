import { useLayoutEffect, useRef } from "react";
import { dur, gsap, DURATION, EASE } from "../lib/motion";

export type SegmentOption<T extends string> = { value: T; label: string; count?: number };

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  label,
  inline = false,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  inline?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const firstRun = useRef(true);
  const valueRef = useRef(value);
  valueRef.current = value;

  const place = (animate: boolean) => {
    const root = rootRef.current;
    const indicator = indicatorRef.current;
    if (!root || !indicator) return;
    const active = root.querySelector<HTMLElement>(`[data-value="${CSS.escape(valueRef.current)}"]`);
    if (!active) return;
    const target = { x: active.offsetLeft, width: active.offsetWidth };
    if (animate) {
      gsap.to(indicator, { ...target, duration: dur(DURATION.slow), ease: EASE.inOut, overwrite: true });
    } else {
      gsap.set(indicator, { ...target, overwrite: true });
    }
  };

  useLayoutEffect(() => {
    place(!firstRun.current);
    firstRun.current = false;
  }, [value, options.length]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let initial = true;
    const observer = new ResizeObserver(() => {
      if (initial) {
        initial = false;
        return;
      }
      place(false);
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={rootRef}
      className={`segmented-tabs${inline ? " segmented-tabs--inline" : ""}`}
      role="tablist"
      aria-label={label}
      style={{ gridTemplateColumns: `repeat(${options.length}, ${inline ? "auto" : "minmax(0, 1fr)"})` }}
    >
      <span ref={indicatorRef} className="segmented-tabs__indicator" aria-hidden="true" />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          data-value={option.value}
          aria-selected={option.value === value}
          className="segmented-tabs__item"
          onClick={() => onChange(option.value)}
        >
          <span className="segmented-tabs__label">{option.label}</span>
          {option.count !== undefined && <span className="segmented-tabs__count">{option.count}</span>}
        </button>
      ))}
    </div>
  );
}
