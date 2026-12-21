import { BookOpenText, GraduationCap, Stack, type Icon } from "@phosphor-icons/react";
import type { CSSProperties } from "react";
import { categoryStyle, type CategoryInput } from "./categories";

export type Level = "course" | "module" | "formation";

export const LEVEL_LABEL: Record<Level, string> = {
  course: "Curso",
  module: "Módulo",
  formation: "Formação",
};

export const LEVEL_TITLE: Record<Level, string> = {
  course: "Cursos",
  module: "Módulos",
  formation: "Formações",
};

export const LEVEL_ICON: Record<Level, Icon> = {
  course: BookOpenText,
  module: Stack,
  formation: GraduationCap,
};

type Props = {
  level: Level;
  icon?: Icon;
  size?: number;
  category?: CategoryInput;
  label?: string;
};

export function LevelShape({ level, icon, size = 44, category, label }: Props) {
  const colors = category ? categoryStyle(category) : null;
  const IconComponent = icon ?? colors?.icon ?? LEVEL_ICON[level];
  const style = {
    "--size": `${size}px`,
    ...(colors ? { "--shape-fg": colors.color, "--shape-bg": colors.bg } : {}),
  } as CSSProperties;

  return (
    <span
      className={`level level--${level}${colors ? " level--category" : ""}`}
      style={style}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {level === "formation" && <Hexagon />}
      <IconComponent className="level__icon" size={Math.round(size * 0.5)} weight="duotone" />
    </span>
  );
}

const HEX_PATH =
  "M42.21 8.5Q50 4 57.79 8.5L82.04 22.5Q89.84 27 89.84 36L89.84 64Q89.84 73 82.04 77.5L57.79 91.5Q50 96 42.21 91.5L17.96 77.5Q10.16 73 10.16 64L10.16 36Q10.16 27 17.96 22.5Z";

function Hexagon() {
  return (
    <svg className="level__hex" viewBox="0 0 100 100" aria-hidden="true">
      <path d={HEX_PATH} fill="currentColor" />
    </svg>
  );
}
