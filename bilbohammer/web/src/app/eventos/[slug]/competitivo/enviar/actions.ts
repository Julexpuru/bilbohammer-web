"use server";

import {

  CompetitiveMatchOutcome,
  CompetitiveMatchReportChannel,
  EventRegistrationStatus,
} from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { choices, submitDestinations } from "@/lib/league-submission";
import { resolveSessionUserId } from "@/lib/event-registrations";
import { buildEventSlug } from "@/lib/events/slug";
import { FACTIONS } from "@/lib/games";
import { canonicalFactionLabel } from "@/lib/faction-names";
import { prisma } from "@/lib/prisma";
import { userCanEditEvent } from "@/lib/roles";
import { shouldApproveOrganizerReport } from "@/lib/events/report-approval";

function readString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function readInteger(formData: FormData, key: string) {
  const raw = readString(formData, key);
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

export async function previewDestinations(eventId:string, ids:string[], day:string) {
  const session=await auth();
  const actor=resolveSessionUserId(session);
  if (!actor || ids.length!==2 || ids[0]===ids[1]) return [];
  const registrations=await prisma.eventRegistration.findMany({where:{eventId,id:{in:ids},status:{not:"CANCELLED"}}});
  if (registrations.length!==2) return [];
  return choices(prisma,eventId,registrations.map(r=>({userId:r.userId,displayName:r.playerName,score:0,outcome:"DRAW",factionLabel:""})),day,actor,await userCanEditEvent(session,eventId));
}

function parseOutcome(value: string) {
  if (value === CompetitiveMatchOutcome.DRAW) return CompetitiveMatchOutcome.DRAW;
  if (value === CompetitiveMatchOutcome.LOSS) return CompetitiveMatchOutcome.LOSS;
  return CompetitiveMatchOutcome.WIN;
}

function opposingOutcome(outcome: CompetitiveMatchOutcome) {
  if (outcome === CompetitiveMatchOutcome.WIN) return CompetitiveMatchOutcome.LOSS;
  if (outcome === CompetitiveMatchOutcome.LOSS) return CompetitiveMatchOutcome.WIN;
  return CompetitiveMatchOutcome.DRAW;
}

function parsePlayedAt(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 12, 0, 0));
  return Number.isNaN(date.getTime()) ? null : date;
}

function buildRedirectPath(event: { id: string; title: string }) {
  return `/eventos/${buildEventSlug(event.id, event.title)}/competitivo/enviar`;
}

function factionOptionsForGame(slug: string | null | undefined) {
  if (slug === "w40k" || slug === "aos" || slug === "tow") {
    return FACTIONS[slug].map((faction) => faction.name);
  }
  return [];
}

function assertKnownFaction(value: string, options: string[], field: string) {
  if (options.length > 0 && !options.includes(value)) {
    throw new Error(`Selecciona una facción válida para ${field}.`);
  }
}

