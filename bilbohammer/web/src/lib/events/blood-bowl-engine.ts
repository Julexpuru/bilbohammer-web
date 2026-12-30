import type { League, Match, Player, Team, View } from "./blood-bowl";

export type Member = { id: string; alias: string; team: number | null };
export type Stored = League & { members: Member[]; log: unknown[] };
type State = { rev: number; leagues: Stored[]; audit: unknown[] };
export type Position = [string, number, number];
export type Category = "G" | "A" | "M" | "P" | "S" | "D";
export type Offer = {
  skill: string;
  cost: number;
  extra: number;
  cat?: Category;
  secondary?: boolean;
};

// The pilot and Next.js use the same deterministic rules and roster catalogue.
export const engine: {
  league: (name: string, config?: Partial<League["c"]>) => Stored;
  update: (
    state: State,
    cmd: { id: number; rev: number; a: object },
    actor: number,
    member: string | null,
  ) => State;
  standings: (league: Stored) => View["ranking"];
  stats: (league: Stored) => View["stats"];
  ready: (league: Stored, match: Match) => boolean;
  races: Record<string, [number, ...Position[]]>;
  noApo: string[];
  profile: (race: string, role: string) => { attr: string[]; base: string[] };
  effective: (team: Team, player: Player) => string[];
  choices: (team: Team, player: Player) => Offer[];
  rollCost: (player: Player, cat: Category | "attr") => number;
  kickNames: string[];
} = require("../../../public/tourgame/engine.js");
export const {
  glossary,
}: {
  glossary: Record<string, [string, string]>;
} = require("../../../public/tourgame/profiles.js");
