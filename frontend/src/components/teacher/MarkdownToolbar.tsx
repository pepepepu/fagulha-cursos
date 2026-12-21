import {
  Code,
  LinkSimple,
  ListBullets,
  ListNumbers,
  Quotes,
  TextB,
  TextHTwo,
  TextItalic,
  TextStrikethrough,
  type Icon,
} from "@phosphor-icons/react";
import type { MarkdownFormat } from "../../lib/markdownFormat";
import { WarmTooltip, WarmTooltipGroup } from "../WarmTooltip";

export const MOD_KEY = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";

type FormatAction = { id: string; label: string; icon: Icon; format: MarkdownFormat; key?: string };

const FORMAT_GROUPS: FormatAction[][] = [
  [
    { id: "h2", label: "Título", icon: TextHTwo, format: { kind: "line", prefix: "## ", placeholder: "Título" } },
    { id: "bold", label: "Negrito", icon: TextB, key: "b", format: { kind: "wrap", before: "**", after: "**", placeholder: "texto" } },
    { id: "italic", label: "Itálico", icon: TextItalic, key: "i", format: { kind: "wrap", before: "_", after: "_", placeholder: "texto" } },
    { id: "strike", label: "Riscado", icon: TextStrikethrough, format: { kind: "wrap", before: "~~", after: "~~", placeholder: "texto" } },
  ],
  [
    { id: "ul", label: "Lista", icon: ListBullets, format: { kind: "line", prefix: "- ", placeholder: "item" } },
    { id: "ol", label: "Lista numerada", icon: ListNumbers, format: { kind: "line", prefix: (i) => `${i + 1}. `, placeholder: "item" } },
    { id: "quote", label: "Citação", icon: Quotes, format: { kind: "line", prefix: "> ", placeholder: "citação" } },
  ],
  [
    { id: "code", label: "Código", icon: Code, key: "e", format: { kind: "code" } },
    { id: "link", label: "Link", icon: LinkSimple, key: "k", format: { kind: "link" } },
  ],
];

export const formatForKey = (key: string) =>
  FORMAT_GROUPS.flat().find((action) => action.key === key.toLowerCase())?.format ?? null;

export function MarkdownToolbar({ onFormat }: { onFormat: (format: MarkdownFormat) => void }) {
  return (
    <WarmTooltipGroup>
      <div className="md-toolbar" role="toolbar" aria-label="Formatação do Markdown">
        {FORMAT_GROUPS.map((group, index) => (
          <div key={index} className="md-toolbar__group">
            {group.map(({ id, label, icon: Glyph, format, key }) => (
              <WarmTooltip key={id} content={label} shortcut={key ? `${MOD_KEY} ${key.toUpperCase()}` : undefined}>
                <button
                  type="button"
                  className="md-toolbar__btn"
                  aria-label={label}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => onFormat(format)}
                >
                  <Glyph size={18} />
                </button>
              </WarmTooltip>
            ))}
          </div>
        ))}
      </div>
    </WarmTooltipGroup>
  );
}
