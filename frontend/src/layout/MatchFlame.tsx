import type { CSSProperties } from "react";

export type MatchState = "idle" | "burning" | "paused" | "done";

export function MatchFlame({
  progress,
  state,
  size = "lg",
}: {
  progress: number;
  state: MatchState;
  size?: "lg" | "sm";
}) {
  const p = Math.min(1, Math.max(0, progress));
  return (
    <span
      className={`match match--${size}`}
      data-state={state}
      style={{ "--p": p.toFixed(4) } as CSSProperties}
      aria-hidden="true"
    >
      <span className="match__stick">
        <span className="match__char" />
        <span className="match__head" />
      </span>
      <span className="match__burn">
        <span className="match__glow" />
        <span className="match__flame">
          <span className="match__flame-outer" />
          <span className="match__flame-inner" />
          <span className="match__flame-core" />
        </span>
        <span className="match__sparks">
          <i />
          <i />
          <i />
        </span>
        <span className="match__smoke" />
      </span>
    </span>
  );
}
