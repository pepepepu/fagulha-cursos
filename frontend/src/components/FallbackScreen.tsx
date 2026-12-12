import { ArrowLeft, ArrowClockwise, House, type Icon } from "@phosphor-icons/react";
import { useRef, type ReactNode } from "react";
import { useInShell } from "../layout/AppShell";
import { LogoMark } from "../layout/Logo";
import { dur, EASE, enterFrom, gsap, lockTransitions, STAGGER, stagger, useGSAP } from "../lib/motion";
import { LevelShape } from "./LevelShape";

type Props = {
  code?: string;
  title: string;
  description: ReactNode;
  icon: Icon;
  actions?: ReactNode;
  details?: string;
  inline?: boolean;
};

export function FallbackScreen({ code, title, description, icon, actions, details, inline: inlineProp }: Props) {
  /* Dentro da moldura do app, a tela de erro ocupa só a área de conteúdo. */
  const inShell = useInShell();
  const inline = inlineProp ?? inShell;
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const shapes = gsap.utils.toArray<HTMLElement>(".fallback__shape");
      const release = lockTransitions(rootRef.current, () =>
        gsap.from(".fallback__content > *", enterFrom({ stagger: stagger(STAGGER) })),
      );
      if (dur(1) === 0) return release;
      shapes.forEach((shape, i) => {
        gsap.to(shape, {
          y: i % 2 ? 10 : -10,
          rotate: i === 1 ? 8 : -6,
          duration: 3.2 + i * 0.6,
          ease: EASE.ambient,
          repeat: -1,
          yoyo: true,
        });
      });
      return release;
    },
    { scope: rootRef },
  );

  const IconComponent = icon;

  return (
    <div ref={rootRef} className={`fallback${inline ? " fallback--inline" : ""}`} role={inline ? undefined : "main"}>
      {!inline && (
        <a href="#/" className="auth__logo fallback__logo">
          <LogoMark />
          fagulha
        </a>
      )}

      <div className="fallback__content">
        <div className="fallback__art" aria-hidden="true">
          <span className="fallback__shape fallback__shape--a">
            <LevelShape level="course" icon={IconComponent} size={56} />
          </span>
          <span className="fallback__shape fallback__shape--b">
            <LevelShape level="formation" icon={IconComponent} size={84} />
          </span>
          <span className="fallback__shape fallback__shape--c">
            <LevelShape level="module" icon={IconComponent} size={56} />
          </span>
        </div>

        {code && <p className="fallback__code">{code}</p>}
        <h1 className="fallback__title">{title}</h1>
        <p className="fallback__desc">{description}</p>

        <div className="fallback__actions">
          {actions ?? (
            <>
              <button type="button" className="btn" onClick={() => window.history.back()}>
                <ArrowLeft size={18} /> Voltar
              </button>
              <a href="#/" className="btn btn--primary">
                <House size={18} weight="bold" /> Ir para o início
              </a>
            </>
          )}
        </div>

        {details && (
          <details className="fallback__details">
            <summary>Detalhes técnicos</summary>
            <pre>{details}</pre>
          </details>
        )}
      </div>
    </div>
  );
}

export function ReloadButton({ label = "Recarregar a página" }: { label?: string }) {
  return (
    <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
      <ArrowClockwise size={18} weight="bold" /> {label}
    </button>
  );
}
