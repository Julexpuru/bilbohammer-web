import { z } from "zod";
import { GENERAL_EVENT_FORMAT } from "./formats";

export const sections = [
  { id: "bb-liga", label: "Resumen de liga" },
  { id: "bb-equipos", label: "Equipos" },
  { id: "bb-jornadas", label: "Jornadas y actas" },
  { id: "bb-tabla", label: "Tabla de liga" },
  { id: "bb-estadisticas", label: "Estadísticas" },
  { id: "bb-reglas", label: "Reglas rápidas" },
  { id: "bb-inscripciones", label: "Entrenadores" },
  { id: "bb-comisario", label: "Comisario" },
] as const;
export type Section = (typeof sections)[number]["id"];
export function isLeague(e: {
  game: { slug: string } | null;
  type: string;
  format: string;
}) {
  return (
    e.game?.slug === "bb" &&
    e.type === "LEAGUE" &&
    e.format === GENERAL_EVENT_FORMAT
  );
}
export function leagueTabsFor(manager: boolean, participant: boolean) {
  return sections.filter(
    ({ id }) =>
      manager ||
      id === "bb-reglas" ||
      (participant && id !== "bb-inscripciones" && id !== "bb-comisario"),
  );
}
const index = z.number().int().min(0).max(100000);
const name = z.string().trim().min(1).max(80);
const roster = {
  name,
  race: name,
  counts: z.array(index.max(16)).min(1).max(24),
  rr: index.max(8),
  apo: index.max(1),
  assistants: index.max(6),
  cheers: index.max(6),
  fans: index.min(1).max(3),
};
export const actions = [
  "TD",
  "Pase",
  "Baja",
  "Falta",
  "KO",
  "Lesión",
  "Contusión",
  "Lesión persistente",
  "Muerte",
  "Expulsión",
  "Intercepción",
  "MVP",
  "Bloqueo",
  "Recepción",
  "Recogida",
  "Esquiva",
  "Pase fallido",
  "Regeneración",
  "Recuperación",
  "Otra acción",
] as const;
const action = z.discriminatedUnion("op", [
  z.object({ op: z.literal("reloj"), g: index, reset: z.boolean() }).strict(),
  z.object({ op: z.literal("reabrir"), g: index, reason: name }).strict(),
  z
    .object({
      op: z.literal("tirada"),
      t: index,
      p: index,
      cat: z.enum(["G", "A", "M", "P", "S", "D", "attr"]),
    })
    .strict(),
  z
    .object({
      op: z.literal("ajuste"),
      t: index,
      cash: index.max(9999),
      reason: name,
    })
    .strict(),
  z
    .object({
      op: z.literal("configurar"),
      budget: index.min(1).max(9999),
      rules: z.string().max(600),
    })
    .strict(),
  z.object({ op: z.literal("alta"), ...roster }).strict(),
  z.object({ op: z.literal("plantilla"), ...roster, t: index }).strict(),
  z.object({ op: z.literal("calendario") }).strict(),
  z.object({ op: z.literal("iniciar") }).strict(),
  z
    .object({
      op: z.literal("evento"),
      g: index,
      t: index,
      p: index,
      k: z.enum(actions),
      note: z.string().max(250),
    })
    .strict(),
  z.object({ op: z.literal("quitar"), g: index, index }).strict(),
  z
    .object({
      op: z.literal("firma"),
      g: index,
      t: index,
      manualFans: z
        .tuple([index.min(1).max(6), index.min(1).max(6)])
        .optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal("acta"),
      g: index,
      turn: index.min(1).max(8),
      half: index.min(1).max(3),
      notes: z.string().max(600),
      home: index.max(9999),
      away: index.max(9999),
    })
    .strict(),
  z
    .object({
      op: z.literal("mesa"),
      g: index,
      kind: z.enum([
        "pre",
        "mvp",
        "patadaMesa",
        "income",
        "hurt",
        "med",
        "argue",
        "note",
      ]),
      mode: z.enum(["manual", "auto", "mix"]),
      inputs: z.record(
        z.string().regex(/^[a-zA-Z0-9]{1,14}$/),
        z.string().max(40),
      ),
      t: index.optional(),
      p: index.optional(),
      pool: z.array(index).length(6).optional(),
      stall: z.tuple([z.boolean(), z.boolean()]).optional(),
      receiver: index.max(1).optional(),
      kick: index.min(2).max(12).optional(),
      climate: index.min(2).max(12).optional(),
      note: z.string().max(250).optional(),
      cause: z.enum(["Otro", "Falta", "Bloqueo"]).optional(),
      step: index.max(2).optional(),
      source: index.optional(),
      armMod: z.number().int().min(-12).max(12).optional(),
      hitMod: z.number().int().min(-12).max(12).optional(),
      mod: z.number().int().min(-6).max(6).optional(),
      method: z.enum(["ko", "regen", "best", "second"]).optional(),
    })
    .strict(),
  z.object({ op: z.literal("nombre"), t: index, p: index, name }).strict(),
  z.object({ op: z.literal("fichaje"), t: index, pos: index, name }).strict(),
  z.object({ op: z.literal("despido"), t: index, p: index }).strict(),
  z
    .object({
      op: z.literal("personal"),
      t: index,
      item: z.enum(["rr", "apo", "assistants", "cheers"]),
      remove: z.boolean(),
    })
    .strict(),
  z
    .object({
      op: z.literal("mejora"),
      t: index,
      p: index,
      skill: name,
      cost: index,
      extra: index,
    })
    .strict(),
]);
export const command = z.object({ revision: index, action }).strict();
export type Command = z.infer<typeof command>;
export type Action = Command["action"];
export type Player = {
  name: string;
  role: string;
  price: number;
  skills: string[];
  out?: string;
  rest?: boolean;
  pending?: { roll: number | string[]; cost: number };
};
export type Team = {
  name: string;
  race: string;
  coach: string;
  cash: number;
  players: Player[];
  rr: number;
  apo: number;
  fans: number;
  assistants: number;
  cheers: number;
};
export type Match = {
  clock: number;
  started: number;
  r: number;
  pair: number[];
  signed: number[];
  money: number[];
  notes: string;
  turn: number;
  half: number;
  events: {
    t: number | null;
    p: number | null;
    k: string;
    turn: number;
    half: number;
    detail?: string;
    note?: string;
    batch?: number;
    by?: number;
    rolls?: { title: string; values: number[]; manual: boolean }[];
  }[];
};
export type League = {
  name: string;
  started: boolean;
  c: { budget: number; rules: string };
  games: Match[];
  teams: Team[];
};
export type View = League & {
  revision: number;
  manager: boolean;
  mine: number | null;
  canJoin: boolean;
  locked: boolean;
  participants: { name: string; team: number | null; linked: boolean }[];
  ranking: {
    i: number;
    name: string;
    pj: number;
    w: number;
    d: number;
    l: number;
    f: number;
    a: number;
    b: number;
    pts: number;
  }[];
  stats: {
    i: number;
    j: number;
    pe: number;
    TD: number;
    Pase: number;
    Baja: number;
    MVP: number;
  }[];
  ready: boolean[];
};
