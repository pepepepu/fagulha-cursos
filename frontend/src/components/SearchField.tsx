import { MagnifyingGlass, XCircle } from "@phosphor-icons/react";
import { useRef, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange" | "size"> & {
  value: string;
  onChange: (value: string) => void;
  size?: "md" | "lg";
};

/**
 * Campo de busca com lupa à esquerda e "x" de limpar próprio, centralizado na
 * altura do campo. O "x" nativo do navegador (que no iOS/Android foge da área)
 * fica escondido.
 */
export function SearchField({ value, onChange, size = "md", className = "", ...rest }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const clear = () => {
    onChange("");
    ref.current?.focus();
  };

  return (
    <div className={`search-hero search-hero--${size}`}>
      <MagnifyingGlass size={size === "lg" ? 22 : 18} className="search-hero__icon" aria-hidden="true" />
      <input
        ref={ref}
        className={`input search-hero__input ${className}`.trim()}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && value) {
            e.preventDefault();
            clear();
          }
        }}
        {...rest}
      />
      {value && (
        <button type="button" className="search-hero__clear" aria-label="Limpar busca" title="Limpar busca" onClick={clear}>
          <XCircle size={size === "lg" ? 22 : 20} weight="fill" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
