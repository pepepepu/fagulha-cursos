import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";

gsap.registerPlugin(useGSAP);

const reducedQuery =
  typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

export const prefersReducedMotion = () => reducedQuery?.matches ?? false;

export const dur = (seconds: number) => (prefersReducedMotion() ? 0 : seconds);

export const stagger = (seconds: number) => (prefersReducedMotion() ? 0 : seconds);

/*
 * Sistema único de movimento. Toda animação do app usa estes valores, e as
 * curvas são as MESMAS das variáveis CSS em tokens.css:
 *   power4.out    = cubic-bezier(0.22, 1, 0.36, 1)   → --ease-out
 *   power2.in     = cubic-bezier(0.55, 0, 1, 0.45)   → --ease-in
 *   power3.inOut  = cubic-bezier(0.76, 0, 0.24, 1)   → --ease-in-out
 *   back.out(1.7) = cubic-bezier(0.34, 1.56, 0.64, 1) → --ease-pop
 * Regra: animar só transform e opacity sempre que possível.
 */
export const EASE = {
  /** Algo chegando ou respondendo ao usuário. */
  out: "power4.out",
  /** Algo saindo de cena. */
  in: "power2.in",
  /** Algo mudando de lugar/tamanho (painéis, indicadores). */
  inOut: "power3.inOut",
  /** Loops ambientes (flutuar, pulsar). */
  ambient: "sine.inOut",
  /** Pequeno "estalo" de chegada (ícones, marcos de trilha). */
  pop: "back.out(1.7)",
} as const;

export const DURATION = {
  /** Toques, press, hover. */
  fast: 0.16,
  /** Saídas e pequenas trocas. */
  base: 0.26,
  /** Movimentos de layout (painéis, indicadores, troca de modo). */
  slow: 0.42,
  /** Entradas de conteúdo. */
  enter: 0.55,
  /** Preenchimento de progresso. */
  fill: 0.8,
} as const;

/** Intervalo entre itens de uma lista que entra em sequência. */
export const STAGGER = 0.05;

/** Deslocamento padrão (px) de quem entra de baixo para cima. */
export const RISE = 12;

/** Preset de entrada: sobe RISE px e aparece. */
export const enterFrom = (extra: gsap.TweenVars = {}): gsap.TweenVars => ({
  y: RISE,
  autoAlpha: 0,
  duration: dur(DURATION.enter),
  ease: EASE.out,
  clearProps: "transform,opacity,visibility",
  ...extra,
});

gsap.defaults({ ease: EASE.out, duration: DURATION.base });

export { gsap, useGSAP };
