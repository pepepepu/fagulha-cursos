import { ArrowClockwise, CloudSlash, WarningCircle } from "@phosphor-icons/react";
import { ApiError } from "../api/client";

export function FormErrors({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (!error) return null;

  const offline = !(error instanceof ApiError);
  const title = offline ? "Sem conexão com o servidor" : error.message;
  const Icon = offline ? CloudSlash : WarningCircle;

  return (
    <div className="state-fill state-fill--error" role="alert">
      <span className="state-fill__icon" aria-hidden="true">
        <Icon size={30} weight="duotone" />
      </span>
      <h2 className="state-fill__title">{title}</h2>
      <p className="state-fill__desc">
        {offline
          ? "Não foi possível falar com o servidor. Confira sua internet ou se a API está rodando."
          : (error.issues ?? []).map((issue) => issue.message).join(" · ") || "Tente de novo em instantes."}
      </p>
      <div className="state-fill__action">
        <button type="button" className="btn" onClick={onRetry}>
          <ArrowClockwise size={18} /> Tentar de novo
        </button>
      </div>
    </div>
  );
}
