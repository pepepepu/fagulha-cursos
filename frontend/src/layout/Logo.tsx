import type { CSSProperties } from "react";
import mark from "../assets/fagulha-mark.png";

/* Proporção da arte original (120 × 128). */
const RATIO = 120 / 128;

/**
 * Marca da Fagulha (a chama), pintada na cor do texto do tema: quase-preto no claro,
 * quase-branco no escuro. A arte vira máscara, então a cor vem só do CSS.
 * O nome ao lado fica com quem usa, para cada tela escolher o tamanho.
 */
export function LogoMark({ size = 30 }: { size?: number }) {
  const style = {
    height: size,
    width: Math.round(size * RATIO),
    "--logo-mark": `url("${mark}")`,
  } as CSSProperties;
  return <span className="logo-mark" aria-hidden="true" style={style} />;
}
