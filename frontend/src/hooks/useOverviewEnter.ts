import { useRef } from "react";
import { DURATION, dur, EASE, gsap, lockTransitions, RISE, STAGGER, stagger, useGSAP } from "../lib/motion";

/*
 * Abertura das telas de formação, módulo e curso (lado do aluno), em sequência:
 * 1. o "voltar" desliza da esquerda;
 * 2. o ícone do nível "estala" girando de leve;
 * 3. sobrelinha, título e categorias sobem em cascata;
 * 4. o anel de progresso gira para o lugar (o preenchimento já se anima sozinho);
 * 5. o resto da página (descrição, matrícula, cartões, botão) entra em seguida,
 *    com os ícones dos cartões estalando por último.
 * Só transform/opacity; a página usa "page--choreo" para não somar o page-in do CSS.
 */
export function useOverviewEnter<T extends HTMLElement>(animationKey: string) {
  const ref = useRef<T>(null);

  useGSAP(
    () => {
      const root = ref.current;
      if (!root) return;
      const q = gsap.utils.selector(root);
      const clear = "transform,opacity,visibility";
      const step = stagger(STAGGER * 1.6);
      return lockTransitions(root, () => {
        const tl = gsap.timeline({ defaults: { ease: EASE.out, duration: dur(DURATION.enter), clearProps: clear } });

        tl.from(q(".page-topbar"), { x: -14, autoAlpha: 0 })
          .from(
            q(".course-header .level"),
            { scale: 0.45, rotation: -14, autoAlpha: 0, ease: EASE.pop, duration: dur(DURATION.slow * 1.6) },
            dur(0.06),
          )
          .from(
            q(".course-header__text > .eyebrow, .course-header__text > h1"),
            { y: RISE * 1.5, autoAlpha: 0, stagger: step },
            dur(0.12),
          )
          .from(
            q(".course-header__text .badge"),
            { scale: 0.8, autoAlpha: 0, ease: EASE.pop, stagger: stagger(STAGGER) },
            dur(0.28),
          )
          .from(q(".course-header .ring"), { scale: 0.7, rotation: -60, autoAlpha: 0, ease: EASE.pop }, dur(0.2))
          .from(
            q(":scope > :not(.page-topbar):not(.course-header)"),
            { y: RISE, autoAlpha: 0, stagger: step },
            dur(0.32),
          )
          .from(
            q(".overview-stat__icon"),
            { scale: 0.5, rotation: -10, autoAlpha: 0, ease: EASE.pop, stagger: stagger(STAGGER * 2) },
            dur(0.5),
          );
        return tl;
      });
    },
    { scope: ref, dependencies: [animationKey] },
  );

  return ref;
}
