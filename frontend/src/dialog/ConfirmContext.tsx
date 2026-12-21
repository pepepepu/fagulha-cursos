import { Question, Warning, type Icon } from "@phosphor-icons/react";
import { createContext, useCallback, useContext, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "../components/Modal";

type ConfirmOptions = {
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  icon?: Icon;
};

type Pending = ConfirmOptions & { resolve: (value: boolean) => void };

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [open, setOpen] = useState(false);
  const pendingRef = useRef<Pending | null>(null);
  const titleId = useId();
  const descId = useId();

  const confirm = useCallback<ConfirmFn>(
    (options) =>
      new Promise<boolean>((resolve) => {
        pendingRef.current?.resolve(false);
        const next = { ...options, resolve };
        pendingRef.current = next;
        setPending(next);
        setOpen(true);
      }),
    [],
  );

  const settle = useCallback((value: boolean) => {
    pendingRef.current?.resolve(value);
    pendingRef.current = null;
    setOpen(false);
  }, []);

  const value = useMemo(() => confirm, [confirm]);
  const danger = pending?.tone === "danger";
  const IconComponent = pending?.icon ?? (danger ? Warning : Question);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <Modal
        open={open}
        onClose={() => settle(false)}
        labelledBy={titleId}
        describedBy={pending?.description ? descId : undefined}
        size="sm"
      >
        {pending && (
          <>
            <ModalHeader onClose={() => settle(false)}>
              <span className="confirm__icon" data-tone={pending.tone ?? "default"} aria-hidden="true">
                <IconComponent size={26} weight="duotone" />
              </span>
              <h2 id={titleId} className="confirm__title">
                {pending.title}
              </h2>
            </ModalHeader>
            {pending.description && (
              <ModalBody>
                <div id={descId} className="confirm__desc">
                  {pending.description}
                </div>
              </ModalBody>
            )}
            <ModalFooter className="confirm__actions">
              <button type="button" className="btn btn--ghost" onClick={() => settle(false)} data-autofocus={danger || undefined}>
                {pending.cancelLabel ?? "Cancelar"}
              </button>
              <button
                type="button"
                className={danger ? "btn btn--danger" : "btn btn--primary"}
                onClick={() => settle(true)}
                data-autofocus={!danger || undefined}
              >
                {pending.confirmLabel ?? "Confirmar"}
              </button>
            </ModalFooter>
          </>
        )}
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error("useConfirm precisa estar dentro de <ConfirmProvider>");
  return context;
}
