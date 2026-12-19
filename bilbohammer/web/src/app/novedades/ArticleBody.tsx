"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ArticleBlock } from "./data";

type ArticleImageBlock = Extract<ArticleBlock, { type: "image" }>;
const RICH_TEXT_CLASS =
  "space-y-2 leading-relaxed text-[var(--muted)] [&_p]:text-[var(--muted)] [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_strong]:text-[var(--text)] [&_b]:text-[var(--text)] [&_em]:text-[var(--text)] [&_u]:text-[var(--text)] [&_a]:text-[var(--accent-600)] [&_a]:underline [&_a]:hover:no-underline";

export function ArticleWithPreview({ blocks }: { blocks: ArticleBlock[] }) {
  const [previewImage, setPreviewImage] = useState<{ src: string; alt?: string } | null>(null);
  return <>
    <ArticleBody blocks={blocks} onPreview={setPreviewImage} />
    <ImagePreview previewImage={previewImage} setPreviewImage={setPreviewImage} />
  </>;
}

export function ImagePreview({ previewImage, setPreviewImage }: {
  previewImage: { src: string; alt?: string } | null; setPreviewImage: (value: null) => void;
}) {
  useEffect(() => {
    if (!previewImage) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewImage(null);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [previewImage, setPreviewImage]);
  if (!previewImage) return null;
  return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Vista ampliada de la imagen"
        onClick={() => setPreviewImage(null)}
      >
        <div className="relative max-h-full max-w-5xl">
          <button
            type="button"
            className="absolute right-4 top-4 rounded-full bg-black/70 px-3 py-1 text-sm font-semibold text-white"
            onClick={() => setPreviewImage(null)}
          >
            Cerrar
          </button>
          <img
            src={previewImage.src}
            alt={previewImage.alt || "Imagen ampliada"}
            className="max-h-[80vh] max-w-full rounded-3xl object-contain"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      </div>
  );
}

type ArticleBodyProps = {
  blocks: ArticleBlock[];
  onPreview: (image: { src: string; alt?: string }) => void;
};

export function ArticleBody({ blocks, onPreview }: ArticleBodyProps) {
  const content: ReactNode[] = [];
  let pendingParagraph: Extract<ArticleBlock, { type: "paragraph" }> | null = null;

  const flushParagraph = () => {
    if (!pendingParagraph) return;
    content.push(
      <div
        key={`paragraph-${content.length}`}
        className={RICH_TEXT_CLASS}
        dangerouslySetInnerHTML={{ __html: normalizeParagraphHtml(pendingParagraph.text) }}
      />
    );
    pendingParagraph = null;
  };

  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];

    if (block.type === "paragraph") {
      flushParagraph();
      pendingParagraph = block;
      continue;
    }

    if (block.type === "image" && (block.layout === "float-left" || block.layout === "float-right")) {
      let pairedParagraph: Extract<ArticleBlock, { type: "paragraph" }> | null = null;
      if (pendingParagraph) {
        pairedParagraph = pendingParagraph;
        pendingParagraph = null;
      } else if (blocks[index + 1]?.type === "paragraph") {
        pairedParagraph = blocks[index + 1] as Extract<ArticleBlock, { type: "paragraph" }>;
        index += 1;
      }

      if (pairedParagraph) {
        content.push(
          <FloatImageParagraph
            key={`float-${content.length}`}
            block={block}
            paragraph={pairedParagraph}
            direction={block.layout === "float-left" ? "left" : "right"}
            onPreview={onPreview}
          />
        );
        continue;
      }
    }

    flushParagraph();

    switch (block.type) {
      case "heading":
        if (block.level === 2) {
          content.push(
            <h2 key={`heading-${content.length}`} className="text-2xl font-semibold text-[var(--text)]">
              {block.text}
            </h2>
          );
        } else {
          content.push(
            <h3 key={`heading-${content.length}`} className="text-xl font-semibold text-[var(--text)]">
              {block.text}
            </h3>
          );
        }
        break;
      case "image":
        content.push(
          <figure
            key={`image-${content.length}`}
            className={`${getImageClass(block.layout)} cursor-zoom-in`}
            onClick={() => onPreview({ src: block.src, alt: block.alt })}
          >
            <img src={block.src} alt={block.alt} className="w-full h-auto object-cover" />
            {block.caption && (
              <figcaption className="px-4 py-3 text-center text-xs text-[var(--muted)]">{block.caption}</figcaption>
            )}
          </figure>
        );
        break;
      case "quote":
        content.push(
          <blockquote
            key={`quote-${content.length}`}
            className="rounded-3xl border border-[var(--accent-200)] bg-[var(--accent-50)] px-6 py-5 text-base italic text-[var(--accent-700)]"
          >
            <p>&ldquo;{block.text}&rdquo;</p>
            {block.attribution && (
              <footer className="mt-2 text-right text-xs uppercase tracking-[0.2em] text-[var(--accent-600)]">
                &mdash; {block.attribution}
              </footer>
            )}
          </blockquote>
        );
        break;
      default:
        break;
    }
  }

  flushParagraph();

  return <div className="flow-root space-y-6 text-base leading-relaxed text-[var(--text)]">{content}</div>;
}

