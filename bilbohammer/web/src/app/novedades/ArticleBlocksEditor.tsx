"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { ChevronIcon } from "@/components/ui/ChevronIcon";
import { RichTextEditor } from "@/components/ui/RichTextEditor";
import type { ArticleBlock } from "./data";

export type EditableBlock = (ArticleBlock & { id: string; file?: File | null; previewUrl?: string | null });
type ArticleImageBlock = Extract<ArticleBlock, { type: "image" }>;

export function useArticleBlocks(body: ArticleBlock[] = []) {
  const [blocks, setBlocks] = useState<EditableBlock[]>(() =>
    body.map((block) => ({
      ...block,
      id: generateId(),
      file: null,
      previewUrl: null,
    })),
  );
  const latest = useRef(blocks);
  useEffect(() => { latest.current = blocks; }, [blocks]);
  useEffect(() => () => {
    for (const block of latest.current) {
      if (block.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(block.previewUrl);
    }
  }, []);
  return [blocks, setBlocks] as const;
}

export function ArticleBlocksEditor({ blocks, setBlocks, title = "Contenido principal" }: {
  blocks: EditableBlock[]; setBlocks: Dispatch<SetStateAction<EditableBlock[]>>; title?: string;
}) {
  const updateBlock = (id: string, changes: Partial<EditableBlock>) => {
    setBlocks((prev) =>
      prev.map<EditableBlock>((block) => {
        if (block.id !== id) return block;
        if (block.type === "image" && "previewUrl" in changes) {
          if (
            block.previewUrl &&
            block.previewUrl.startsWith("blob:") &&
            block.previewUrl !== changes.previewUrl
          ) {
            URL.revokeObjectURL(block.previewUrl);
          }
        }
        return { ...block, ...changes } as EditableBlock;
      }),
    );
  };

  const removeBlock = (id: string) => {
    setBlocks((prev) => {
      const target = prev.find((block) => block.id === id);
      if (target && target.type === "image" && target.previewUrl && target.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((block) => block.id !== id);
    });
  };

  const addBlock = (type: ArticleBlock["type"]) => {
    const base: EditableBlock = {
      id: generateId(),
      type,
      ...(type === "paragraph"
        ? { text: "" }
        : type === "heading"
          ? { level: 2, text: "" }
          : type === "image"
            ? { src: "", alt: "", caption: "", layout: "full", file: null, previewUrl: null }
            : { text: "", attribution: "" }),
    } as EditableBlock;
    setBlocks((prev) => [...prev, base]);
  };
  return (
    <div className="space-y-4 rounded-3xl border border-[var(--hairline)] bg-[var(--card)] p-3 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-[var(--text)]">{title}</h2>
        <div className="flex flex-wrap gap-2">
          <AddBlockButton label="Añadir párrafo" onClick={() => addBlock("paragraph")} />
          <AddBlockButton label="Añadir encabezado" onClick={() => addBlock("heading")} />
          <AddBlockButton label="Añadir imagen" onClick={() => addBlock("image")} />
          <AddBlockButton label="Añadir cita" onClick={() => addBlock("quote")} />
        </div>
      </header>

      {blocks.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-[var(--hairline)] bg-[var(--card-muted)] p-6 text-center text-sm text-[var(--muted)]">
          Todavía no has añadido bloques. Empieza por un párrafo o una imagen.
        </p>
      ) : (
        <div className="space-y-4">
          {blocks.map((block, index) => (
            <BlockEditor
              key={block.id}
              block={block}
              index={index}
              onChange={(changes) => updateBlock(block.id, changes)}
              onRemove={() => removeBlock(block.id)}
            />
          ))}
        </div>
      )}
      <AddSectionMenu onAdd={addBlock} />
    </div>
  );
}

type AddBlockButtonProps = {
  label: string;
  onClick: () => void;
};

function AddBlockButton({ label, onClick }: AddBlockButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border border-[var(--hairline)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-[var(--muted)] transition hover:text-[var(--text)]"
    >
      {label}
    </button>
  );
}

type AddSectionMenuProps = {
  onAdd: (type: ArticleBlock["type"]) => void;
};

function AddSectionMenu({ onAdd }: AddSectionMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [open]);

  const handleSelect = (type: ArticleBlock["type"]) => {
    onAdd(type);
    setOpen(false);
  };

  return (
    <div className="sticky bottom-4 flex justify-end" ref={menuRef}>
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="flex items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--card-muted)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-[var(--text)] shadow-sm transition hover:border-[var(--accent-400)]"
        >
          Añadir sección
          <ChevronIcon open={open} />
        </button>
        {open && (
          <div className="absolute bottom-[calc(100%+0.5rem)] right-0 w-56 overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--card)] shadow-xl">
            <AddSectionOption label="Párrafo" hint="Texto con formato" onClick={() => handleSelect("paragraph")} />
            <AddSectionOption label="Encabezado" hint="Titulares H2 o H3" onClick={() => handleSelect("heading")} />
            <AddSectionOption label="Imagen" hint="Con pie y flotante" onClick={() => handleSelect("image")} />
            <AddSectionOption label="Cita" hint="Frases destacadas" onClick={() => handleSelect("quote")} />
          </div>
        )}
      </div>
    </div>
  );
}

