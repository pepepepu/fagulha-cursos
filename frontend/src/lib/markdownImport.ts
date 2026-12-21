import { cleanMarkdown, cleanText } from "./sanitize";

const MAX_BYTES = 1024 * 1024;

type ImportedMarkdown = { title: string | null; content: string };

export async function readTextFile(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new Error("Arquivo muito grande (máximo 1 MB)");
  try {
    return (await file.text()).replace(/^\uFEFF/, "");
  } catch {
    throw new Error("Não foi possível ler o arquivo");
  }
}

export async function readMarkdownFile(file: File): Promise<ImportedMarkdown> {
  if (!/\.(md|markdown|mdx?|txt)$/i.test(file.name)) throw new Error("Escolha um arquivo .md");
  return parseMarkdown(await readTextFile(file));
}

export function parseMarkdown(raw: string): ImportedMarkdown {
  let content = cleanMarkdown(raw);
  let title: string | null = null;

  const frontmatter = /^---\n([\s\S]*?)\n---\n?/.exec(content);
  if (frontmatter) {
    const titleLine = /^title\s*:\s*(.+)$/im.exec(frontmatter[1] ?? "");
    if (titleLine?.[1]) title = cleanText(titleLine[1].replace(/^["']|["']$/g, ""));
    content = content.slice(frontmatter[0].length);
  }

  if (!title) {
    const heading = /^#\s+(.+)$/m.exec(content);
    if (heading?.[1]) title = cleanText(heading[1].replace(/[#*_`]/g, ""));
  }

  return { title: title || null, content: content.trim() + "\n" };
}
