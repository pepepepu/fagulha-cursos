import type { CSSProperties } from "react";
import mark from "../assets/fagulha-mark.png";

const RATIO = 120 / 128;

export function LogoMark({ size = 30 }: { size?: number }) {
  const style = {
    height: size,
    width: Math.round(size * RATIO),
    "--logo-mark": `url("${mark}")`,
  } as CSSProperties;
  return <span className="logo-mark" aria-hidden="true" style={style} />;
}
