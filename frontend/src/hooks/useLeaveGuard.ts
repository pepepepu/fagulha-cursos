import { useCallback, useEffect, useRef } from "react";
import { useBlocker, type BlockerFunction } from "react-router";
import { useConfirm } from "../dialog/ConfirmContext";

const DISCARD = {
  title: "Sair sem salvar?",
  description: "Há alterações não salvas aqui. Se sair agora, elas serão descartadas.",
  confirmLabel: "Descartar e sair",
  cancelLabel: "Continuar editando",
  tone: "danger",
} as const;

const SESSION_END_PATH = "/login";

export function useLeaveGuard(dirty: boolean) {
  const confirm = useConfirm();
  const allowed = useRef(false);

  const shouldBlock = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) =>
      dirty &&
      !allowed.current &&
      nextLocation.pathname !== currentLocation.pathname &&
      nextLocation.pathname !== SESSION_END_PATH,
    [dirty],
  );
  const blocker = useBlocker(shouldBlock);

  useEffect(() => {
    if (blocker.state !== "blocked") return;
    let active = true;
    void confirm(DISCARD).then((leave) => {
      if (!active) return;
      if (leave) blocker.proceed();
      else blocker.reset();
    });
    return () => {
      active = false;
    };
  }, [blocker, confirm]);

  useEffect(() => {
    if (!dirty) return;
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [dirty]);

  return useCallback(() => {
    allowed.current = true;
  }, []);
}
