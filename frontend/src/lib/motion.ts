import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";

gsap.registerPlugin(useGSAP);

const reducedQuery =
  typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

export const prefersReducedMotion = () => reducedQuery?.matches ?? false;

export const dur = (seconds: number) => (prefersReducedMotion() ? 0 : seconds);

export const stagger = (seconds: number) => (prefersReducedMotion() ? 0 : seconds);

export const EASE = {
  out: "power4.out",
  in: "power2.in",
  inOut: "power3.inOut",
  ambient: "sine.inOut",
  pop: "back.out(1.7)",
} as const;

export const DURATION = {
  fast: 0.16,
  base: 0.26,
  slow: 0.42,
  enter: 0.55,
  fill: 0.8,
} as const;

export const STAGGER = 0.05;

export const RISE = 12;

export const enterFrom = (extra: gsap.TweenVars = {}): gsap.TweenVars => ({
  y: RISE,
  autoAlpha: 0,
  duration: dur(DURATION.enter),
  ease: EASE.out,
  clearProps: "transform,opacity,visibility",
  ...extra,
});

gsap.defaults({ ease: EASE.out, duration: DURATION.base });

export function lockTransitions(
  root: Element | null | undefined,
  create: () => gsap.core.Animation | void,
): () => void {
  if (!root) {
    create();
    return () => {};
  }
  root.classList.add("motion-lock");
  const release = () => root.classList.remove("motion-lock");
  const animation = create();
  if (!animation || animation.duration() === 0) release();
  else {
    animation.eventCallback("onComplete", release);
    animation.eventCallback("onInterrupt", release);
  }
  return release;
}

export { gsap, useGSAP };
