/*
 * HeroTrail: trilha animada que mostra, em etapas, como as coisas estão andando
 * (do aluno: matrícula → estudo → conclusão; do professor: categorias → cursos → publicação).
 * Entrada em GSAP (marcos "estalam", a linha se desenha da esquerda para a direita) e uma
 * fagulha que percorre os trechos já feitos em loop, só com transform/opacity.
 */
import type { Icon } from "@phosphor-icons/react";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { DURATION, dur, EASE, gsap, RISE, STAGGER, stagger, useGSAP } from "../lib/motion";

export type TrailStep = {
  icon: Icon;
  label: string;
  value?: ReactNode;
  /** Etapa já alcançada: o marco fica aceso e o trecho até ele, preenchido. */
  done?: boolean;
};

export function HeroTrail({
  steps,
  label,
  animationKey = "trail",
}: {
  steps: TrailStep[];
  label: string;
  animationKey?: string | number;
}) {
  const ref = useRef<HTMLOListElement>(null);

  useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { ease: EASE.out } });
      tl.from(".hero-trail__node", {
        scale: 0.4,
        autoAlpha: 0,
        duration: dur(DURATION.enter),
        ease: EASE.pop,
        stagger: stagger(STAGGER * 3),
        clearProps: "transform,opacity,visibility",
      })
        .from(
          ".hero-trail__fill",
          {
            scaleX: 0,
            duration: dur(DURATION.fill),
            ease: EASE.inOut,
            stagger: stagger(STAGGER * 3),
            clearProps: "transform",
          },
          dur(0.12),
        )
        .from(
          ".hero-trail__text",
          {
            y: RISE / 2,
            autoAlpha: 0,
            duration: dur(DURATION.enter),
            stagger: stagger(STAGGER * 3),
            clearProps: "transform,opacity,visibility",
          },
          dur(0.08),
        );
    },
    { scope: ref, dependencies: [animationKey] },
  );

  return (
    <ol ref={ref} className="hero-trail" aria-label={label} style={{ "--steps": steps.length } as CSSProperties}>
      {steps.map((step, index) => {
        const next = steps[index + 1];
        const Glyph = step.icon;
        return (
          <li key={step.label} className="hero-trail__step" data-done={step.done ? "true" : "false"}>
            <span className="hero-trail__node" aria-hidden="true">
              <Glyph size={20} weight="duotone" />
            </span>
            {next && (
              <span
                className="hero-trail__link"
                data-done={step.done && next.done ? "true" : "false"}
                style={{ "--i": index } as CSSProperties}
                aria-hidden="true"
              >
                <span className="hero-trail__fill" />
                <span className="hero-trail__run">
                  <span className="hero-trail__spark" />
                </span>
              </span>
            )}
            <span className="hero-trail__text">
              {step.value !== undefined && <strong className="hero-trail__value">{step.value}</strong>}
              <span className="hero-trail__label">{step.label}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
