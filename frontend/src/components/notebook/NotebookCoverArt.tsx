import { useId } from "react";
import type { NotebookColor, NotebookCover } from "../../api/notebooks";

export const NOTEBOOK_COLORS: { key: NotebookColor; label: string }[] = [
  { key: "ember", label: "Terracota" },
  { key: "amber", label: "Tangerina" },
  { key: "sand", label: "Bege" },
  { key: "sage", label: "Chá" },
  { key: "teal", label: "Chá-verde" },
  { key: "sky", label: "Oliva" },
  { key: "indigo", label: "Cacau" },
  { key: "plum", label: "Ameixa" },
  { key: "rose", label: "Pêssego" },
  { key: "graphite", label: "Carvão" },
];

export const NOTEBOOK_COVERS: { key: NotebookCover; label: string }[] = [
  { key: "plain", label: "Lisa" },
  { key: "dots", label: "Pontilhada" },
  { key: "grid", label: "Quadriculada" },
  { key: "lines", label: "Linhas suaves" },
  { key: "geometric", label: "Geométrica" },
  { key: "organic", label: "Orgânica" },
];

function Pattern({ cover, id }: { cover: NotebookCover; id: string }) {
  switch (cover) {
    case "dots":
      return (
        <pattern id={id} width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="7" cy="7" r="1.4" fill="currentColor" />
        </pattern>
      );
    case "grid":
      return (
        <pattern id={id} width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M16 0H0V16" fill="none" stroke="currentColor" strokeWidth="0.8" />
        </pattern>
      );
    case "lines":
      return (
        <pattern id={id} width="200" height="18" patternUnits="userSpaceOnUse">
          <path d="M0 9C40 5 60 13 100 9S160 5 200 9" fill="none" stroke="currentColor" strokeWidth="1" />
        </pattern>
      );
    case "geometric":
      return (
        <pattern id={id} width="36" height="36" patternUnits="userSpaceOnUse">
          <path d="M0 36L18 0L36 36Z" fill="none" stroke="currentColor" strokeWidth="1" />
          <circle cx="18" cy="24" r="3" fill="none" stroke="currentColor" strokeWidth="1" />
        </pattern>
      );
    default:
      return null;
  }
}

export function NotebookCoverArt({
  color,
  cover,
  className,
}: {
  color: NotebookColor;
  cover: NotebookCover;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const hasPattern = cover !== "plain" && cover !== "organic";

  return (
    <span className={`nb-cover${className ? ` ${className}` : ""}`} data-color={color} aria-hidden="true">
      <svg viewBox="0 0 200 140" preserveAspectRatio="xMidYMid slice" className="nb-cover__svg">
        <defs>{hasPattern && <Pattern cover={cover} id={id} />}</defs>
        <rect width="200" height="140" className="nb-cover__base" />
        {hasPattern && <rect width="200" height="140" fill={`url(#${id})`} className="nb-cover__pattern" />}
        {cover === "organic" && (
          <g className="nb-cover__pattern">
            <path d="M-10 110C30 80 60 130 110 100S170 60 210 80V150H-10Z" fill="currentColor" opacity="0.5" />
            <circle cx="150" cy="38" r="22" fill="currentColor" opacity="0.45" />
            <path d="M20 30C40 10 70 20 64 44S30 60 20 30Z" fill="currentColor" opacity="0.35" />
          </g>
        )}
        <rect width="10" height="140" className="nb-cover__spine" />
      </svg>
    </span>
  );
}

