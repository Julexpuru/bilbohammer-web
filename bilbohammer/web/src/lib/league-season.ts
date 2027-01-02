import type { LeagueStandingRow } from "./competitive-matches";

export type Member = { key: string; group: number; since: string };
export type Season = {
  phase: "draft" | "open" | "draw" | "live";
  start: string;
  end: string;
  grace: number;
  playoffStart?: string;
  playoffEnd?: string;
  groups: number;
  places: number;
  minimum: number;
  consolation: number; // -1 todos, 0 desactivada
  moves: Member[];
  excluded: string[];
  cut?: LeagueStandingRow[][];
  draws: string[][];
  pairings?: Record<string, number[]>;
  decisions: Record<string, string>;
  deadlines: Record<string, string>;
};
export type Fixture = {
  id: string;
  a: string;
  b: string;
  winner: string;
  round: number;
  board: number;
  bye: boolean;
};
export type Player = { userId?: number | null; displayName?: string | null };
export function key(p: Player) {
  return p.userId
    ? "user:" + p.userId
    : "name:" + p.displayName?.trim().toLowerCase();
}
export function localDay(date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(
    date,
  );
}
export function groupAt(season: Season, player: string, day = "9999-12-31") {
  return season.moves.reduce(
    (group, move) =>
      move.key === player && move.since <= day ? move.group : group,
    0,
  );
}
export function reportLimit(s: Season) {
  const limit = new Date(s.end + "T12:00:00Z");
  limit.setUTCDate(limit.getUTCDate() + s.grace);
  return localDay(limit);
}

export function canPlayOn(s: Season, id: string, day: string) {
  return (
    day >= (s.playoffStart || s.end) &&
    day <= localDay() &&
    (!s.playoffEnd || day <= s.playoffEnd) &&
    (!s.deadlines[id] || day <= s.deadlines[id])
  );
}

export function playoffTab(s: Season | undefined, requested?: string) {
  return (
    s?.phase === "live" &&
    (requested === "playoffs" ||
      (!requested && (!s.playoffStart || localDay() >= s.playoffStart)))
  );
}

export function playoffSelection(
  s: Season | undefined,
  registeredId: number | null,
  requested?: string,
) {
  if (s?.phase !== "live") return undefined;
  const secondary = s.draws[1];
  if (requested === "consolacion" && secondary) return 1;
  if (!playoffTab(s, requested)) return undefined;
  if (
    !requested &&
    registeredId != null &&
    secondary?.includes(key({ userId: registeredId }))
  )
    return 1;
  return 0;
}

export function qualifyingError(
  s: Season,
  players: string[],
  day: string,
  sending = true,
) {
  if (s.phase !== "open") return "La clasificatoria no está abierta.";
  if (day < s.start || day > s.end || day > localDay())
    return "Fecha fuera de la clasificatoria.";
  if (sending && localDay() > reportLimit(s))
    return "Ha terminado el plazo de envío.";
  const [a, b] = players.map((p) => groupAt(s, p, day));
  if (!a || a !== b)
    return "Los jugadores no pertenecían al mismo grupo en esa fecha.";
  if (sending && players.some((p) => s.excluded.includes(p)))
    return "Hay un jugador fuera de concurso.";
  return "";
}

export function groupTables(s: Season, rows: LeagueStandingRow[]) {
  const groups = Array.from(
    { length: s.groups },
    (): LeagueStandingRow[] => [],
  );
  const assignments = new Map(s.moves.map((move) => [move.key, move.group]));
  for (const row of rows) {
    const group = groups[(assignments.get(row.playerKey) ?? 0) - 1];
    if (group) group.push({ ...row, position: group.length + 1 });
  }
  return groups;
}

export function groupSheets(s: Season | undefined, canManage: boolean) {
  if (!s || s.groups < 2 || (s.phase === "draft" && !canManage)) return [];
  return Array.from({ length: s.groups }, (_, index) => ({
    id: "grupo-" + (index + 1),
    label: "Grupo " + (index + 1),
    number: index + 1,
  }));
}

export function groupSelection(
  s: Season | undefined,
  canManage: boolean,
  registeredId: number | null,
  requested?: string,
) {
  const groups = groupSheets(s, canManage);
  const own =
    s && registeredId != null ? groupAt(s, key({ userId: registeredId })) : 0;
  const active = requested
    ? groups.find((group) => group.id === requested)
    : playoffTab(s)
      ? undefined
      : (groups.find((group) => group.number === own) ?? groups[0]);
  return { groups, own, active };
}

export function standingGroups(
  s: Season,
  rows: LeagueStandingRow[],
  minimum: number,
) {
  if (!s.cut) return groupTables(s, rows);
  return s.cut.map((group) =>
    group.map((row) => ({ ...row, minimumGames: row.played >= minimum })),
  );
}

