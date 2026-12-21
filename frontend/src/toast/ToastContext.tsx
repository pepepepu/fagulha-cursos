import { CheckCircle, Info, WarningCircle, X } from "@phosphor-icons/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ApiError } from "../api/client";
import { IconButton } from "../components/IconButton";
import { DURATION, dur, EASE, gsap, RISE, useGSAP } from "../lib/motion";

type ToastKind = "success" | "error" | "info";

type ToastItem = {
  id: number;
  kind: ToastKind;
  title: string;
  description?: string;
  duration: number;
  leaving: boolean;
};

type ToastOptions = { description?: string; duration?: number };

type ToastApi = {
  success: (title: string, options?: ToastOptions) => void;
  info: (title: string, options?: ToastOptions) => void;
  error: (titleOrError: unknown, options?: ToastOptions) => void;
  dismiss: (id: number) => void;
  clear: () => void;
};

const MAX_VISIBLE = 4;
const DEFAULT_DURATION: Record<ToastKind, number> = { success: 3500, info: 4000, error: 6500 };

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) {
    if (error instanceof TypeError) return "Não foi possível falar com o servidor";
    return error.message;
  }
  if (typeof error === "string") return error;
  return "Algo deu errado";
}

function errorDetails(error: unknown): string | undefined {
  if (!(error instanceof ApiError) || !error.issues?.length) return undefined;
  const messages = [...new Set(error.issues.map((issue) => issue.message))];
  return messages.join(" · ") || undefined;
}

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const recent = useRef(new Map<string, number>());

  const remove = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const dismiss = useCallback(
    (id: number) => setToasts((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t))),
    [],
  );

  const push = useCallback((kind: ToastKind, title: string, options: ToastOptions = {}) => {
    const key = `${kind}:${title}:${options.description ?? ""}`;
    const now = Date.now();
    if ((recent.current.get(key) ?? 0) > now - 1200) return;
    recent.current.set(key, now);

    const toast: ToastItem = {
      id: nextId.current++,
      kind,
      title,
      description: options.description,
      duration: options.duration ?? DEFAULT_DURATION[kind],
      leaving: false,
    };
    setToasts((list) => [...list, toast].slice(-MAX_VISIBLE));
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      success: (title, options) => push("success", title, options),
      info: (title, options) => push("info", title, options),
      error: (titleOrError, options) =>
        push("error", errorMessage(titleOrError), {
          ...options,
          description: options?.description ?? errorDetails(titleOrError),
        }),
      dismiss,
      clear: () => setToasts([]),
    }),
    [push, dismiss],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} onRemoved={remove} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast precisa estar dentro de <ToastProvider>");
  return context;
}

function ToastViewport({
  toasts,
  onDismiss,
  onRemoved,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
  onRemoved: (id: number) => void;
}) {
  return (
    <section className="toast-viewport no-print" aria-label="Notificações">
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} onDismiss={onDismiss} onRemoved={onRemoved} />
      ))}
    </section>
  );
}

const ICON: Record<ToastKind, ReactNode> = {
  success: <CheckCircle size={22} weight="fill" />,
  error: <WarningCircle size={22} weight="fill" />,
  info: <Info size={22} weight="fill" />,
};

function ToastCard({
  toast,
  onDismiss,
  onRemoved,
}: {
  toast: ToastItem;
  onDismiss: (id: number) => void;
  onRemoved: (id: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);

  useGSAP(() => {
    gsap.from(ref.current, { y: -RISE, scale: 0.96, autoAlpha: 0, duration: dur(DURATION.enter), ease: EASE.out });
  });

  useGSAP(
    () => {
      if (!toast.leaving) return;
      gsap
        .timeline({ onComplete: () => onRemoved(toast.id) })
        .to(ref.current, { x: 28, autoAlpha: 0, duration: dur(DURATION.base), ease: EASE.in })
        .to(ref.current, {
          height: 0,
          marginBottom: -10,
          paddingTop: 0,
          paddingBottom: 0,
          duration: dur(DURATION.base),
          ease: EASE.inOut,
        });
    },
    { dependencies: [toast.leaving] },
  );

  useEffect(() => {
    if (paused || toast.leaving) return;
    const timer = window.setTimeout(() => onDismiss(toast.id), toast.duration);
    return () => window.clearTimeout(timer);
  }, [paused, toast.leaving, toast.duration, toast.id, onDismiss]);

  return (
    <div
      ref={ref}
      className="toast glass"
      data-kind={toast.kind}
      role={toast.kind === "error" ? "alert" : "status"}
      aria-live={toast.kind === "error" ? "assertive" : "polite"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="toast__icon" aria-hidden="true">
        {ICON[toast.kind]}
      </span>
      <div className="toast__text">
        <strong>{toast.title}</strong>
        {toast.description && <span>{toast.description}</span>}
      </div>
      <IconButton label="Fechar notificação" size="sm" onClick={() => onDismiss(toast.id)}>
        <X size={16} />
      </IconButton>
    </div>
  );
}
