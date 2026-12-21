import type { ReactNode } from "react";
import { GradualBlur } from "./GradualBlur";

export const EDGE_BLUR = {
  top: { height: "1.5rem", strength: 0.45, layers: 4 },
  bottom: { height: "2.25rem", strength: 0.55, layers: 5 },
} as const;

export function EdgeBlurs({ tint, zIndex = 2 }: { tint?: string; zIndex?: number }) {
  return (
    <>
      <GradualBlur position="top" {...EDGE_BLUR.top} autoHide zIndex={zIndex} tint={tint} />
      <GradualBlur position="bottom" {...EDGE_BLUR.bottom} autoHide zIndex={zIndex} tint={tint} />
    </>
  );
}

export function ListPane({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <div className="list-pane">
      <div className="list-pane__head">{head}</div>
      <div className="list-pane__scroll">
        <div className="list-pane__body scroll-area">{children}</div>
        <EdgeBlurs tint="color-mix(in srgb, var(--panel) 55%, transparent)" />
      </div>
    </div>
  );
}

export function SplitPage({
  head,
  children,
  className = "page page--wide",
}: {
  head: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`${className} page--split`}>
      <div className="page__head">{head}</div>
      <div className="page__scroll">
        <div className="page__body scroll-area">{children}</div>
        <EdgeBlurs />
      </div>
    </div>
  );
}
