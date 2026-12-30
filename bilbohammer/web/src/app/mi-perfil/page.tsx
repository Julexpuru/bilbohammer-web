// Server Component
import { prisma } from "@/lib/prisma";
import { states } from "@/lib/club-keys";
import dynamic from "next/dynamic";
import { GamesSection } from "@/components/profile/GamesSection";
import { EventsTabs } from "@/components/profile/EventsTabs";
import { toUiId } from "@/lib/games_helpers";
import { enumFactionToUi, FACTIONS, gameIconPath } from "@/lib/games";
import { assetUrl } from "@/lib/assets";
import { Avatar } from "@/components/profile/Avatar";
import { auth } from "@/lib/auth";
import { getUserDisplayName } from "@/lib/user-display";

const ClientEditWrapper = dynamic(() => import("./ClientEditWrapper"), { ssr: false });

const normalizeRoles = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.map((role) => String(role));
  if (value == null) return [];
  return [String(value)];
};

export default async function Page() {
  const session = await auth();
  if (!session?.user?.email || !Number.isSafeInteger(Number(session.user.id))) {
    return (
      <div className="container mx-auto max-w-5xl px-4 py-6">
        <h1 className="text-2xl font-bold">Mi Perfil</h1>
        <p className="mt-4">Necesitas iniciar sesión.</p>
      </div>
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: Number(session.user.id) },
    include: {
      clubKeys:{where:{state:{in:["held","due","lost","notified"]}},select:{reference:true,state:true,since:true}},
      accounts: true,
      memberRecord: { select: { memberNumber: true } },
      games: {
        include: { game: true },
        orderBy: { game: { sortOrder: "asc" } },
      },
    },
  });

  if (!user) {
    return (
      <div className="container mx-auto max-w-5xl px-4 py-6">
        <h1 className="text-2xl font-bold">Mi Perfil</h1>
        <p className="mt-4">No se ha encontrado tu usuario.</p>
      </div>
    );
  }

  const memberSinceText = user.membershipSince
    ? user.membershipSince.toLocaleDateString("es-ES", { month: "long", year: "numeric", timeZone: "Europe/Madrid" })
    : "—";
  const nickLabel = user.nick?.trim() || null;
  const displayName = getUserDisplayName(user, user.email) ?? user.email;
  const description = user.descripcion ?? null;
  const oauthAvatarUrl = (user as any).oauthAvatarUrl ?? user.image ?? null;

  const roleBadges = normalizeRoles((user as any).roles ?? (session.user as any)?.roles ?? (session.user as any)?.rol);

  const userGames = Array.isArray((user as any).games) ? (user as any).games : [];
  const uiGames: string[] = userGames
    .map((entry: any) => entry.game?.slug ?? entry.gameId ?? null)
    .filter((slug: unknown): slug is string => typeof slug === "string" && slug.length > 0);

  const factions: Record<string, string[]> = {
    w40k: Array.isArray(user.faccionesW40K) ? (user.faccionesW40K as any[]).map((x) => toUiId(String(x))) : [],
    aos: Array.isArray(user.faccionesAoS) ? user.faccionesAoS.map(x => enumFactionToUi("aos", x)) : [],
    tow: Array.isArray(user.faccionesTOW) ? (user.faccionesTOW as any[]).map((x) => toUiId(String(x))) : [],
  };

  const gamesForView = userGames
    .map((entry: any) => {
      const slug: string | null = entry.game?.slug ?? entry.gameId ?? null;
      if (!slug) return null;
      const name: string = entry.game?.name ?? slug;
      const iconUrl: string | null = assetUrl(entry.game?.iconImagePath ?? "") || gameIconPath(slug);
      const factionsForGame =
        slug === "w40k"
          ? factions.w40k.map((fid) => ({ id: fid, name: fid.replace(/_/g, " ").toUpperCase() }))
          : slug === "aos"
          ? factions.aos.map(id => ({ id, name: FACTIONS.aos.find(f => f.id === id)?.name ?? id }))
          : slug === "tow"
          ? factions.tow.map((fid) => ({ id: fid, name: fid.replace(/_/g, " ").toUpperCase() }))
          : [];
      return {
        id: slug,
        name,
        iconUrl,
        factions: factionsForGame,
      };
    })
    .filter((game: any): game is { id: string; name: string; iconUrl: string | null; factions: any[] } => Boolean(game));

  const [organizedEventsRaw, participantEventsRaw] = await Promise.all([
    prisma.event.findMany({
      where: {
        organizers: { some: { userId: user.id } },
      },
      select: { id: true, title: true, startsAt: true },
      orderBy: { startsAt: "desc" },
    }),
    prisma.event.findMany({
      where: {
        OR: [
          { rankings: { some: { playerId: user.id } } },
          { highlights: { some: { playerId: user.id } } },
        ],
      },
      select: { id: true, title: true, startsAt: true },
      orderBy: { startsAt: "desc" },
    }),
  ]);

  const eventsOrganized = organizedEventsRaw.map((event) => ({
    id: event.id,
    title: event.title,
    date: event.startsAt.toISOString(),
  }));

  const eventsParticipated = participantEventsRaw.map((event) => ({
    id: event.id,
    title: event.title,
    date: event.startsAt.toISOString(),
  }));

  return (
    <div className="container mx-auto max-w-5xl px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Mi Perfil</h1>
        <ClientEditWrapper
          profile={{
            email: user.email,
            name: user.nombre ?? user.name ?? null,
            nick: user.nick ?? null,
            description,
            avatarUrl: user.avatarUrl ?? null,
            games: uiGames,
            factions,
          }}
        />
      </div>

      <section className="grid grid-cols-[auto_1fr] gap-6 items-start">
        <Avatar
          avatarUrl={user.avatarUrl ?? null}
          oauthAvatarUrl={oauthAvatarUrl}
          displayName={displayName}
          size={112}
        />
        <div className="space-y-1">
          <div className="text-sm opacity-70">{user.email}</div>
          <div className="text-xl font-semibold">{displayName}</div>
          {nickLabel && nickLabel !== displayName && (
            <div className="text-sm italic opacity-80">&ldquo;{nickLabel}&rdquo;</div>
          )}
          <div className="flex flex-wrap gap-2">
            {roleBadges.length ? (
              roleBadges.map((role) => (
                <span
                  key={role}
                  className="text-xs px-2 py-0.5 rounded-full bg-slate-800 border border-white/10"
                >
                  {role}
                </span>
              ))
            ) : (
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 border border-white/10">SIN ROL</span>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-white/10 p-4 bg-slate-900/40">
        <h2 className="text-lg font-semibold mb-2">Descripción</h2>
        {user.memberRecord?.memberNumber && <p className="text-sm opacity-80">
          <strong>Socio n.º {String(user.memberRecord.memberNumber).padStart(3,"0")}</strong>
          {memberSinceText !== "—" && " · Socio desde " + memberSinceText}
        </p>}
        <div className="mt-2 text-sm whitespace-pre-wrap opacity-90">{description || "Sin descripción."}</div>
      </section>

      {user.isActive && !!user.clubKeys.length && <section className="card space-y-2">
        <h2 className="text-lg font-semibold">Mis llaves</h2>
        {user.clubKeys.map(k => <p key={k.reference}>{k.reference} · {states[k.state]}
          {k.since && " · Desde el "+k.since.toISOString().slice(0,10).split("-").reverse().join("/")}</p>)}
        <p className="text-sm">Para devolver una llave o comunicar una pérdida, contacta con Presidencia.</p>
      </section>}
      <GamesSection games={gamesForView as any} />

      <EventsTabs organized={eventsOrganized} participated={eventsParticipated} />
    </div>
  );
}

