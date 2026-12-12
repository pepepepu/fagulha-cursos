import ReactMarkdown, { type Components } from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";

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

export function MarkdownRenderer({ markdown }: { markdown: string }) {
  return (
    <article className="prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize, [rehypeHighlight, { detect: true }]]}
        components={components}
      >
        {markdown}
      </ReactMarkdown>
    </article>
  );
}