export function projectDraw(
  s: Season,
  tables: LeagueStandingRow[][],
  active: string[],
) {
  const eligible = tables.map((group) =>
    group.filter(
      (r) =>
        active.includes(r.playerKey) &&
        !s.excluded.includes(r.playerKey) &&
        r.played >= s.minimum,
    ),
  );
  const main: string[] = [],
    rest: string[] = [];
  for (let i = 0; i < Math.max(...eligible.map((g) => g.length)); i++) {
    for (const group of eligible) {
      if (group[i]) (i < s.places ? main : rest).push(group[i].playerKey);
    }
  }
  const secondary = s.consolation < 0 ? rest : rest.slice(0, s.consolation);
  const draws = [
    seeded(main, eligible.every((g) => g.length >= s.places) ? s.groups : 1),
  ];
  if (secondary.length > 1) draws.push(seeded(secondary, 1));
  return draws;
}

export function roundLabel(remaining: number) {
  return (
    [
      "Final",
      "Semifinales",
      "Cuartos de final",
      "Octavos de final",
      "Dieciseisavos",
    ][remaining] ?? "Ronda de " + 2 ** (remaining + 1)
  );
}

export function seeded(players: string[], groups: number) {
  if (players.length < 2) return players;
  let order = [1, 2];
  while (order.length < players.length) {
    const size = order.length * 2;
    order = order.flatMap((n) => [n, size + 1 - n]);
  }
  const slots = order.map((i) => players[i - 1] ?? "");
  // Dos grupos con dos plazas o más grupos pares con dos plazas.
  if (groups > 1 && players.length === 2 * groups && groups % 2 === 0) {
    for (let i = 0; i < groups; i++) {
      const index = slots.indexOf(players[i]);
      const target = slots.indexOf(players[groups + (i ^ 1)]);
      if (index % 2 === 0 && target % 2 === 1)
        [slots[index + 1], slots[target]] = [slots[target], slots[index + 1]];
    }
  }
  // Solo intercambiar rivales que juegan, sin mover los pases directos.
  if (groups > 1) {
    const group = new Map(players.map((p, i) => [p, i % groups]));
    for (let i = 1; i < slots.length; i += 2) {
      const current = group.get(slots[i]);
      if (current === undefined || current !== group.get(slots[i - 1]))
        continue;
      const j = slots.findIndex(
        (p, k) =>
          k % 2 === 1 &&
          !!p &&
          group.get(p) !== current &&
          group.get(slots[k - 1]) !== current,
      );
      if (j >= 0) [slots[i], slots[j]] = [slots[j], slots[i]];
    }
  }
  return slots;
}
export function fixtures(s: Season, results: Record<string, string> = {}) {
  const games: Fixture[] = [];
  s.draws.forEach((draw, board) => {
    let level = draw;
    for (let round = 1; level.length > 1; round++) {
      const next: string[] = [];
      for (let i = 0; i < level.length; i += 2) {
        const a = level[i],
          b = level[i + 1],
          id = [board, round, i / 2].join("-");
        const bye = round === 1 && (!a || !b);
        const winner = bye ? a || b : results[id] || s.decisions[id] || "";
        if (winner && winner !== a && winner !== b)
          throw new Error("Revisa los cruces posteriores.");
        games.push({ id, a, b, round, board, bye, winner });
        next.push(winner);
      }
      const order = s.pairings?.[board + "-" + (round + 1)];
      level = order ? order.map((i) => next[i]) : next;
    }
  });
  return games;
}
export function resultsOf(
  matches: {
    fixtureId?: string | null;
    players: (Player & { outcome: string })[];
  }[],
) {
  const results: Record<string, string> = {};
  for (const match of matches) {
    const winner = match.players.find((p) => p.outcome === "WIN");
    if (match.fixtureId && winner) results[match.fixtureId] = key(winner);
  }
  return results;
}
export function availableFixture(
  s: Season,
  results: Record<string, string>,
  players: string[],
) {
  if (s.phase !== "live") return;
  return fixtures(s, results).find(
    (f) =>
      !f.winner && f.a && f.b && players.includes(f.a) && players.includes(f.b),
  );
}
export function dependsOn(child: string, parent: string, s?: Season) {
  const [b, r, i] = child.split("-").map(Number);
  const [board, round, index] = parent.split("-").map(Number);
  if (board !== b || round >= r) return false;
  let slot = index;
  for (let n = round + 1; n <= r; n++) {
    const order = s?.pairings?.[board + "-" + n];
    slot = Math.floor((order ? order.indexOf(slot) : slot) / 2);
  }
  return slot === i;
}
