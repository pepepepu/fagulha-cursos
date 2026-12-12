import {
  Browser,
  Cloud,
  Cube,
  Database,
  DeviceMobile,
  GitBranch,
  HardDrives,
  PenNib,
  PlugsConnected,
  ShieldCheck,
  Swatches,
  TreeStructure,
  Tag,
  type Icon,
} from "@phosphor-icons/react";
import { iconByName } from "./iconLibrary";

export type CategoryStyle = { name: string; icon: Icon; color: string; bg: string };

export const CATEGORY_STYLES: Record<string, CategoryStyle> = {
  "front-end": { name: "Front-end", icon: Browser, color: "#456aa8", bg: "#e3e8f1" },
  "back-end": { name: "Back-end", icon: HardDrives, color: "#5a5aa6", bg: "#e7e5f1" },
  api: { name: "API", icon: PlugsConnected, color: "#3d7772", bg: "#dde9e6" },
  "ui-ux": { name: "UI/UX", icon: Swatches, color: "#7d5aa3", bg: "#ece5f0" },
  design: { name: "Design", icon: PenNib, color: "#a6587a", bg: "#f1e3e8" },
  "banco-de-dados": { name: "Banco de Dados", icon: Database, color: "#9a7234", bg: "#f1e9d9" },
  fundamentos: { name: "Fundamentos", icon: Cube, color: "#3f7a60", bg: "#dfebe3" },
  devops: { name: "DevOps", icon: Cloud, color: "#3f7195", bg: "#e0e9ef" },
  testes: { name: "Testes", icon: ShieldCheck, color: "#677d3c", bg: "#e8ecdc" },
  mobile: { name: "Mobile", icon: DeviceMobile, color: "#a8653e", bg: "#f2e6db" },
  arquitetura: { name: "Arquitetura", icon: TreeStructure, color: "#4e5566", bg: "#e5e4e6" },
  git: { name: "Git", icon: GitBranch, color: "#a65450", bg: "#f2e2df" },
};

const NEUTRAL = { color: "#5d6270", bg: "#e7e5e4" };

export const CATEGORY_COLORS: Record<string, { label: string; color: string; bg: string }> = {
  azul: { label: "Azul", color: "#456aa8", bg: "#e3e8f1" },
  indigo: { label: "Índigo", color: "#5a5aa6", bg: "#e7e5f1" },
  violeta: { label: "Violeta", color: "#7d5aa3", bg: "#ece5f0" },
  rosa: { label: "Rosa", color: "#a6587a", bg: "#f1e3e8" },
  vermelho: { label: "Vermelho", color: "#a65450", bg: "#f2e2df" },
  laranja: { label: "Laranja", color: "#a8653e", bg: "#f2e6db" },
  ambar: { label: "Âmbar", color: "#9a7234", bg: "#f1e9d9" },
  lima: { label: "Lima", color: "#677d3c", bg: "#e8ecdc" },
  verde: { label: "Verde", color: "#3f7a60", bg: "#dfebe3" },
  petroleo: { label: "Petróleo", color: "#3d7772", bg: "#dde9e6" },
  celeste: { label: "Celeste", color: "#3f7195", bg: "#e0e9ef" },
  ardosia: { label: "Ardósia", color: "#4e5566", bg: "#e5e4e6" },
  android: { label: "Android", color: "#4c7c4e", bg: "#e2ebdf" },
  ios: { label: "iOS", color: "#3f6aa9", bg: "#e2e8f1" },
  /* Tons extras (dez/2026): vivos (mais saturados) e profundos (bem escuros), para se
     distinguirem dos 14 tons suaves acima. O texto dos selos passa de 4.5:1 nos dois temas.
     As chaves vão para o banco: não renomear. */
  fucsia: { label: "Fúcsia", color: "#d13d91", bg: "#fce3ee" },
  chiclete: { label: "Chiclete", color: "#d95b7f", bg: "#fee3e8" },
  coral: { label: "Coral", color: "#dc5f52", bg: "#ffe4e0" },
  tangerina: { label: "Tangerina", color: "#de6907", bg: "#fde6da" },
  ouro: { label: "Ouro", color: "#c38e01", bg: "#f5ead5" },
  pistache: { label: "Pistache", color: "#75a322", bg: "#e5efda" },
  esmeralda: { label: "Esmeralda", color: "#009a5c", bg: "#dbf2e4" },
  ciano: { label: "Ciano", color: "#00a1a9", bg: "#d5f2f3" },
  ceu: { label: "Céu", color: "#1c90cb", bg: "#d9effd" },
  royal: { label: "Royal", color: "#315dd4", bg: "#e1ebff" },
  eletrico: { label: "Roxo elétrico", color: "#8448d9", bg: "#ede7fd" },
  orquidea: { label: "Orquídea", color: "#bb5bb9", bg: "#f7e5f6" },
  vinho: { label: "Vinho", color: "#71232f", bg: "#ffe4e5" },
  chocolate: { label: "Chocolate", color: "#613f27", bg: "#f5e8e0" },
  musgo: { label: "Musgo", color: "#49531a", bg: "#e9eedc" },
  floresta: { label: "Floresta", color: "#1d4e2b", bg: "#e0f0e3" },
  abissal: { label: "Abissal", color: "#0d4b51", bg: "#deeff1" },
  marinho: { label: "Marinho", color: "#1e345e", bg: "#e3ecfc" },
  berinjela: { label: "Berinjela", color: "#512b5a", bg: "#f4e6f7" },
  chumbo: { label: "Chumbo", color: "#2a2e33", bg: "#eaebed" },
};

export type CategoryInput = string | { slug: string; icon?: string | null; color?: string | null; name?: string };

export function defaultCategoryColor(slug: string) {
  const base = CATEGORY_STYLES[slug];
  return { color: base?.color ?? NEUTRAL.color, bg: base?.bg ?? NEUTRAL.bg };
}

export function categoryStyle(category: CategoryInput): CategoryStyle {
  const slug = typeof category === "string" ? category : category.slug;
  const chosenIcon = typeof category === "string" ? null : iconByName(category.icon);
  const chosenColor = typeof category === "string" || !category.color ? null : CATEGORY_COLORS[category.color];
  const base = CATEGORY_STYLES[slug];
  const fallback = defaultCategoryColor(slug);
  return {
    name: base?.name ?? (typeof category === "string" ? slug : category.name ?? slug),
    color: chosenColor?.color ?? fallback.color,
    bg: chosenColor?.bg ?? fallback.bg,
    icon: chosenIcon ?? base?.icon ?? Tag,
  };
}
