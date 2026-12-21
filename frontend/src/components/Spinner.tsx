import { CircleNotch, type IconProps } from "@phosphor-icons/react";
import { forwardRef } from "react";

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