type AddSectionOptionProps = {
  label: string;
  hint: string;
  onClick: () => void;
};

function AddSectionOption({ label, hint, onClick }: AddSectionOptionProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full flex-col items-start gap-1 px-4 py-3 text-left text-sm text-[var(--text)] transition hover:bg-[var(--card-muted)]"
    >
      <span className="font-semibold">{label}</span>
      <span className="text-xs text-[var(--muted)]">{hint}</span>
    </button>
  );
}

type BlockEditorProps = {
  block: EditableBlock;
  index: number;
  onChange: (changes: Partial<EditableBlock>) => void;
  onRemove: () => void;
};

function BlockEditor({ block, index, onChange, onRemove }: BlockEditorProps) {
  const handleImageUrlChange = (value: string) => {
    if (block.type !== "image") {
      onChange({ src: value });
      return;
    }
    const updates: Partial<EditableBlock> = { src: value };
    if (block.previewUrl && block.previewUrl.startsWith("blob:")) {
      updates.previewUrl = null;
      updates.file = null;
    }
    onChange(updates);
  };

  const handleImageFileChange = (file: File) => {
    if (block.type !== "image") return;
    const objectUrl = URL.createObjectURL(file);
    onChange({
      file,
      previewUrl: objectUrl,
      src: objectUrl,
    });
  };

  return (
    <div className="space-y-3 rounded-3xl border border-[var(--hairline)] bg-[var(--card-muted)] p-3 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[var(--muted)]">
          Bloque {index + 1}: {renderBlockLabel(block.type)}
        </p>
        <button
          type="button"
          onClick={onRemove}
          className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-600)] hover:text-[var(--accent-500)]"
        >
          Eliminar
        </button>
      </header>

      {block.type === "paragraph" && (
        <RichTextEditor
          value={block.text}
          onChange={(html) => onChange({ text: html })}
          placeholder="Texto con formato, listas, negritas..."
          className="border-[var(--hairline)] bg-[var(--card)] text-[var(--text)] [overflow-wrap:anywhere]"
        />
      )}

      {block.type === "heading" && (
        <div className="grid min-w-0 gap-3 [&>*]:min-w-0 sm:grid-cols-[120px_1fr]">
          <select
            value={block.level}
            onChange={(event) => onChange({ level: Number(event.target.value) as 2 | 3 })}
            className="rounded-2xl border border-[var(--hairline)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--text)] focus:border-[var(--accent-400)] focus:outline-none"
          >
            <option value={2}>Encabezado H2</option>
            <option value={3}>Encabezado H3</option>
          </select>
          <input
            value={block.text}
            onChange={(event) => onChange({ text: event.target.value })}
            className="rounded-2xl border border-[var(--hairline)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--text)] focus:border-[var(--accent-400)] focus:outline-none"
            placeholder="Título del bloque"
          />
        </div>
      )}

      {block.type === "image" && (
        <div className="grid min-w-0 gap-3 [&>*]:min-w-0 md:grid-cols-2">
          <input
            value={block.file ? "" : block.src}
            onChange={(event) => handleImageUrlChange(event.target.value)}
            className="rounded-2xl border border-[var(--hairline)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--text)] focus:border-[var(--accent-400)] focus:outline-none"
            placeholder={block.file ? "Sustituir archivo por URL" : "URL de la imagen"}
          />
          <input
            value={block.alt}
            onChange={(event) => onChange({ alt: event.target.value })}
            className="rounded-2xl border border-[var(--hairline)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--text)] focus:border-[var(--accent-400)] focus:outline-none"
            placeholder="Texto alternativo"
          />
          <div className="md:col-span-2 space-y-2">
            <input
              type="file"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) {
                  handleImageFileChange(file);
                }
              }}
              className="w-full rounded-2xl border border-dashed border-[var(--hairline)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--muted)] file:mr-4 file:rounded-full file:border-0 file:bg-[var(--accent-600)] file:px-4 file:py-2 file:text-xs file:font-semibold file:uppercase file:tracking-[0.3em] file:text-white hover:file:bg-[var(--accent-500)] focus:border-[var(--accent-400)] focus:outline-none"
            />
            {block.file && (
              <span className="text-xs text-[var(--muted)]">Archivo seleccionado: {block.file.name}</span>
            )}
            {(block.previewUrl || block.src) && (
              <div className="overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--card-muted)]">
                <img
                  src={block.previewUrl ?? block.src}
                  alt={block.alt || "Vista previa de la imagen"}
                  className="h-40 w-full object-cover"
                />
              </div>
            )}
          </div>
          <input
            value={block.caption ?? ""}
            onChange={(event) => onChange({ caption: event.target.value })}
            className="rounded-2xl border border-[var(--hairline)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--text)] focus:border-[var(--accent-400)] focus:outline-none md:col-span-2"
            placeholder="Pie de foto (opcional)"
          />
          <select
            value={block.layout ?? "full"}
            onChange={(event) => onChange({ layout: event.target.value as ArticleImageBlock["layout"] })}
            className="rounded-2xl border border-[var(--hairline)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--text)] focus:border-[var(--accent-400)] focus:outline-none"
          >
            <option value="full">Ancho completo</option>
            <option value="float-left">Flotar a la izquierda</option>
            <option value="float-right">Flotar a la derecha</option>
          </select>
        </div>
      )}

      {block.type === "quote" && (
        <div className="space-y-3">
          <textarea
            value={block.text}
            onChange={(event) => onChange({ text: event.target.value })}
            rows={3}
            className="w-full rounded-2xl border border-[var(--hairline)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--text)] focus:border-[var(--accent-400)] focus:outline-none"
            placeholder="Texto de la cita"
          />
          <input
            value={block.attribution ?? ""}
            onChange={(event) => onChange({ attribution: event.target.value })}
            className="w-full rounded-2xl border border-[var(--hairline)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--text)] focus:border-[var(--accent-400)] focus:outline-none"
            placeholder="Atribución (opcional)"
          />
        </div>
      )}
    </div>
  );
}

export async function serializeBlock(block: EditableBlock, upload = fileToDataUrl): Promise<ArticleBlock> {
  if (block.type === "image") {
    let src = block.src;
    if (block.file) {
      src = await upload(block.file);
    }
    const { id: _id, file: _file, previewUrl: _previewUrl, ...rest } = block;
    return { ...rest, src } as ArticleBlock;
  }
  const { id: _id, file: _file, previewUrl: _previewUrl, ...rest } = block as EditableBlock & Record<string, unknown>;
  return rest as ArticleBlock;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("No se pudo leer el archivo seleccionado."));
      }
    };
    reader.onerror = () => {
      reject(new Error("No se pudo leer el archivo seleccionado."));
    };
    reader.readAsDataURL(file);
  });
}

function renderBlockLabel(type: ArticleBlock["type"]) {
  switch (type) {
    case "paragraph":
      return "Párrafo";
    case "heading":
      return "Encabezado";
    case "image":
      return "Imagen";
    case "quote":
      return "Cita";
    default:
      return "Bloque";
  }
}

export function generateId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
}
