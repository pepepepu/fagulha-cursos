import { useRef } from "react";
import { DURATION, dur, EASE, gsap, useGSAP } from "../lib/motion";

const clamp01 = (value: number) => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));

export function ProgressBar({ value, label = "Progresso" }: { value: number; label?: string }) {
  const fillRef = useRef<HTMLDivElement>(null);
  const v = clamp01(value);

  useGSAP(
    () => {
      gsap.to(fillRef.current, { scaleX: v, duration: dur(DURATION.fill), ease: EASE.out });
    },
    { dependencies: [v] },
  );

  return (
    <div
      className="progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
      data-complete={v >= 1}
    >
      <div ref={fillRef} className="progress__fill" />
    </div>
  );
}

type RingProps = { value: number; size?: number; stroke?: number; label?: string };

export function ProgressRing({ value, size = 88, stroke = 8, label = "Progresso" }: RingProps) {
  const circleRef = useRef<SVGCircleElement>(null);
  const v = clamp01(value);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const percent = Math.round(v * 100);

  useGSAP(
    () => {
      gsap.to(circleRef.current, {
        strokeDashoffset: circumference * (1 - v),
        duration: dur(DURATION.fill),
        ease: EASE.out,
      });
    },
    { dependencies: [v, circumference] },
  );

  return (
    <div
      className="ring"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: ${percent}%`}
      data-complete={v >= 1}
    >
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ring__track" cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} />
        <circle
          ref={circleRef}
          className="ring__value"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="ring__label" style={{ fontSize: size * 0.22 }}>
        {percent}%
      </span>
    </div>
  );
}
