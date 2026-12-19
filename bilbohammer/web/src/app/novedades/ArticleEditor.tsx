"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArticleBlocksEditor, useArticleBlocks, serializeBlock, fileToDataUrl, generateId } from "./ArticleBlocksEditor";
import type { Article, ArticleCategory, ArticleStatus } from "./data";
import { CATEGORY_LABELS } from "./data";

type ArticleEditorMode = "create" | "edit";

type EditableArticle = Omit<Article, "comments">;

type Props = {
  mode: ArticleEditorMode;
  initialValue?: EditableArticle;
  initialComments?: Article["comments"];
  defaultCategory?: ArticleCategory;
  linkEventId?: string | null;
  returnTo?: string | null;
};

export function ArticleEditor({
  mode,
  initialValue,
  initialComments = [],
  defaultCategory = "news",
  linkEventId,
  returnTo,
}: Props) {
  const router = useRouter();

  const [title, setTitle] = useState(initialValue?.title ?? "");
  const [slug, setSlug] = useState(initialValue?.slug ?? "");
  const normalizedDefaultCategory: ArticleCategory =
    defaultCategory === "news" || defaultCategory === "chronicles" || defaultCategory === "members"
      ? defaultCategory
      : "news";
  const initialCategories =
    initialValue?.categories && initialValue.categories.length > 0
      ? initialValue.categories
      : initialValue
        ? [initialValue.category]
        : [normalizedDefaultCategory];
  const [categories, setCategories] = useState<ArticleCategory[]>(initialCategories);
  const [status, setStatus] = useState<ArticleStatus>(initialValue?.status ?? "draft");
  const [author, setAuthor] = useState(initialValue?.author ?? "");
  const [date, setDate] = useState(initialValue?.date ?? new Date().toISOString().slice(0, 10));
  const [banner, setBanner] = useState(initialValue?.banner ?? "");
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreviewUrl, setBannerPreviewUrl] = useState<string | null>(null);
  const [tags, setTags] = useState(initialValue?.tags.join(", ") ?? "");
  const [summary, setSummary] = useState(initialValue?.summary ?? "");
  const [blocks, setBlocks] = useArticleBlocks(initialValue?.body);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const pageTitle = mode === "create" ? "Crear nueva noticia" : "Editar noticia";
  const submitLabel = mode === "create" ? "Crear noticia" : "Guardar cambios";

  const isValid = useMemo(() => {
    const hasBanner = Boolean(bannerFile || banner);
    return (
      hasBanner &&
      categories.length > 0 &&
      title.trim().length > 3 &&
      summary.trim().length > 10 &&
      blocks.length > 0
    );
  }, [banner, bannerFile, blocks.length, categories.length, summary, title]);

  useEffect(() => {
    return () => {
      if (bannerPreviewUrl && bannerPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(bannerPreviewUrl);
      }
    };
  }, [bannerPreviewUrl]);

  const toggleCategory = (value: ArticleCategory) => {
    setCategories((prev) => {
      if (prev.includes(value)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== value);
      }
      return [...prev, value];
    });
  };

  const handleBannerFileChange = (file: File) => {
    if (bannerPreviewUrl && bannerPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(bannerPreviewUrl);
    }
    const objectUrl = URL.createObjectURL(file);
    setBannerFile(file);
    setBannerPreviewUrl(objectUrl);
    setBanner(objectUrl);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isValid) {
      setStatusMessage(
        "Completa al menos el título, el resumen, selecciona una categoría y añade contenido al cuerpo de la noticia.",
      );
      return;
    }

    setSaving(true);
    setStatusMessage("Guardando noticia...");
    try {
      const selectedCategories: ArticleCategory[] =
        categories.length > 0 ? categories : (["news"] as ArticleCategory[]);
      const slugValue = (slug || generateSlug(title)).trim();
      const bannerDataUrl = bannerFile ? await fileToDataUrl(bannerFile) : banner;
      const bodyBlocks = await Promise.all(blocks.map((block) => serializeBlock(block)));

      const article: Article = {
        id: initialValue?.id ?? generateId(),
        category: selectedCategories[0],
        categories: selectedCategories,
        status,
        slug: slugValue,
        title: title.trim(),
        author: author.trim() || "Equipo Bilbohammer",
        date,
        banner: bannerDataUrl,
        tags: parseTags(tags),
        summary: summary.trim(),
        body: bodyBlocks,
        comments: initialComments,
      };

      const response = await fetch("/api/novedades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ article }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "No se pudo guardar la noticia.");
      }

      const data = (await response.json()) as { id: string; slug: string; category: ArticleCategory };

      if (linkEventId) {
        const chronicleResponse = await fetch(
          `/api/events/${encodeURIComponent(linkEventId)}/chronicle`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chronicleArticleId: data.id }),
          },
        );
        if (!chronicleResponse.ok) {
          const chroniclePayload = await chronicleResponse.json().catch(() => null);
          throw new Error(
            chroniclePayload?.error ?? "No se pudo vincular la cronica con el evento.",
          );
        }
      }

      setStatusMessage("Noticia guardada correctamente. Redirigiendo...");
      const targetUrl =
        returnTo && returnTo.length > 0
          ? returnTo
          : `/novedades/${data.category}/${data.slug}`;
      router.push(targetUrl);
      router.refresh();
    } catch (error) {
      console.error("[novedades] error guardando noticia", error);
      setStatusMessage(
        error instanceof Error
          ? error.message
          : "Ocurrió un problema al guardar la noticia. Inténtalo de nuevo.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-6">
      <header className="rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-8">
        <h1 className="text-3xl font-bold text-[var(--text)] sm:text-4xl">{pageTitle}</h1>
        <p className="mt-3 text-sm text-[var(--muted)]">
          Completa la información, añade bloques de contenido (texto, citas, imágenes) y guarda el borrador para
          publicarlo más tarde.
        </p>
        {statusMessage && (
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-600)]">
            {statusMessage}
          </p>
        )}
      </header>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid gap-6 rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-6 md:grid-cols-2">
          <LabeledInput label="Título" required>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="w-full rounded-2xl border border-[var(--hairline)] bg-[var(--card-muted)] px-4 py-3 text-sm text-[var(--text)] focus:border-[var(--accent-400)] focus:outline-none"
              placeholder="Ej. Nueva campaña de iniciación"
              required
            />
          </LabeledInput>
          <LabeledInput label="Slug" helper="Si lo dejas vacío se generará automáticamente desde el título.">
            <input
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              className="w-full rounded-2xl border border-[var(--hairline)] bg-[var(--card-muted)] px-4 py-3 text-sm text-[var(--text)] focus:border-[var(--accent-400)] focus:outline-none"
              placeholder="campana-iniciacion-otono-2025"
            />
          </LabeledInput>
          <LabeledFieldset
            label="Categorías"
            helper="Selecciona al menos una categoría. La primera determinará la ruta principal de la noticia."
            required
          >
            <div className="flex flex-col gap-2">
              {(Object.keys(CATEGORY_LABELS) as ArticleCategory[]).map((value) => {
                const id = `article-category-${value}`;
                const checked = categories.includes(value);
                return (
                  <div key={value} className="flex items-center gap-3">
                    <input
                      id={id}
                      type="checkbox"
                      className="h-4 w-4 rounded border border-[var(--hairline)] bg-[var(--card)] text-[var(--accent-600)] focus:ring-2 focus:ring-[var(--accent-400)]"
                      checked={checked}
                      onChange={() => toggleCategory(value)}
                    />
                    <label htmlFor={id} className="text-sm text-[var(--text)]">
                      {CATEGORY_LABELS[value]}
                    </label>
                  </div>
                );
              })}
            </div>
          </LabeledFieldset>
          <LabeledFieldset
            label="Estado de la publicaciИn"
            helper="Los borradores no aparecen en el listado pЯblico; solo editores y administradores pueden verlos."
          >
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value as ArticleStatus)}
              className="w-full rounded-2xl border border-[var(--hairline)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--text)] focus:border-[var(--accent-400)] focus:outline-none [&>option]:bg-[var(--card)] [&>option]:text-[var(--text)] [&>option]:font-medium"
            >
              <option value="draft">Borrador</option>
              <option value="published">Publicada</option>
            </select>
          </LabeledFieldset>
          <LabeledInput label="Autor">
            <input
              value={author}
              onChange={(event) => setAuthor(event.target.value)}
              className="w-full rounded-2xl border border-[var(--hairline)] bg-[var(--card-muted)] px-4 py-3 text-sm text-[var(--text)] focus:border-[var(--accent-400)] focus:outline-none"
              placeholder="Nombre visible en la publicación"
            />
          </LabeledInput>
          <LabeledInput label="Fecha de publicación">
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="w-full rounded-2xl border border-[var(--hairline)] bg-[var(--card-muted)] px-4 py-3 text-sm text-[var(--text)] focus:border-[var(--accent-400)] focus:outline-none"
            />
          </LabeledInput>
          <LabeledInput
            label="Banner"
            helper="Selecciona un archivo para la imagen principal de la tarjeta hero y la cabecera."
          >
            <div className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      handleBannerFileChange(file);
                    }
                  }}
                  className="w-full rounded-2xl border border-dashed border-[var(--hairline)] bg-[var(--card-muted)] px-4 py-3 text-sm text-[var(--muted)] file:mr-4 file:rounded-full file:border-0 file:bg-[var(--accent-600)] file:px-4 file:py-2 file:text-xs file:font-semibold file:uppercase file:tracking-[0.3em] file:text-white hover:file:bg-[var(--accent-500)] focus:border-[var(--accent-400)] focus:outline-none sm:max-w-sm"
                />
                {bannerFile && (
                  <span className="text-xs text-[var(--muted)]">Archivo seleccionado: {bannerFile.name}</span>
                )}
              </div>
              {banner && (
                <div className="overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--card-muted)]">
                  <img src={banner} alt="Vista previa del banner" className="h-32 w-full object-cover" />
                </div>
              )}
            </div>
          </LabeledInput>
          <LabeledInput label="Etiquetas">
            <input
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              className="w-full rounded-2xl border border-[var(--hairline)] bg-[var(--card-muted)] px-4 py-3 text-sm text-[var(--text)] focus:border-[var(--accent-400)] focus:outline-none"
              placeholder="comunidad, eventos"
            />
          </LabeledInput>
        </div>

        <div className="rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-6">
          <LabeledInput
            label="Resumen"
            helper="Se mostrará en las tarjetas hero y como introducción rápida de la noticia."
            required
          >
            <textarea
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
              rows={4}
              className="w-full rounded-2xl border border-[var(--hairline)] bg-[var(--card-muted)] px-4 py-3 text-sm text-[var(--text)] focus:border-[var(--accent-400)] focus:outline-none"
              placeholder="Describe en pocas líneas el contenido principal..."
              required
            />
          </LabeledInput>
        </div>

        <ArticleBlocksEditor blocks={blocks} setBlocks={setBlocks} />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!isValid || saving}
            className="rounded-full bg-[var(--accent-600)] px-6 py-3 text-xs font-semibold uppercase tracking-[0.3em] text-white transition hover:bg-[var(--accent-500)] disabled:opacity-60"
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </section>
  );
}

type LabeledInputProps = {
  label: string;
  helper?: string;
  required?: boolean;
  children: ReactNode;
};

type LabeledFieldsetProps = {
  label: string;
  helper?: string;
  required?: boolean;
  children: ReactNode;
};

function LabeledInput({ label, helper, required, children }: LabeledInputProps) {
  return (
    <label className="block space-y-2">
      <span className="text-xs font-semibold uppercase tracking-[0.3em] text-[var(--muted)]">
        {label}
        {required ? " *" : ""}
      </span>
      {children}
      {helper && <span className="block text-xs text-[var(--muted)]">{helper}</span>}
    </label>
  );
}

function LabeledFieldset({ label, helper, required, children }: LabeledFieldsetProps) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-xs font-semibold uppercase tracking-[0.3em] text-[var(--muted)]">
        {label}
        {required ? " *" : ""}
      </legend>
      {children}
      {helper && <span className="block text-xs text-[var(--muted)]">{helper}</span>}
    </fieldset>
  );
}

function generateSlug(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function parseTags(value: string) {
  return Array.from(
    new Set(
      value
        .split(",")
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0),
    ),
  );
}

