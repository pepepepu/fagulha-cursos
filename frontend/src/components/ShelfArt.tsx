export function ShelfArt({ size = 168 }: { size?: number }) {
  return (
    <svg
      className="shelf-art"
      width={size}
      height={Math.round(size * 0.82)}
      viewBox="0 0 200 164"
      aria-hidden="true"
      focusable="false"
    >
      <g className="shelf-art__sheet shelf-art__sheet--back">
        <path d="M44 22h40l10 10h52a14 14 0 0 1 14 14v84a14 14 0 0 1-14 14H44a14 14 0 0 1-14-14V36a14 14 0 0 1 14-14Z" />
      </g>
      <g className="shelf-art__sheet shelf-art__sheet--mid">
        <rect x="58" y="40" width="112" height="104" rx="16" />
      </g>
      <g className="shelf-art__sheet shelf-art__sheet--front">
        <path d="M30 70h36l10 10h66a14 14 0 0 1 14 14v42a14 14 0 0 1-14 14H30a14 14 0 0 1-14-14V84a14 14 0 0 1 14-14Z" />
        <rect className="shelf-art__line" x="34" y="104" width="62" height="7" rx="3.5" />
        <rect className="shelf-art__line" x="34" y="118" width="40" height="7" rx="3.5" />
      </g>
    </svg>
  );
}
