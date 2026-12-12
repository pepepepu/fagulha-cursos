import { CircleNotch, type IconProps } from "@phosphor-icons/react";
import { forwardRef } from "react";

/**
 * Indicador de carregamento padrão (gira; com movimento reduzido, só pulsa).
 * Tem a mesma forma de um ícone do Phosphor, então pode entrar no lugar do ícone
 * de um botão enquanto a ação está em andamento.
 */
export const Spinner = forwardRef<SVGSVGElement, IconProps>(function Spinner(
  { className = "", size = 18, weight = "bold", ...props },
  ref,
) {
  return (
    <CircleNotch
      ref={ref}
      size={size}
      weight={weight}
      aria-hidden="true"
      {...props}
      className={`spinner${className ? ` ${className}` : ""}`}
    />
  );
});
