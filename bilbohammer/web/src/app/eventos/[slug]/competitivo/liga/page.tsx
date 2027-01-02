import Roster from "./Roster";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { userCanEditEvent } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { extractEventIdFromSlug } from "@/lib/events/slug";
import { isPaladinEvent } from "@/lib/events/formats";
import {
  calculateLeagueStandings,
  includeRegisteredPlayersInLeagueStandings,
} from "@/lib/competitive-matches";
import {
  key,
  fixtures,
  groupAt,
  groupTables,
  localDay,
  resultsOf,
  type Season,
} from "@/lib/league-season";
import { manageLeague } from "./actions";

export const dynamic = "force-dynamic";
const box = "rounded-2xl border border-white/15 bg-white/5 p-5 space-y-4";
const input = "rounded-xl border border-white/20 bg-zinc-900 p-2 text-sm";
const button =
  "rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold hover:bg-emerald-600";

export default async function League({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { error?: string };
}) {
  const id = extractEventIdFromSlug(params.slug),
    base = "/eventos/" + params.slug + "/competitivo";
  const session = await auth(),
    manage = await userCanEditEvent(session, id);
  const e = await prisma.event.findUnique({
    where: { id },
    include: {
      game: true,
      leagueSeason: true,
      registrations: { where: { status: { not: "CANCELLED" } } },
      leagueLinksFrom: manage,
      leagueLinksTo: manage,
    },
  });
  if (!e || e.type !== "LEAGUE" || (!manage && e.status === "DRAFT"))
    notFound();
  const s = e.leagueSeason?.state as Season | undefined;
  const matches = await prisma.competitiveMatch.findMany({
    where: { eventId: id, kind: "LEAGUE", status: "APPROVED" },
    include: { players: true },
  });
  const rows = includeRegisteredPlayersInLeagueStandings(
    calculateLeagueStandings(matches, 0, e.format === "AOS_ANARKA_26_27"),
    e.registrations,
  );
  const name = (p: string) =>
    rows.find((r) => r.playerKey === p)?.displayName ??
    s?.cut?.flat().find((r) => r.playerKey === p)?.displayName ??
    "Pendiente";
  const others =
    manage && e.gameId
      ? await prisma.event.findMany({
          where: {
            id: { not: id },
            type: "LEAGUE",
            gameId: e.gameId,
            status: "PUBLISHED",
            startsAt: { lte: e.endsAt },
            endsAt: { gte: e.startsAt },
          },
          select: { id: true, title: true },
        })
      : [];
  const history = manage
    ? await prisma.leagueRevision.findMany({
        where: { eventId: id },
        orderBy: { version: "desc" },
        take: 40,
        select: { version: true, actorId: true, createdAt: true, reason: true },
      })
    : [];
  const hidden = (
    <>
      <input type="hidden" name="eventId" value={id} />
      <input
        type="hidden"
        name="version"
        value={e.leagueSeason?.version ?? 0}
      />
    </>
  );
  const reason = (
    <input
      required
      className={input}
      name="reason"
      placeholder="Motivo o criterio aplicado"
      maxLength={500}
    />
  );
  const submit = (action: string, label: string) => (
    <button className={button} name="action" value={action}>
      {label}
    </button>
  );
  const simple = (action: string, label: string) => (
    <form action={manageLeague} className="flex flex-wrap gap-3">
      {hidden}
      {action !== "open" && reason}
      {submit(action, label)}
    </form>
  );
  const games = s ? fixtures(s, resultsOf(matches)) : [];
  const boards = ["Título", "Consolación"];
  const tables = s?.cut ?? (s ? groupTables(s, rows) : [rows]);
  const show = s && (manage || s.phase !== "draft");
  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 text-white">
      <Link href={base} className="text-emerald-300">
        ← Volver a resultados
      </Link>
      <h1 className="text-3xl font-semibold">{e.title}</h1>
      {searchParams.error && (
        <p role="alert" className="rounded-xl bg-red-900/50 p-4">
          {searchParams.error}
        </p>
      )}
      {manage && (
        <details className={box} open={!s}>
          <summary className="cursor-pointer font-semibold">
            Convivencia con otras ligas
          </summary>
          <p>
            Ambas organizaciones deben aceptar. Si gestionas las dos, se activan
            al vincularlas.
          </p>
          {!others.length && (
            <p>
              No hay otras ligas publicadas del mismo juego con fechas
              coincidentes.
            </p>
          )}
          {others.map((o) => {
            const sent = e.leagueLinksFrom.some((l) => l.toId === o.id),
              received = e.leagueLinksTo.some((l) => l.fromId === o.id);
            return (
              <form
                key={o.id}
                action={manageLeague}
                className="flex flex-wrap items-center gap-3"
              >
                {hidden}
                <input type="hidden" name="other" value={o.id} />
                <strong>{o.title}</strong>
                {sent
                  ? received
                    ? "Activa"
                    : "Pendiente de aceptación"
                  : received
                    ? "Solicitud recibida"
                    : ""}
                {!sent && submit("link", received ? "Aceptar" : "Vincular")}
                {(sent || received) && submit("unlink", "Desvincular")}
              </form>
            );
          })}
        </details>
      )}
      {manage && !isPaladinEvent(e) && (!s || s.phase === "draft") && (
        <form action={manageLeague} className={box}>
          {hidden}
          <h2 className="text-xl font-semibold">Clasificatoria con playoffs</h2>
          <p>
            El reparto crea un borrador y conserva los resultados anteriores.
            Usa un solo grupo si hay histórico. Volver a repartir sustituye el
            borrador.
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                ["start", "Inicio", s?.start ?? localDay(e.startsAt)],
                ["end", "Último día", s?.end ?? localDay(e.endsAt)],
                ["grace", "Margen de envío en días", s?.grace ?? 7],
                ["groups", "Grupos", s?.groups ?? 1],
                ["places", "Plazas por grupo", s?.places ?? 2],
                ["minimum", "Mínimo de partidas", s?.minimum ?? 1],
                [
                  "consolation",
                  "Consolación (−1 todos, 0 ninguna)",
                  s?.consolation ?? 0,
                ],
              ] as const
            ).map(([k, label, value]) => (
              <label className="grid gap-1" key={k}>
                {label}
                <input
                  required
                  className={input}
                  name={k}
                  type={typeof value === "string" ? "date" : "number"}
                  defaultValue={value}
                />
              </label>
            ))}
          </div>
          {submit("setup", "Generar reparto y simular")}
        </form>
      )}
      {show && (
        <>
          <section className={box}>
            <h2 className="text-xl font-semibold">
              {
                {
                  draft: "Simulación",
                  open:
                    localDay() > s.end
                      ? "Revisión de resultados"
                      : "Clasificatoria",
                  draw: manage
                    ? "Revisión del cuadro"
                    : "Clasificatoria cerrada",
                  live: "Playoffs",
                }[s.phase]
              }
            </h2>
            <p>
              {s.start} – {s.end} · {s.grace} días para reportar · {s.places}{" "}
              plazas por grupo · Mínimo {s.minimum} partidas
            </p>
            <p>
              {e.format === "AOS_ANARKA_26_27"
                ? "Suma WTC y registro de pintura"
                : "Victoria 3 · Empate 1 · Derrota 0"}{" "}
              · Una partida de liga por pareja
            </p>
            <Link
              className="inline-block text-emerald-300"
              href={base + "/enviar"}
            >
              Enviar una partida →
            </Link>
          </section>
          {tables.map((table, i) => (
            <section key={i} className={box + " overflow-x-auto"}>
              <h3 className="font-semibold">Grupo {i + 1}</h3>
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    {[
                      "Pos.",
                      "Jugador",
                      "Pts",
                      "PJ",
                      "G",
                      "E",
                      "P",
                      "Marcador",
                      "Pintadas",
                      "Estado",
                    ].map((t) => (
                      <th key={t} className="p-2">
                        {t}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.map((r) => (
                    <tr key={r.playerKey} className="border-t border-white/10">
                      {[
                        r.position,
                        r.displayName,
                        r.leaguePoints,
                        r.played,
                        r.won,
                        r.drawn,
                        r.lost,
                        r.scoreTotal,
                        r.paintedGames,
                        s.excluded.includes(r.playerKey)
                          ? "Fuera"
                          : r.played < s.minimum
                            ? "Sin mínimo"
                            : s.draws[0]?.includes(r.playerKey) &&
                                s.phase === "live"
                              ? "Clasificado"
                              : "—",
                      ].map((v, j) => (
                        <td key={j} className="p-2">
                          {v}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
          {manage && (s.phase === "draft" || s.phase === "open") && (
            <section className={box}>
              <details>
                <summary className="cursor-pointer font-semibold">
                  Asignar grupos y gestionar bajas
                </summary>
                <form action={manageLeague} className="mt-4 space-y-3">
                  {hidden}
                  <p>
                    Los traslados conservan puntos y rivales anteriores. Revisa
                    las tablas antes de confirmar el corte.
                  </p>
                  {s.phase === "open" && (
                    <label>
                      Desde{" "}
                      <input
                        className={input}
                        required
                        name="since"
                        type="date"
                        defaultValue={localDay()}
                      />
                    </label>
                  )}
                  <Roster
                    key={e.leagueSeason?.version}
                    count={s.groups}
                    rows={rows.map((r) => ({
                      id: r.playerKey,
                      name: r.displayName,
                      group: groupAt(s, r.playerKey),
                      excluded: s.excluded.includes(r.playerKey),
                      points: r.leaguePoints,
                      opponents: matches
                        .filter((m) =>
                          m.players.some((p) => key(p) === r.playerKey),
                        )
                        .flatMap((m) => m.players.map(key)),
                    }))}
                  />
                  {reason} {submit("roster", "Guardar reparto")}
                </form>
              </details>
              {s.phase === "draft" ? (
                simple("open", "Confirmar histórico y abrir clasificatoria")
              ) : (
                <>
                  <form action={manageLeague} className="flex flex-wrap gap-3">
                    {hidden}
                    <input
                      className={input}
                      required
                      type="date"
                      name="end"
                      min={s.end}
                      defaultValue={s.end}
                    />
                    {reason}
                    {submit("extend", "Ampliar plazo")}
                  </form>
                  <p>
                    El corte cierra también el margen de envío. Revisa empates y
                    plazas vacantes en el borrador antes de publicarlo.
                  </p>
                  {simple("cut", "Cerrar y preparar cuadros")}
                </>
              )}
            </section>
          )}
          {manage && s.draws.length > 0 && (
            <section className={box}>
              <details open={s.phase === "draw"}>
                <summary className="cursor-pointer font-semibold">
                  Editar cruces y resolver empates del corte
                </summary>
                <form action={manageLeague} className="space-y-4">
                  {hidden}
                  <p>
                    Revisa las posiciones igualadas por criterios deportivos.
                    Ajusta manualmente las plazas y justifica cualquier
                    excepción. Una plaza vacía concede pase directo.
                  </p>
                  {s.draws.map((draw, b) => (
                    <div key={b}>
                      <h3>{boards[b]}</h3>
                      <div className="grid grid-cols-2 gap-2">
                        {draw.map((p, i) => (
                          <select
                            key={i}
                            className={input + " min-w-0"}
                            name={"slot-" + b + "-" + i}
                            defaultValue={p}
                          >
                            <option value="">Pase directo</option>
                            {rows.map((r) => (
                              <option key={r.playerKey} value={r.playerKey}>
                                {r.displayName} · Grupo{" "}
                                {groupAt(s, r.playerKey)}
                              </option>
                            ))}
                          </select>
                        ))}
                      </div>
                    </div>
                  ))}
                  {reason} {submit("saveDraw", "Guardar cruces")}
                </form>
              </details>
              {s.phase === "draw" &&
                simple("publish", "Confirmar desempates y publicar cuadros")}
              {simple("reopen", "Descartar cuadros y reabrir")}
            </section>
          )}
          {(manage || s.phase === "live") &&
            s.draws.map((draw, b) => {
              const list = games.filter((g) => g.board === b),
                final = list[list.length - 1];
              return (
                <section className={box} key={b}>
                  <h2 className="text-xl font-semibold">
                    {boards[b]}{" "}
                    {final.winner && " · Ganador " + name(final.winner)}
                  </h2>
                  {manage &&
                    s.phase === "live" &&
                    Array.from(
                      { length: Math.max(0, Math.log2(draw.length) - 2) },
                      (_, i) => {
                        const round = i + 2,
                          prev = list.filter((g) => g.round === round - 1);
                        if (
                          prev.some((g) => !g.winner) ||
                          list.some((g) => g.round >= round && g.winner)
                        )
                          return null;
                        return (
                          <details key={round}>
                            <summary>
                              Editar emparejamientos de la ronda {round}
                            </summary>
                            <form action={manageLeague} className="space-y-3">
                              {hidden}
                              <input type="hidden" name="board" value={b} />
                              <input type="hidden" name="round" value={round} />
                              <div className="grid grid-cols-2 gap-3">
                                {prev.map((g, j) => (
                                  <select
                                    className={input}
                                    name={"order-" + j}
                                    key={g.id}
                                    defaultValue={
                                      s.pairings?.[b + "-" + round]?.[j] ?? j
                                    }
                                  >
                                    {prev.map((p, k) => (
                                      <option key={p.id} value={k}>
                                        {name(p.winner)}
                                      </option>
                                    ))}
                                  </select>
                                ))}
                              </div>
                              {reason} {submit("pair", "Aplicar cruces")}
                            </form>
                          </details>
                        );
                      },
                    )}
                  <div className="flex gap-4 overflow-x-auto pb-2">
                    {Array.from({ length: Math.log2(draw.length) }, (_, i) => (
                      <div
                        key={i}
                        className="flex min-w-64 flex-col justify-around gap-3"
                      >
                        {list
                          .filter((g) => g.round === i + 1)
                          .map((g) => (
                            <article
                              key={g.id}
                              className="space-y-2 rounded-xl border border-white/15 bg-black/30 p-4"
                            >
                              <p className="text-xs uppercase text-emerald-300">
                                {g === final ? "Final" : "Ronda " + g.round} ·{" "}
                                {s.deadlines[g.id]}
                              </p>
                              {[g.a, g.b].map((p, j) => (
                                <div
                                  key={j}
                                  className={
                                    p && p === g.winner
                                      ? "font-bold text-emerald-300"
                                      : ""
                                  }
                                >
                                  {!p && g.bye ? "Pase directo" : name(p)}{" "}
                                  {p && p === g.winner ? "✓" : ""}
                                </div>
                              ))}
                              {manage &&
                                s.phase === "live" &&
                                g.a &&
                                g.b &&
                                (!g.winner || s.decisions[g.id]) && (
                                  <details>
                                    <summary>Gestionar cruce</summary>
                                    <form
                                      action={manageLeague}
                                      className="grid gap-2"
                                    >
                                      {hidden}
                                      <input
                                        type="hidden"
                                        name="fixture"
                                        value={g.id}
                                      />
                                      {g.winner ? (
                                        <input
                                          type="hidden"
                                          name="winner"
                                          value="undo"
                                        />
                                      ) : (
                                        <>
                                          <label>
                                            Fecha límite{" "}
                                            <input
                                              type="date"
                                              className={input}
                                              name="deadline"
                                              defaultValue={s.deadlines[g.id]}
                                            />
                                          </label>
                                          <select
                                            className={input}
                                            name="winner"
                                          >
                                            <option value="">Solo plazo</option>
                                            {[g.a, g.b].map((p) => (
                                              <option key={p} value={p}>
                                                Avanza {name(p)}
                                              </option>
                                            ))}
                                          </select>
                                        </>
                                      )}
                                      {reason}
                                      {submit(
                                        "resolve",
                                        g.winner
                                          ? "Revocar decisión"
                                          : "Guardar resolución",
                                      )}
                                    </form>
                                  </details>
                                )}
                            </article>
                          ))}
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
        </>
      )}
      {manage && history.length > 0 && (
        <details className={box}>
          <summary>Historial de organización</summary>
          {history.map((h) => (
            <p key={h.version}>
              {localDay(h.createdAt)} · v{h.version} · Usuario {h.actorId} ·{" "}
              {h.reason}
            </p>
          ))}
        </details>
      )}
    </main>
  );
}
