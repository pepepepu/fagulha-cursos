import { Check, Lock } from "@phosphor-icons/react";
import { useRef, type CSSProperties } from "react";
import { DURATION, dur, EASE, enterFrom, gsap, lockTransitions, STAGGER, stagger, useGSAP } from "../lib/motion";
import { CourseCard, type CourseCardProps } from "./CourseCard";

export type TrackCourse = Omit<CourseCardProps, "selected" | "onSelect" | "showPosition"> & { id: string };

type Props = {
  courses: TrackCourse[];
  selectedId?: string;
  onSelect: (id: string) => void;
  animationKey: string;
};

export function TrackPath({ courses, selectedId, onSelect, animationKey }: Props) {
  const ref = useRef<HTMLOListElement>(null);
  const currentId = courses.find((c) => c.status === "AVAILABLE")?.id;

  useGSAP(
    () => {
      // Os marcos estalam um a um, o cartão de cada etapa desliza da esquerda logo atrás
      // e a linha entre eles cresce para baixo (CSS, com o mesmo ritmo via --i).
      const step = stagger(STAGGER * 2.4);
      return lockTransitions(ref.current, () => {
        const tl = gsap.timeline();
        tl.from(".trail__node", {
          scale: 0.4,
          autoAlpha: 0,
          duration: dur(DURATION.slow * 1.4),
          stagger: step,
          ease: EASE.pop,
          clearProps: "transform,opacity,visibility",
      });
      tl.from(".trail__item > :not(.trail__node)", enterFrom({ x: -16, y: 0, stagger: step }), dur(0.06));
      return tl;
      });
    },
    { scope: ref, dependencies: [animationKey] },
  );

  return (
    <ol ref={ref} className="trail" aria-label="Trilha do módulo">
      {courses.map(({ id, ...card }, index) => {
        const course = { id, ...card };
        const state =
          course.status === "COMPLETED" ? "completed" : course.status === "LOCKED" ? "locked" : "open";
        const isCurrent = course.id === currentId;
        return (
          <li
            key={course.id}
            className="trail__item"
            data-state={state}
            data-current={isCurrent}
            style={{ "--i": index } as CSSProperties}
            aria-current={isCurrent ? "step" : undefined}
          >
            <span className="trail__node" aria-hidden="true">
              {state === "completed" ? (
                <Check size={18} weight="bold" />
              ) : state === "locked" ? (
                <Lock size={16} weight="duotone" />
              ) : (
                course.position
              )}
            </span>
            <CourseCard
              position={card.position}
              title={card.title}
              categories={card.categories}
              completedLessons={card.completedLessons}
              totalLessons={card.totalLessons}
              status={card.status}
              showPosition={false}
              selected={id === selectedId}
              onSelect={() => onSelect(id)}
            />
          </li>
        );
      })}
    </ol>
  );
}
