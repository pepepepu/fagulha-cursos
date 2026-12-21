import {
  ArrowCounterClockwise,
  ArrowsInSimple,
  ArrowsOutSimple,
  DotsSixVertical,
  GearSix,
  Pause,
  Play,
  X,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { IconButton } from "../components/IconButton";
import { dur, gsap, useGSAP, DURATION, EASE, RISE, STAGGER } from "../lib/motion";
import { readStorage, writeStorage } from "../lib/storage";
import { useToast } from "../toast/ToastContext";
import { MatchFlame, type MatchState } from "./MatchFlame";

type Phase = "focus" | "break";
type Settings = Record<Phase, number>;
type Position = { x: number; y: number };

const SETTINGS_KEY = "elux:pomodoro";
const POSITION_KEY = "elux:pomodoro-pos";
const DEFAULTS: Settings = { focus: 25, break: 5 };
const MARGIN = 8;

const PHASE_LABEL: Record<Phase, string> = { focus: "Foco", break: "Pausa" };
const DONE_MESSAGE: Record<Phase, string> = {
  focus: "Ciclo de foco concluído. Hora de uma pausa.",
  break: "Pausa concluída. Pronto para mais um ciclo?",
};

const clampMinutes = (value: number) => Math.min(120, Math.max(1, Math.round(value) || 1));
const format = (totalSeconds: number) => {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

function clampToViewport(pos: Position, el: HTMLElement | null): Position {
  const width = el?.offsetWidth ?? 260;
  const height = el?.offsetHeight ?? 160;
  return {
    x: Math.min(Math.max(MARGIN, pos.x), window.innerWidth - width - MARGIN),
    y: Math.min(Math.max(MARGIN, pos.y), window.innerHeight - height - MARGIN),
  };
}

export function Pomodoro({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const [settings, setSettings] = useState<Settings>(() => readStorage(SETTINGS_KEY, DEFAULTS));
  const [phase, setPhase] = useState<Phase>("focus");
  const [remaining, setRemaining] = useState(() => settings.focus * 60);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState<Phase | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [compact, setCompact] = useState(false);
  const [position, setPosition] = useState<Position | null>(() => readStorage<Position | null>(POSITION_KEY, null));
  const [dragging, setDragging] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const endAt = useRef(0);
  const remainingRef = useRef(remaining);
  remainingRef.current = remaining;
  const drag = useRef<{ dx: number; dy: number; moved: boolean } | null>(null);

  useEffect(() => writeStorage(SETTINGS_KEY, settings), [settings]);

  useEffect(() => {
    if (!running) return;
    endAt.current = Date.now() + remainingRef.current * 1000;

    const id = window.setInterval(() => {
      const left = Math.max(0, Math.round((endAt.current - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) {
        window.clearInterval(id);
        setRunning(false);
        setFinished(phase);
        setCompact(false);
        toast.info(DONE_MESSAGE[phase], { duration: 8000 });
        const next: Phase = phase === "focus" ? "break" : "focus";
        setPhase(next);
        setRemaining(settings[next] * 60);
      }
    }, 250);

    return () => window.clearInterval(id);
  }, [running, phase, settings, toast]);

  const keepInside = useCallback(() => {
    setPosition((pos) => (pos ? clampToViewport(pos, rootRef.current) : pos));
  }, []);
  useEffect(() => {
    keepInside();
  }, [compact, showSettings, finished, keepInside]);
  useEffect(() => {
    window.addEventListener("resize", keepInside);
    return () => window.removeEventListener("resize", keepInside);
  }, [keepInside]);

  const frame = useRef<{ w: number; h: number; radius: string } | null>(null);
  const view = `${compact ? "compact" : "full"}-${showSettings && !running ? "settings" : ""}-${finished ?? ""}`;
  const lastView = useRef(view);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const prev = frame.current;
    const changed = lastView.current !== view;
    const wasCompact = lastView.current.startsWith("compact");
    lastView.current = view;
    if (!changed && prev) return;

    gsap.killTweensOf(el, "width,height,borderRadius");
    gsap.set(el, { clearProps: "width,height,borderRadius,overflow" });
    const next = { w: el.offsetWidth, h: el.offsetHeight, radius: getComputedStyle(el).borderRadius };
    frame.current = next;
    if (!prev || dur(1) === 0) return;

    gsap.fromTo(
      el,
      { width: prev.w, height: prev.h, borderRadius: prev.radius, overflow: "hidden" },
      {
        width: next.w,
        height: next.h,
        borderRadius: next.radius,
        duration: DURATION.slow,
        ease: EASE.inOut,
        clearProps: "width,height,borderRadius,overflow",
        onComplete: keepInside,
      },
    );

    const switchedMode = wasCompact !== compact;
    const targets = switchedMode
      ? Array.from(el.children)
      : Array.from(el.querySelectorAll(".pomodoro__settings"));
    if (targets.length) {
      gsap.fromTo(
        targets,
        { autoAlpha: 0, y: switchedMode ? 0 : -6 },
        {
          autoAlpha: 1,
          y: 0,
          duration: DURATION.base,
          delay: switchedMode ? 0.14 : 0.1,
          stagger: STAGGER / 2,
          ease: EASE.out,
          clearProps: "opacity,visibility,transform",
        },
      );
    }
  });

  useGSAP(
    () => {
      gsap.from(rootRef.current, { y: RISE, scale: 0.96, autoAlpha: 0, duration: dur(DURATION.enter), ease: EASE.out });
    },
    { scope: rootRef },
  );

  useGSAP(
    () => {
      if (!finished || !rootRef.current) return;
      gsap.fromTo(
        rootRef.current,
        { boxShadow: "0 0 0 0 rgba(232, 74, 39, 0)" },
        {
          boxShadow: "0 0 0 8px rgba(232, 74, 39, 0.2)",
          duration: dur(0.9),
          yoyo: true,
          repeat: 3,
          ease: EASE.ambient,
          clearProps: "boxShadow",
        },
      );
    },
    { dependencies: [finished] },
  );

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button, input, label")) return;
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    drag.current = { dx: event.clientX - rect.left, dy: event.clientY - rect.top, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    drag.current.moved = true;
    setDragging(true);
    setPosition(
      clampToViewport({ x: event.clientX - drag.current.dx, y: event.clientY - drag.current.dy }, rootRef.current),
    );
  };

  const onPointerUp = () => {
    if (drag.current?.moved) setPosition((pos) => (writeStorage(POSITION_KEY, pos), pos));
    drag.current = null;
    setDragging(false);
  };

  const start = () => {
    setFinished(null);
    setShowSettings(false);
    setRunning(true);
    setCompact(true);
  };

  const reset = () => {
    setRunning(false);
    setFinished(null);
    setRemaining(settings[phase] * 60);
  };

  const updateSetting = (key: Phase, value: number) => {
    const minutes = clampMinutes(value);
    setSettings((s) => ({ ...s, [key]: minutes }));
    if (!running && key === phase) setRemaining(minutes * 60);
  };

  const total = settings[phase] * 60;
  const progress = total > 0 ? 1 - remaining / total : 0;
  const matchState: MatchState = running
    ? "burning"
    : finished
      ? "done"
      : remaining < total
        ? "paused"
        : "idle";
  const caption =
    matchState === "burning"
      ? phase === "focus"
        ? "A fagulha está acesa. Foco!"
        : "Respire. A pausa também queima."
      : matchState === "paused"
        ? "Pausado. A brasa espera."
        : matchState === "done"
          ? "Apagou. Ciclo concluído."
          : "Acenda para começar.";

  const style = position ? { left: position.x, top: position.y, right: "auto", bottom: "auto" } : undefined;

  return (
    <div
      ref={rootRef}
      className="pomodoro glass no-print"
      data-phase={phase}
      data-compact={compact || undefined}
      data-dragging={dragging || undefined}
      role="region"
      aria-label={`Pomodoro: ${PHASE_LABEL[phase]}, ${format(remaining)}${running ? ", em andamento" : ""}`}
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {compact ? (
        <div className="pomodoro__compact">
          <DotsSixVertical size={16} className="pomodoro__grip" aria-hidden="true" />
          <MatchFlame progress={progress} state={matchState} size="sm" />
          <span className="pomodoro__time pomodoro__time--compact">{format(remaining)}</span>
          {running ? (
            <IconButton label="Pausar" size="sm" onClick={() => setRunning(false)}>
              <Pause size={16} weight="fill" />
            </IconButton>
          ) : (
            <IconButton label="Continuar" size="sm" onClick={start}>
              <Play size={16} weight="fill" />
            </IconButton>
          )}
          <IconButton label="Expandir Pomodoro" size="sm" onClick={() => setCompact(false)}>
            <ArrowsOutSimple size={16} />
          </IconButton>
        </div>
      ) : (
        <>
          <div className="pomodoro__head">
            <span className="pomodoro__phase eyebrow">
              <DotsSixVertical size={16} className="pomodoro__grip" aria-hidden="true" />
              <span className="pomodoro__dot" aria-hidden="true" />
              {PHASE_LABEL[phase]}
            </span>
            <div className="pomodoro__actions">
              <IconButton label="Compactar" size="sm" onClick={() => setCompact(true)}>
                <ArrowsInSimple size={16} />
              </IconButton>
              <IconButton
                label="Configurar tempos"
                size="sm"
                active={showSettings}
                disabled={running}
                onClick={() => setShowSettings((v) => !v)}
              >
                <GearSix size={16} />
              </IconButton>
              <IconButton label="Fechar Pomodoro" size="sm" onClick={onClose}>
                <X size={16} />
              </IconButton>
            </div>
          </div>

          <div className="pomodoro__body">
            <MatchFlame progress={progress} state={matchState} />
            <div className="pomodoro__main">
              <div className="pomodoro__time" aria-live="off">
                {format(remaining)}
              </div>
              <p className="pomodoro__caption">{caption}</p>
              <div className="pomodoro__controls">
                {running ? (
                  <IconButton label="Pausar" glass onClick={() => setRunning(false)}>
                    <Pause size={20} weight="fill" />
                  </IconButton>
                ) : (
                  <IconButton label="Iniciar" glass onClick={start}>
                    <Play size={20} weight="fill" />
                  </IconButton>
                )}
                <IconButton label="Reiniciar" glass onClick={reset}>
                  <ArrowCounterClockwise size={20} />
                </IconButton>
              </div>
            </div>
          </div>

          {showSettings && !running && (
            <div className="pomodoro__settings">
              <label className="field">
                <span className="field__label">Foco (min)</span>
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={120}
                  value={settings.focus}
                  onChange={(e) => updateSetting("focus", Number(e.target.value))}
                />
              </label>
              <label className="field">
                <span className="field__label">Pausa (min)</span>
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={120}
                  value={settings.break}
                  onChange={(e) => updateSetting("break", Number(e.target.value))}
                />
              </label>
            </div>
          )}

        </>
      )}
    </div>
  );
}
