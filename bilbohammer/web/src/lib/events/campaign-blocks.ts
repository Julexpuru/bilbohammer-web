import { z } from "zod";
import type { ArticleBlock } from "@/app/novedades/data";
import { simpleRichText } from "../simple-rich-text";

const imageUrl = z.string().trim().max(2048).refine(src => {
  if (/^\/uploads\/[^\\\s]+$/.test(src)) return true;
  try { return /^https?:\/\//i.test(src) && Boolean(new URL(src).hostname); }
  catch { return false; }
}, "Indica una URL válida o selecciona una imagen.");
const text = z.string().max(200000, "El texto de un bloque es demasiado largo.");
export const campaignBlocks = z.array(z.discriminatedUnion("type", [
  z.object({ type: z.literal("paragraph"), text: text.transform(value => simpleRichText(value, true)).pipe(text) }),
  z.object({ type: z.literal("heading"), level: z.union([z.literal(2), z.literal(3)]), text }),
  z.object({ type: z.literal("quote"), text, attribution: z.string().max(1000).optional() }),
  z.object({
    type: z.literal("image"), src: imageUrl, alt: z.string().max(1000),
    caption: z.string().max(3000).optional(), layout: z.enum(["full", "float-left", "float-right"]).optional(),
  }),
])).max(200, "El trasfondo admite hasta 200 bloques.");

export function readCampaignBlocks(blocks: unknown, legacy?: string | null): ArticleBlock[] {
  if (blocks != null) return campaignBlocks.parse(blocks);
  return legacy ? [{ type: "paragraph", text: simpleRichText(legacy, false) }] : [];
}
