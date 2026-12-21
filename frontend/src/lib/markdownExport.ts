import { stripDiacritics } from "./sanitize";

export const safeFileName = (title: string, fallback: string) =>
  title.trim().replace(/[\\/:*?"<>|]+/g, "-") || fallback;

const slugify = (text: string) =>
  stripDiacritics(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export function lessonToFile(title: string, markdown: string) {
  const firstLine = markdown.trimStart().split("\n")[0] ?? "";
  const body = /^#\s/.test(firstLine) ? markdown : `# ${title}\n\n${markdown}`;
  return { name: slugify(title) || "aula", content: `${body.trimEnd()}\n` };
}

export function downloadMarkdown(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/markdown;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.md`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
