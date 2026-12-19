import "server-only";
import { type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { aftermathSchema, recordedGlory, type PostEntry } from "@/lib/events/ptg-aftermath";

export async function rosterHistory(eventId: string, registrationId: string, db: Prisma.TransactionClient = prisma) {
  const entries = await db.ptgGloryEntry.findMany({
    where: { roster: { eventId, registrationId } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { amount: true, concept: true, notes: true, createdAt: true },
  });
  const rows = await db.ptgPostBattle.findMany({
    where: { registrationId, battle: { eventId, status: "APPROVED", OR: [
      { playerRegistrationId: registrationId }, { rivalRegistrationId: registrationId },
    ] } },
    select: { data: true, battle: { select: { id: true, playedAt: true, battlePlan: true } } },
    orderBy: [{ battle: { playedAt: "desc" } }, { updatedAt: "desc" }],
  });
  const posts: PostEntry[] = rows.map(({ data, battle }) => ({
    battleId: battle.id, plan: battle.battlePlan, date: battle.playedAt.toISOString().slice(0, 10),
    totals: recordedGlory(data, true), data: aftermathSchema.parse(data),
  }));
  return { entries: entries.map(e => ({ ...e, createdAt: e.createdAt.toISOString() })), posts };
}
