import { ArrowDown, ArrowUp } from "@phosphor-icons/react";
import { IconButton } from "./IconButton";

export function MoveButtons({
  index,
  total,
  onMove,
  upLabel = "Mover para cima",
  downLabel = "Mover para baixo",
}: {
  index: number;
  total: number;
  onMove: (index: number, delta: -1 | 1) => void;
  upLabel?: string;
  downLabel?: string;
}) {
  return (
    <>
      <IconButton label={upLabel} size="sm" disabled={index === 0} onClick={() => onMove(index, -1)}>
        <ArrowUp size={16} />
      </IconButton>
      <IconButton label={downLabel} size="sm" disabled={index === total - 1} onClick={() => onMove(index, 1)}>
        <ArrowDown size={16} />
      </IconButton>
    </>
  );
}
