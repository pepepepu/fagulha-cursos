import { useRef, type ReactNode } from "react";
import { enterFrom, gsap, lockTransitions, STAGGER, stagger, useGSAP } from "../lib/motion";

export function StaggerList({
  children,
  animationKey,
  className = "stack",
}: {
  children: ReactNode;
  animationKey: string | number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = ref.current;
      if (!root) return;
      return lockTransitions(root, () => gsap.from(root.children, enterFrom({ stagger: stagger(STAGGER) })));
    },
    { dependencies: [animationKey], scope: ref },
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
