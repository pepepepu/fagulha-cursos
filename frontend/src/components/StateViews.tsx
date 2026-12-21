import { CircleNotch, Tray, type Icon } from "@phosphor-icons/react";
import { useEffect, useState, type ReactNode } from "react";
import { LevelShape, type Level } from "./LevelShape";

export function LoadingState({ label = "Carregando…" }: { label?: string | string[] }) {
  const labels = Array.isArray(label) ? label : [label];
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (labels.length < 2) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % labels.length), 1800);
    return () => window.clearInterval(timer);
  }, [labels.length]);

  return (
    <div className="state-fill" role="status" aria-live="polite" aria-busy="true">
      <CircleNotch className="spinner" size={40} weight="bold" aria-hidden="true" />
      <p className="state-fill__label">{labels[index] ?? labels[0]}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon = Tray,
  level,
  action,
  art,
}: {
  title: string;
  description?: ReactNode;
  icon?: Icon;
  level?: Level;
  action?: ReactNode;
  art?: ReactNode;
}) {
  const IconComponent = icon;
  return (
    <div className="state-fill state-fill--empty">
      {art ? (
        art
      ) : level ? (
        <LevelShape level={level} icon={icon} size={64} />
      ) : (
        <span className="state-fill__icon" aria-hidden="true">
          <IconComponent size={30} weight="duotone" />
        </span>
      )}
      <h2 className="state-fill__title">{title}</h2>
      {description && <p className="state-fill__desc">{description}</p>}
      {action && <div className="state-fill__action">{action}</div>}
    </div>
  );
}
