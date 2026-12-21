import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { prefersReducedMotion } from "../lib/motion";

const EXIT_MS = 260;

export function Modal({
  open,
  onClose,
  children,
  labelledBy,
  describedBy,
  size = "md",
  dismissible = true,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  labelledBy?: string;
  describedBy?: string;
  size?: "sm" | "md" | "lg";
  dismissible?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);

  if (open && !mounted) setMounted(true);
  if (open && closing) setClosing(false);
  if (!open && mounted && !closing) setClosing(true);

  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(
      () => {
        ref.current?.close();
        setMounted(false);
        setClosing(false);
      },
      prefersReducedMotion() ? 0 : EXIT_MS,
    );
    return () => window.clearTimeout(timer);
  }, [closing]);

  useEffect(() => {
    const el = ref.current;
    if (!mounted || !el || el.open) return;
    el.showModal();
    el.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  }, [mounted]);

  if (!mounted) return null;

  return createPortal(
    <dialog
      ref={ref}
      className="modal"
      data-size={size}
      data-state={closing ? "closing" : "open"}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissible) onClose();
      }}
      onClick={(event) => {
        if (dismissible && event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal__panel">{children}</div>
    </dialog>,
    document.body,
  );
}
