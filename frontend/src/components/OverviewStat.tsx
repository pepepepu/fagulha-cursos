import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

/** Cartão de número das telas de formação/módulo/curso, com ícone. */
export function OverviewStat({ icon: Glyph, value, label }: { icon: Icon; value: ReactNode; label: string }) {
  return (
    <div className="card overview-stat">
      <span className="overview-stat__icon" aria-hidden="true">
        <Glyph size={22} weight="duotone" />
      </span>
      <span className="overview-stat__text">
        <span className="section-card__title">{value}</span>
        <span className="section-card__desc">{label}</span>
      </span>
    </div>
  );
}
