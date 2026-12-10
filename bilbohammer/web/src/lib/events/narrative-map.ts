import { z } from "zod";

const coordinate = z.number().finite().min(0).max(100);
const point = z.object({ x: coordinate, y: coordinate });
const id = z.string().min(1).max(100);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const element = z.object({
  id, kind: z.enum(["region", "node"]), name: z.string().trim().min(1).max(120),
  description: z.string().max(3000), color, opacity: z.number().min(0).max(1),
  points: z.array(point).min(1).max(200),
}).superRefine((item, ctx) => {
  if ((item.kind === "region" && item.points.length < 3) || (item.kind === "node" && item.points.length !== 1)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Geometría no válida." });
});
const connection = z.object({ id, from: id, to: id, name: z.string().max(120), description: z.string().max(3000), icon: z.enum(["route", "sea", "portal", "mountain", "none"]), directed: z.boolean() });
export const mapSchema = z.object({
  version: z.literal(1),
  appearance: z.object({ opacity: z.number().min(0.1).max(1), brightness: z.number().min(0.2).max(2), contrast: z.number().min(0.2).max(2) }),
  elements: z.array(element).max(200), connections: z.array(connection).max(400),
}).superRefine((map, ctx) => {
  const ids = new Set(map.elements.map((item) => item.id));
  if (ids.size !== map.elements.length || new Set(map.connections.map((item) => item.id)).size !== map.connections.length) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Identificadores duplicados." });
  if (map.connections.some((edge) => edge.from === edge.to || !ids.has(edge.from) || !ids.has(edge.to))) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Conexión no válida." });
});
export type MapData = z.infer<typeof mapSchema>;
export type MapElement = MapData["elements"][number];
export type MapConnection = MapData["connections"][number];
export const emptyMap = (): MapData => ({ version: 1, appearance: { opacity: 1, brightness: 1, contrast: 1 }, elements: [], connections: [] });
export function readMap(value: unknown): MapData {
  if (value == null) return emptyMap();
  return mapSchema.parse(value);
}
