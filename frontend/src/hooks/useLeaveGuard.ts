import { useEffect } from "react";
import { useConfirm } from "../dialog/ConfirmContext";

const DISCARD = {
  title: "Sair sem salvar?",
  description: "Há alterações não salvas aqui. Se sair agora, elas serão descartadas.",
  confirmLabel: "Descartar e sair",
  cancelLabel: "Continuar editando",
  tone: "danger",
} as const;

export function useLeaveGuard(dirty: boolean) {
  const confirm = useConfirm();

  useEffect(() => {
    if (!dirty) return;
    let allowed = false;

    const onClick = async (event: MouseEvent) => {
      if (allowed || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#/"]') : null;
      if (!link || link.target === "_blank") return;
      event.preventDefault();
      event.stopPropagation();
      if (!(await confirm(DISCARD))) return;
      allowed = true;
      link.click();
      allowed = false;
    };
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();

    document.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [dirty, confirm]);
}
