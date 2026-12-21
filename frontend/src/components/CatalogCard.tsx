import { SealCheck } from "@phosphor-icons/react";
import { Link } from "react-router";
import type { CatalogItem } from "../lib/catalogItems";
import { learnPath } from "../lib/paths";
import { CategoryBadges } from "./CategoryBadge";
import { LEVEL_LABEL, LevelShape, type Level } from "./LevelShape";

export function CatalogCard({ level, item }: { level: Level; item: CatalogItem }) {
  const { id, title, description, categories, meta, parents, isEnrolled } = item;
  return (
    <Link to={learnPath(level, id)} className="catalog-card catalog-card--link" data-level={level}>
      <LevelShape level={level} category={categories[0]} size={48} label={LEVEL_LABEL[level]} />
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
            <span className="catalog-card__parents">em {parents.map((parent) => parent.title).join(" · ")}</span>
          )}
        </div>
      </div>
    </Link>
  );
}

export function CatalogCards({ level, items }: { level: Level; items: CatalogItem[] }) {
  return items.map((item) => <CatalogCard key={item.id} level={level} item={item} />);
}
