import { localDay } from "@/lib/league-season";
import Destinations from "./Destinations";
import { randomUUID } from "crypto";
import AnarkaFields from "@/components/AnarkaFields";
import { CompetitiveReportScoringMode, EventRegistrationStatus } from "@prisma/client";
import Link from "next/link";
import { notFound } from "next/navigation";

import { auth } from "@/auth";
import { getCompetitiveEventSettings } from "@/lib/competitive-matches";
import { resolveSessionUserId } from "@/lib/event-registrations";
import { buildEventSlug, extractEventIdFromSlug } from "@/lib/events/slug";
import { FACTIONS } from "@/lib/games";
import { prisma } from "@/lib/prisma";
import { userCanEditEvent } from "@/lib/roles";

import { submitCompetitiveReportAction } from "./actions";

type Params = {
  slug: string;
};

type SearchParams = {
  error?: string;
  feedback?: string;
  receipt?: string;
};

function FeedbackBanner({ searchParams }: { searchParams?: SearchParams }) {
  if (searchParams?.error) {
    return (
      <div className="rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-100">
        {searchParams.error}
      </div>
    );
  }
  if (searchParams?.feedback === "submitted") {
    return (
      <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
        Resultado enviado. Queda pendiente de revisión por la organización.
      </div>
    );
  }
  if (searchParams?.feedback === "approved") {
    return <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">Partida registrada y aprobada.</div>;
  }
  return null;
}

export const dynamic = "force-dynamic";

function factionOptionsForGame(slug: string | null | undefined) {
  if (slug === "w40k" || slug === "aos" || slug === "tow") {
    return FACTIONS[slug];
  }
  return [];
}

function scoringFormatLabel(mode: CompetitiveReportScoringMode) {
  if (mode === CompetitiveReportScoringMode.SUM_20) {
    return "Formato de puntuación: WTC (diferencial de 20)";
  }
  return "Formato de puntuación: 0 a 100";
}

export default async function SubmitCompetitiveReportPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams?: SearchParams;
}) {
  const session = await auth();
  const userId = resolveSessionUserId(session);
  const eventId = extractEventIdFromSlug(params.slug);
  const [event, competitiveSettings] = await Promise.all([
    prisma.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        title: true,
        game: { select: { slug: true, name: true } },
        registrations: {
          where: {
            status: { in: [EventRegistrationStatus.INSCRITO, EventRegistrationStatus.PAGADO] },
          },
          orderBy: [{ playerName: "asc" }],
          select: {
            id: true,
            userId: true,
            playerName: true,
            factionLabel: true,
          },
        },
      },
    }),
    getCompetitiveEventSettings(eventId),
  ]);

  if (!event) {
    notFound();
  }

  const eventSlug = buildEventSlug(event.id, event.title);
  const competitiveHref = `/eventos/${eventSlug}/competitivo`;
  const canManage = await userCanEditEvent(session, event.id);
  const ownRegistration = userId == null ? null : event.registrations.find((registration) => registration.userId === userId);
  const defaultPlayerRegistration = ownRegistration ?? event.registrations[0] ?? null;
  const opponentRegistrations = ownRegistration
    ? event.registrations.filter((registration) => registration.id !== ownRegistration.id)
    : [];
  const selectableOpponentRegistrations = canManage && defaultPlayerRegistration
    ? event.registrations
    : opponentRegistrations;
  const factionOptions = factionOptionsForGame(event.game?.slug);
  const today = localDay();
  const receipt=userId && searchParams?.receipt ? await prisma.competitiveMatchReport.findMany({
    where:{submissionId:searchParams.receipt,submittedById:userId},
    select:{id:true,kind:true,fixtureId:true,status:true,rejectionReason:true,event:{select:{title:true,id:true}},approvedMatch:{select:{status:true}}}
  }):[];
  const scoreHelp = scoringFormatLabel(competitiveSettings.scoringMode);
  const scoreMax = competitiveSettings.scoringMode === CompetitiveReportScoringMode.SUM_20 ? 20 : 100;

  return (
    <div className="container mx-auto max-w-3xl space-y-6 px-4 py-8">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.3em] text-[var(--muted)]">
          <Link href={competitiveHref} className="transition hover:text-white">
            Competitivo
          </Link>
          <span>/</span>
          <span>Enviar resultado</span>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold text-white">Enviar resultado</h1>
            <p className="text-sm leading-relaxed text-[var(--muted)]">
              {event.title}. {canManage ? "Los resultados de otros jugadores se aprueban al registrarlos; tus propias partidas requieren revisión." : "El resultado quedará pendiente hasta que la organización lo revise."}
            </p>
          </div>
          <Link
            href={competitiveHref}
            className="w-fit rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            Volver a datos
          </Link>
        </div>
      </header>

      {receipt.length?<section className="space-y-2 rounded-xl border border-emerald-500/30 p-4">
        <h2 className="font-semibold">Resultados enviados</h2>
        {receipt.map(r=><p key={r.id}>
          {r.event&&<Link className="text-emerald-300" href={"/eventos/"+buildEventSlug(r.event.id,r.event.title)+"/competitivo"}>{r.event.title}</Link>}
          {" · "}{r.fixtureId?"Playoff":r.kind==="LEAGUE"?"Liga":"Pachanga"} · {r.approvedMatch?.status==="VOIDED"?"Anulado":{PENDING:"Pendiente de revisión",APPROVED:"Aprobado",REJECTED:"Rechazado",CANCELLED:"Cancelado"}[r.status]} {r.rejectionReason}
        </p>)}
      </section>:<FeedbackBanner searchParams={searchParams} />}

      {userId == null && (
        <section className="rounded-3xl border border-white/10 bg-black/20 p-6 text-sm text-[var(--muted)]">
          Necesitas iniciar sesión para enviar resultados.
        </section>
      )}

      {userId != null && !ownRegistration && !canManage && (
        <section className="rounded-3xl border border-white/10 bg-black/20 p-6 text-sm text-[var(--muted)]">
          Solo los jugadores inscritos en este evento pueden enviar resultados.
        </section>
      )}

      {userId != null && (ownRegistration || canManage) && (
        <form action={submitCompetitiveReportAction} className="space-y-5 rounded-3xl border border-white/10 bg-black/20 p-5 shadow-lg">
          <input type="hidden" name="eventId" value={event.id} />

          <div className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="submission" value={randomUUID()} />
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]" htmlFor="playedAt">
                Fecha
              </label>
              <input
                id="playedAt"
                name="playedAt"
                type="date"
                defaultValue={today}
                required
                className="w-full rounded-2xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-white/30"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]" htmlFor="playerRegistrationId">
                Jugador
              </label>
              {canManage ? (
                <select
                  id="playerRegistrationId"
                  name="playerRegistrationId"
                  required
                  defaultValue={defaultPlayerRegistration?.id ?? ""}
                  className="w-full rounded-2xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-white/30"
                >
                  <option value="">Selecciona jugador</option>
                  {event.registrations.map((registration) => (
                    <option key={registration.id} value={registration.id}>
                      {registration.playerName}
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  <input type="hidden" name="playerRegistrationId" value={ownRegistration?.id ?? ""} />
                  <input
                    id="playerRegistrationId"
                    value={ownRegistration?.playerName ?? ""}
                    disabled
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white/70 outline-none"
                  />
                </>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]" htmlFor="opponentRegistrationId">
                Rival
              </label>
              <select
                id="opponentRegistrationId"
                name="opponentRegistrationId"
                required
                className="w-full rounded-2xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-white/30"
              >
                <option value="">Selecciona rival</option>
                {selectableOpponentRegistrations.map((registration) => (
                  <option key={registration.id} value={registration.id}>
                    {registration.playerName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {competitiveSettings.showReportRound && (
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]" htmlFor="roundNumber">
                  Ronda
                </label>
                <input
                  id="roundNumber"
                  name="roundNumber"
                  type="number"
                  min={0}
                  className="w-full rounded-2xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-white/30"
                  placeholder="Opcional"
                />
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]" htmlFor="ownFaction">
                Facción jugador
              </label>
              <select
                id="ownFaction"
                name="ownFaction"
                defaultValue={defaultPlayerRegistration?.factionLabel ?? ""}
                required
                className="w-full rounded-2xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-white/30"
              >
                <option value="">Selecciona facción</option>
                {factionOptions.map((faction) => (
                  <option key={faction.id} value={faction.name}>
                    {faction.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]" htmlFor="opponentFaction">
                Facción rival
              </label>
              <select
                id="opponentFaction"
                name="opponentFaction"
                required
                className="w-full rounded-2xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-white/30"
              >
                <option value="">Selecciona facción</option>
                {factionOptions.map((faction) => (
                  <option key={faction.id} value={faction.name}>
                    {faction.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {competitiveSettings.anarka ? <AnarkaFields /> : (<p className="rounded-2xl border border-sky-300/20 bg-sky-500/10 px-4 py-3 text-sm text-sky-100">
            {scoreHelp}
          </p>)}

          <div className="grid gap-4 sm:grid-cols-3">
            {!competitiveSettings.anarka && (<div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]" htmlFor="outcome">
                Resultado
              </label>
              <select
                id="outcome"
                name="outcome"
                defaultValue="WIN"
                className="w-full rounded-2xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-white/30"
              >
                <option value="WIN">Victoria</option>
                <option value="DRAW">Empate</option>
                <option value="LOSS">Derrota</option>
              </select>
            </div>)}
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]" htmlFor="ownScore">
                Puntos jugador
              </label>
              <input
                id="ownScore"
                name="ownScore"
                type="number"
                min={0}
                max={scoreMax}
                required
                className="w-full rounded-2xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-white/30"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]" htmlFor="opponentScore">
                Puntos rival
              </label>
              <input
                id="opponentScore"
                name="opponentScore"
                type="number"
                min={0}
                max={scoreMax}
                required
                className="w-full rounded-2xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-white/30"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]" htmlFor="notes">
              Notas
            </label>
            <textarea
              id="notes"
              name="notes"
              rows={4}
              maxLength={1000}
              className="w-full rounded-2xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-white/30"
              placeholder="Opcional"
            />
          </div>

          <Destinations eventId={event.id} />

          <button
            type="submit"
            className="rounded-full bg-emerald-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-400"
          >
            Enviar resultado
          </button>
        </form>
      )}
    </div>
  );
}
