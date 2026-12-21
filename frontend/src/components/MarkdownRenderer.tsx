import ReactMarkdown, { type Components, type Options } from "react-markdown";
import "katex/dist/katex.min.css";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import rehypeSanitize, { defaultSchema, type Options as SanitizeSchema } from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

const YOUTUBE_RE =
  /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/;

export const youtubeId = (url: string) => YOUTUBE_RE.exec(url)?.[1] ?? null;

function YouTubeEmbed({ id, url }: { id: string; url: string }) {
  return (
    <>
      <div className="video-embed">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}`}
          title="Vídeo do YouTube"
          loading="lazy"
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
      <p className="video-embed__print">Vídeo: {url}</p>
    </>
  );
}

type HastChild = { type: string; tagName?: string; properties?: { href?: unknown }; value?: string };

function standaloneYouTube(node: unknown): { id: string; url: string } | null {
  const children = ((node as { children?: HastChild[] } | undefined)?.children ?? []).filter(
    (child) => !(child.type === "text" && !child.value?.trim()),
  );
  const only = children[0];
  if (children.length !== 1 || only?.tagName !== "a") return null;
  const href = typeof only.properties?.href === "string" ? only.properties.href : "";
  const id = youtubeId(href);
  return id ? { id, url: href } : null;
}

const components: Components = {
  p({ node, children, ...props }) {
    const video = standaloneYouTube(node);
    if (video) return <YouTubeEmbed {...video} />;
    return <p {...props}>{children}</p>;
  },
  a({ node: _node, href = "", children, ...props }) {
    const external = /^https?:\/\//.test(href);
    return (
      <a href={href} {...props} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        {children}
      </a>
    );
  },
  // Tabela larga não pode empurrar a página: ela rola dentro da própria moldura.
  table({ node: _node, children, ...props }) {
    return (
      <div className="prose__table" tabIndex={0} role="region" aria-label="Tabela">
        <table {...props}>{children}</table>
      </div>
    );
  },
  img({ node: _node, alt = "", ...props }) {
    return <img alt={alt} loading="lazy" decoding="async" {...props} />;
  },
};

const MATH_CLASSES = ["language-math", "math-inline", "math-display"];

export const sanitizeSchema: SanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    code: [...(defaultSchema.attributes?.code ?? []), ["className", ...MATH_CLASSES]],
    span: [...(defaultSchema.attributes?.span ?? []), ["className", ...MATH_CLASSES]],
    div: [...(defaultSchema.attributes?.div ?? []), ["className", ...MATH_CLASSES]],
  },
};

type PluggableList = NonNullable<Options["rehypePlugins"]>;

const remarkPlugins: PluggableList = [remarkGfm, remarkMath];
const rehypePlugins: PluggableList = [
  [rehypeSanitize, sanitizeSchema],
  [rehypeKatex, { throwOnError: false, strict: "ignore" }],
  [rehypeHighlight, { detect: true }],
];
const inlineRehypePlugins: PluggableList = [
  [rehypeSanitize, sanitizeSchema],
  [rehypeKatex, { throwOnError: false, strict: "ignore" }],
];
const inlineComponents: Components = {
  ...components,
  p({ node: _node, children }) {
    return <>{children}</>;
  },
};

export function MarkdownRenderer({ markdown, className }: { markdown: string; className?: string }) {
  return (
    <article className={className ? `prose ${className}` : "prose"}>
      <ReactMarkdown remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins} components={components}>
        {markdown}
      </ReactMarkdown>
    </article>
  );
}

export function InlineMarkdown({ markdown }: { markdown: string }) {
  return (
    <span className="prose-inline">
      <ReactMarkdown remarkPlugins={remarkPlugins} rehypePlugins={inlineRehypePlugins} components={inlineComponents}>
        {markdown}
      </ReactMarkdown>
    </span>
  );
}
