import { X } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { prefersReducedMotion } from "../lib/motion";
import { IconButton } from "./IconButton";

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

export function ModalHeader({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <header className="modal__head">
      <div className="modal__heading">{children}</div>
      <IconButton label="Fechar" onClick={onClose}>
        <X size={18} />
      </IconButton>
    </header>
  );
}

export function ModalBody({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`modal__body scroll-area ${className}`.trim()}>{children}</div>;
}

export function ModalFooter({ className = "", children }: { className?: string; children: ReactNode }) {
  return <footer className={`modal__foot ${className}`.trim()}>{children}</footer>;
}

export function ModalFeedback({ signal, children }: { signal: unknown; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (signal) ref.current?.scrollIntoView({ block: "nearest" });
  }, [signal]);
  return signal ? (
    <div ref={ref} className="modal__feedback">
      {children}
    </div>
  ) : null;
}
