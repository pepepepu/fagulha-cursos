export type MarkdownFormat =
  | { kind: "wrap"; before: string; after: string; placeholder: string }
  | { kind: "line"; prefix: string | ((index: number) => string); placeholder: string }
  | { kind: "link" }
  | { kind: "code" };

type TextEdit = { from: number; to: number; insert: string; selectFrom: number; selectTo: number };

const LINK_TARGET = "https://";

export function formatSelection(value: string, start: number, end: number, format: MarkdownFormat): TextEdit {
  const selected = value.slice(start, end);
  const around = (before: string, text: string, after: string): TextEdit => ({
    from: start,
    to: end,
    insert: `${before}${text}${after}`,
    selectFrom: start + before.length,
    selectTo: start + before.length + text.length,
  });

  if (format.kind === "wrap") return around(format.before, selected || format.placeholder, format.after);

  if (format.kind === "link") return around(`[${selected || "texto do link"}](`, LINK_TARGET, ")");

  if (format.kind === "code") {
    const isBlock = !selected || selected.includes("\n");
    return isBlock ? around("\n```\n", selected || "código", "\n```\n") : around("`", selected, "`");
  }

  const from = value.lastIndexOf("\n", start - 1) + 1;
  const lineEnd = value.indexOf("\n", end);
  const to = lineEnd === -1 ? value.length : lineEnd;
  const { prefix, placeholder } = format;
  const insert = (value.slice(from, to) || placeholder)
    .split("\n")
    .map((line, index) => `${typeof prefix === "string" ? prefix : prefix(index)}${line}`)
    .join("\n");
  return { from, to, insert, selectFrom: from, selectTo: from + insert.length };
}

export const applyEdit = (value: string, { from, to, insert }: TextEdit) =>
  value.slice(0, from) + insert + value.slice(to);
