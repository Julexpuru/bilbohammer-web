import "server-only";
import { createHash } from "node:crypto";
import type { PtgBattle } from "@prisma/client";

export function reportVersion(battle: PtgBattle & { postBattle: { updatedAt: Date; registrationId: string }[] }) {
  const versions = battle.postBattle.map(p => p.registrationId + "/" + p.updatedAt.toISOString()).sort();
  return createHash("sha256").update(JSON.stringify([
    battle.id, battle.status, battle.playerRegistrationId, battle.rivalRegistrationId,
    battle.battlePlan, battle.playedAt, battle.outcome, battle.data, versions,
  ])).digest("hex");
}

export function parseReport(form: FormData) {
  const str = (f: FormData, key: string) => String(f.get(key) ?? "").trim();
  const playerId = str(form, "playerId"), rivalId = str(form, "rivalId"), battlePlan = str(form, "battlePlan");
  const outcome = str(form, "outcome"), day = str(form, "playedAt"), notes = str(form, "notes");
  const pointInputs = [str(form, "playerPoints"), str(form, "rivalPoints")];
  if (!playerId || !rivalId || playerId === rivalId) throw new Error("Selecciona dos jugadores diferentes.");
  if (!battlePlan || battlePlan.length > 200) throw new Error("Indica un plan de batalla de hasta 200 caracteres.");
  if (notes.length > 30000) throw new Error("La descripción supera los 30 000 caracteres.");
  if (!["MAJOR_WIN", "MINOR_WIN", "DRAW", "MINOR_LOSS", "MAJOR_LOSS"].includes(outcome)) throw new Error("Elige el resultado del primer jugador.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Selecciona la fecha de la partida.");
  const playedAt = new Date(`${day}T12:00:00.000Z`);
  if (Number.isNaN(playedAt.getTime()) || playedAt.toISOString().slice(0, 10) !== day) throw new Error("Fecha no válida.");
  const points = pointInputs.map((p) => p === "" ? null : Number(p));
  points.forEach((p, index) => {
    if (p != null && (!Number.isInteger(p) || p < 0 || p > 100000))
      throw new Error(`Los puntos del jugador ${index + 1} deben ser un número entero entre 0 y 100 000.`);
  });
  return { playerId, rivalId, battlePlan, playedAt, outcome, notes, points };
}
