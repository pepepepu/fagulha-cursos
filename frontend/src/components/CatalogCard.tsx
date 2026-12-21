import { BookOpenText, GraduationCap, SealCheck, Stack, type Icon } from "@phosphor-icons/react";
import { Link } from "react-router";
import type { CategoryRef, ParentRef } from "../api/catalog";
import { categoryStyle } from "./categories";
import { CategoryBadges } from "./CategoryBadge";
import { LEVEL_LABEL, LevelShape, type Level } from "./LevelShape";

export const LEVEL_ICON: Record<Level, Icon> = {
  formation: GraduationCap,
  module: Stack,
  course: BookOpenText,
};

type Props = {
  level: Level;
  title: string;
  description: string | null;
  categories: CategoryRef[];
  meta: string;
  parents?: ParentRef[];
  to?: string;
  isEnrolled?: boolean;
};

export const learnPath = (level: Level, id: string) =>
  level === "formation" ? `/learn/formations/${id}` : level === "module" ? `/learn/modules/${id}` : `/learn/courses/${id}`;

export function CatalogCard({ level, title, description, categories, meta, parents = [], to, isEnrolled = false }: Props) {
  const main = categories[0];
  const icon = main ? categoryStyle(main).icon : LEVEL_ICON[level];

  const body = (
    <>
      <LevelShape level={level} icon={icon} category={main} size={48} label={LEVEL_LABEL[level]} />
      <div className="catalog-card__body">
        <h3 className="catalog-card__title">{title}</h3>
        {description && <p className="catalog-card__desc">{description}</p>}
        <CategoryBadges categories={categories} />
        <div className="catalog-card__meta">
          {isEnrolled && (
            <span className="enroll-badge enroll-badge--sm">
              <SealCheck size={14} weight="fill" /> Matriculado
            </span>
          )}
          <span className="pill">{meta}</span>
          {parents.length > 0 && (
            <span className="catalog-card__parents">
              em {parents.map((p) => p.title).join(" · ")}
            </span>
          )}
        </div>
      </div>
    </>
  );

  return to ? (
    <Link to={to} className="catalog-card catalog-card--link" data-level={level}>
      {body}
    </Link>
  ) : (
    <article className="catalog-card" data-level={level}>
      {body}
    </article>
  );
}