export async function submitCompetitiveReportAction(formData: FormData) {
  const eventId = readString(formData, "eventId");
  let path = "/eventos";
  const params = new URLSearchParams();

  try {
    const session = await auth();
    const userId = resolveSessionUserId(session);
    if (userId == null) {
      throw new Error("Necesitas iniciar sesión para enviar un resultado.");
    }

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        gameId: true,
        game: { select: { slug: true } },
        registrations: {
          where: {
            status: { in: [EventRegistrationStatus.INSCRITO, EventRegistrationStatus.PAGADO] },
          },
          select: {
            id: true,
            userId: true,
            playerName: true,
            factionLabel: true,
            status: true,
          },
        },
      },
    });

    if (!event) {
      throw new Error("Evento no encontrado.");
    }
    path = buildRedirectPath(event);

    const canManage = await userCanEditEvent(session, event.id);
    const ownRegistration = event.registrations.find((registration) => registration.userId === userId);
    const playerRegistrationId = readString(formData, "playerRegistrationId");
    const playerRegistration = canManage
      ? event.registrations.find((registration) => registration.id === playerRegistrationId)
      : ownRegistration;
    if (!playerRegistration) {
      if (canManage) {
        throw new Error("Selecciona un jugador inscrito en el evento.");
      }
      throw new Error("Debes estar inscrito en este evento para enviar resultados.");
    }

    const opponentRegistrationId = readString(formData, "opponentRegistrationId");
    const opponentRegistration = event.registrations.find(
      (registration) => registration.id === opponentRegistrationId,
    );
    if (!opponentRegistration || opponentRegistration.id === playerRegistration.id) {
      throw new Error("Selecciona un rival válido inscrito en el evento.");
    }

    const playedAt = parsePlayedAt(readString(formData, "playedAt"));
    if (!playedAt) {
      throw new Error("Indica una fecha de partida válida.");
    }

    const ownScore = readInteger(formData, "ownScore");
    const opponentScore = readInteger(formData, "opponentScore");
    if (ownScore == null || opponentScore == null) {
      throw new Error("Los puntos deben ser enteros no negativos.");
    }

    const ownFaction = canonicalFactionLabel(readString(formData, "ownFaction"));
    const opponentFaction = canonicalFactionLabel(readString(formData, "opponentFaction"));
    if (!ownFaction || !opponentFaction) {
      throw new Error("Las facciones de ambos jugadores son obligatorias.");
    }
    const factionOptions = factionOptionsForGame(event.game?.slug);
    assertKnownFaction(ownFaction, factionOptions, "el jugador");
    assertKnownFaction(opponentFaction, factionOptions, "el rival");

    const roundNumber = readInteger(formData, "roundNumber");

    const outcome = parseOutcome(readString(formData, "outcome"));
    const players = [
      {
        userId: playerRegistration.userId,
        displayName: playerRegistration.playerName,
        factionLabel: ownFaction,
        outcome,
        score: ownScore,
        fullyPainted: formData.has("firstPainted"),
      },
      {
        userId: opponentRegistration.userId,
        displayName: opponentRegistration.playerName,
        factionLabel: opponentFaction,
        outcome: opposingOutcome(outcome),
        score: opponentScore,
        fullyPainted: formData.has("secondPainted"),
      },
    ];

    const ids=[eventId,...formData.getAll("destination").map(String)];
    if(!readString(formData,"submission")) throw new Error("Recarga el formulario.");
    if(ids.length>1&&players.some(p=>!p.userId)) throw new Error("Se requieren usuarios vinculados para compartir.");
    if (ids.length>1 && !players.some(p=>p.userId===userId) && !canManage) throw new Error("Sin permiso.");
    const targets=await Promise.all(ids.map(async id=>{
      const manages=id===eventId?canManage:await userCanEditEvent(session,id);
      if (!manages && !players.some(p=>p.userId===userId)) throw new Error("No puedes registrar partidas de terceros en esa liga.");
      const scores=["first-","second-"].map(k=>readInteger(formData,k+id)).filter((v): v is number=>v!==null);
      return {id,scores,type:readString(formData,"type-"+id),winner:readString(formData,"winner-"+id),
        round:id===eventId?roundNumber:readInteger(formData,"round-"+id),
        approve:shouldApproveOrganizerReport(manages,userId,players.map(p=>p.userId))};
    }));
    const autoApprove=targets.every(t=>t.approve);
    const reports=await submitDestinations({
      eventId: event.id,
      gameId: event.gameId,
      submissionId: userId+"-"+readString(formData,"submission").slice(0,64),
      playedAt,
      roundNumber,
      channel: CompetitiveMatchReportChannel.WEB,
      submittedById: userId,
      notes: readString(formData, "notes").slice(0, 1000),
      directWtc: formData.get("scoreFormat") === "wtc",
      players,
    }, targets, canManage);

    revalidatePath(`/eventos/${buildEventSlug(event.id, event.title)}/reportes`);
    revalidatePath(`/eventos/${buildEventSlug(event.id, event.title)}/competitivo`);
    params.set("receipt",reports[0].submissionId!);
    params.set("feedback", autoApprove ? "approved" : "submitted");
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo enviar el resultado.";
    params.set("error", message);
  }

  redirect(`${path}?${params.toString()}`);
}