type FloatImageParagraphProps = {
  block: ArticleImageBlock;
  paragraph: Extract<ArticleBlock, { type: "paragraph" }>;
  direction: "left" | "right";
  onPreview: (image: { src: string; alt?: string }) => void;
};

function FloatImageParagraph({ block, paragraph, direction, onPreview }: FloatImageParagraphProps) {
  const paragraphRef = useRef<HTMLDivElement | null>(null);
  const [maxFloatHeight, setMaxFloatHeight] = useState<number | null>(null);

  useEffect(() => {
    const element = paragraphRef.current;
    if (!element) return;

    const update = () => {
      const height = element.clientHeight;
      if (height > 0) {
        setMaxFloatHeight(Math.max(220, height * 1.5));
      }
    };

    update();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => update());
      observer.observe(element);
      return () => observer.disconnect();
    }

    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [paragraph.text]);

  const figureStyle = maxFloatHeight ? { maxHeight: maxFloatHeight } : undefined;

  return (
    <div className={`space-y-4 md:flex md:items-start md:gap-8 ${direction === "right" ? "md:flex-row-reverse" : ""}`}>
      <figure
        className="cursor-zoom-in overflow-hidden rounded-3xl border border-transparent bg-[var(--card-muted)] md:flex-none md:min-w-[220px] md:max-w-[360px]"
        onClick={() => onPreview({ src: block.src, alt: block.alt })}
        style={figureStyle}
      >
        <img src={block.src} alt={block.alt} className="h-auto w-full object-contain" style={figureStyle} />
        {block.caption && (
          <figcaption className="px-4 py-3 text-center text-xs text-[var(--muted)]">{block.caption}</figcaption>
        )}
      </figure>
      <div
        ref={paragraphRef}
        className={`${RICH_TEXT_CLASS} md:flex-1`}
        dangerouslySetInnerHTML={{ __html: normalizeParagraphHtml(paragraph.text) }}
      />
    </div>
  );
}

function getImageClass(layout: ArticleImageBlock["layout"]): string {
  const baseClass = "overflow-hidden rounded-3xl border border-transparent bg-[var(--card-muted)]";
  const floatLimits =
    "md:min-h-[220px] md:max-h-[360px] md:[&>img]:h-full md:[&>img]:object-cover md:[&>img]:max-h-[360px]";
  switch (layout) {
    case "float-left":
      return `${baseClass} md:float-left md:mr-6 md:mb-4 md:clear-both md:w-[45%] md:min-w-[260px] md:max-w-[400px] ${floatLimits}`;
    case "float-right":
      return `${baseClass} md:float-right md:ml-6 md:mb-4 md:clear-both md:w-[45%] md:min-w-[260px] md:max-w-[400px] ${floatLimits}`;
    case "full":
    default:
      return `${baseClass} w-full`;
  }
}

function normalizeParagraphHtml(value: string): string {
  if (!value) return "";
  const hasHtml = /<\/?[a-z][\s\S]*>/i.test(value);
  if (hasHtml) return value;
  return value.replace(/\n/g, "<br />");
}
