import type { CategoryRef } from "../../api/catalog";
import { CategoryBadges } from "../CategoryBadge";
import { LEVEL_ICON, LEVEL_LABEL, LevelShape, type Level } from "../LevelShape";
import { ProgressRing } from "../Progress";

export function OverviewHeader({
  level,
  eyebrow = LEVEL_LABEL[level],
  title,
  description,
  categories,
  progress,
}: {
  level: Level;
  eyebrow?: string;
  title: string;
  description: string | null;
  categories: CategoryRef[];
  progress?: { value: number; label: string };
}) {
  return (
    <>
      <header className="course-header">
        <LevelShape level={level} icon={LEVEL_ICON[level]} size={level === "formation" ? 60 : 56} category={categories[0]} />
        <div className="course-header__text">
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <CategoryBadges categories={categories} />
        </div>
        {progress && <ProgressRing {...progress} />}
      </header>
      {description && <p className="muted">{description}</p>}
    </>
  );
}
