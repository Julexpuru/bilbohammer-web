import "server-only";
import { type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { aftermathSchema, recordedGlory, type PostEntry } from "@/lib/events/ptg-aftermath";
import { confirmedPosts, progressUnit, timeline } from "@/lib/events/ptg-progress";
import { ptgRosterSchema } from "@/lib/events/ptg-roster";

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
    select: { data: true, battle: { select: { id: true, playedAt: true, createdAt: true, battlePlan: true } } },
    orderBy: [{ battle: { playedAt: "asc" } }, { battle: { createdAt: "asc" } }, { battleId: "asc" }],
  });
  const posts: PostEntry[] = rows.map(({ data, battle }) => ({
    battleId: battle.id, plan: battle.battlePlan, date: battle.playedAt.toISOString().slice(0, 10), createdAt: battle.createdAt.toISOString(),
    totals: recordedGlory(data, true), data: aftermathSchema.parse(data),
  }));
  return { entries: entries.map(e => ({ ...e, createdAt: e.createdAt.toISOString() })), posts };
}

export async function applySequence(tx: Prisma.TransactionClient, eventId: string, registrationId: string, post: PostEntry) {
  const { entries, posts } = await rosterHistory(eventId, registrationId, tx);
  const previous = confirmedPosts(posts);
  const next = confirmedPosts([...posts.filter(p => p.battleId !== post.battleId), post]);
  const invalid = timeline(entries, next).find(row => row.balance < 0);
  if (invalid) return "Saldo de gloria negativo el " + invalid.key.slice(0, 10) + ". Revisa las partidas y los gastos por fecha.";
  if (!post.data.units.length && !previous.some(p => p.battleId === post.battleId && p.data.units.length)) return;
  const roster = await tx.ptgRoster.findFirst({ where: { eventId, registrationId } });
  if (!roster) return;
  const army = ptgRosterSchema.parse(roster.data);
  army.units = army.units.map(u => progressUnit(u, previous, next));
  if (!ptgRosterSchema.safeParse(army).success) return "Revisa los valores de renombre y heridas del roster.";
  await tx.ptgRoster.update({
    where: { id: roster.id, revision: roster.revision }, data: { data: army, revision: { increment: 1 } },
  });
}
