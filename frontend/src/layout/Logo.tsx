import mark from "../assets/fagulha-mark.png";

/** Marca da Fagulha (a chama). O nome ao lado fica com quem usa, para cada tela escolher o tamanho. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <span className="logo-mark" aria-hidden="true" style={{ height: size }}>
      <img src={mark} alt="" height={size} draggable={false} />
    </span>
  );
}
