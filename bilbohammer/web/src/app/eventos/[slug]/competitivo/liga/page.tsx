import Playoffs, { displayDate } from "../Playoffs";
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
  projectDraw,
  reportLimit,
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
  if (!manage) notFound();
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
  if (!e || e.type !== "LEAGUE") notFound();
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
    <label className="grid gap-1 text-sm text-white/75">
      Motivo (opcional)
      <input
        className={input + " min-w-0 text-white"}
        name="reason"
        maxLength={500}
      />
    </label>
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
  const boards = ["Playoffs", "Consolación"];
  const tables = s?.cut ?? (s ? groupTables(s, rows) : [rows]);
  const show = s;
  const active = e.registrations.map((r) =>
    key({ ...r, displayName: r.playerName }),
  );
  const editable = s?.phase === "draft" || s?.phase === "open";
  const projected =
    s && editable ? projectDraw(s, tables, active) : (s?.draws ?? []);
  const stateOf = (p: string, played: number) => {
    if (projected[0]?.includes(p))
      return editable ? "Playoffs · provisional" : "Playoffs";
    if (projected[1]?.includes(p))
      return editable ? "Consolación · provisional" : "Consolación";
    if (!active.includes(p) || s?.excluded.includes(p))
      return "Fuera de concurso";
    if (s && played < s.minimum) return "Sin mínimo";
    return "Fuera del corte";
  };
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
      {manage && !isPaladinEvent(e) && !s && (
        <form action={manageLeague} className={box}>
          {hidden}
          <h2 className="text-xl font-semibold">Clasificatoria con playoffs</h2>
          <p>
            El reparto crea un borrador y conserva los resultados anteriores.
            Usa un solo grupo si hay histórico.
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                ["start", "Inicio de la clasificatoria", localDay(e.startsAt)],
                ["end", "Fin de la clasificatoria", localDay(e.endsAt)],
                ["grace", "Margen de envío en días", 7],
                ["groups", "Grupos", 1],
                ["places", "Plazas de playoffs por grupo", 2],
                ["minimum", "Mínimo de partidas", 1],
                ["consolation", "Consolación (−1 todos, 0 ninguna)", 0],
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
            <ol className="grid gap-3 md:grid-cols-3">
              {[
                [
                  "Clasificatoria",
                  displayDate(s.start) + " – " + displayDate(s.end),
                ],
                [
                  "Envío de resultados",
                  editable
                    ? "Hasta el " + displayDate(reportLimit(s))
                    : "Cerrado",
                ],
                [
                  "Playoffs",
                  (s.playoffStart
                    ? "Desde el " + displayDate(s.playoffStart)
                    : s.phase === "live"
                      ? "Publicados"
                      : "Al publicar el cuadro") +
                    (s.playoffEnd
                      ? " hasta el " + displayDate(s.playoffEnd)
                      : ""),
                ],
              ].map(([label, info]) => (
                <li
                  key={label}
                  className="grid gap-1 rounded-xl bg-black/20 p-3"
                >
                  <strong className="text-emerald-300">{label}</strong>
                  {info}
                </li>
              ))}
            </ol>
            <p>
              {s.groups} {s.groups === 1 ? "grupo" : "grupos"} · {s.places}{" "}
              {s.places === 1 ? "plaza" : "plazas"} por grupo · Mínimo de
              partidas para pasar a playoffs: {s.minimum}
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
          <details className={box}>
            <summary className="cursor-pointer font-semibold text-emerald-300">
              {editable
                ? "Editar clasificatoria y playoffs"
                : "Editar calendario de playoffs"}
            </summary>
            <form
              action={manageLeague}
              className="space-y-4"
              key={e.leagueSeason?.version}
            >
              {hidden}
              {editable && (
                <>
                  <h2 className="text-xl font-semibold">
                    Fechas de la clasificatoria
                  </h2>
                  <div className="grid gap-3 md:grid-cols-3">
                    <label className="grid gap-1">
                      Inicio de la clasificatoria
                      <input
                        type="date"
                        name="start"
                        defaultValue={s.start}
                        required
                        className={input}
                      />
                    </label>
                    <label className="grid gap-1">
                      Último día de juego
                      <input
                        type="date"
                        name="end"
                        defaultValue={s.end}
                        required
                        className={input}
                      />
                    </label>
                    <label className="grid gap-1">
                      Días extra para enviar resultados
                      <input
                        type="number"
                        min={0}
                        max={365}
                        name="grace"
                        defaultValue={s.grace}
                        required
                        className={input}
                      />
                    </label>
                  </div>
                </>
              )}
              <h2 className="text-xl font-semibold">
                Configuración de playoffs
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1">
                  Inicio de playoffs (opcional)
                  <input
                    type="date"
                    name="playoffStart"
                    defaultValue={s.playoffStart}
                    className={input}
                  />
                </label>
                <label className="grid gap-1">
                  Fin de playoffs (opcional)
                  <input
                    type="date"
                    name="playoffEnd"
                    defaultValue={s.playoffEnd}
                    className={input}
                  />
                </label>
              </div>
              <p className="text-sm text-white/70">
                La organización publica el cuadro manualmente. Sin fecha de
                inicio se podrá jugar al publicarlo. Sin fecha final se
                aplicarán los plazos de cada cruce.
              </p>
              {editable ? (
                <div className="grid gap-3 md:grid-cols-3">
                  <label className="grid gap-1">
                    Clasificados por grupo
                    <input
                      name="places"
                      type="number"
                      min={1}
                      required
                      defaultValue={s.places}
                      className={input}
                    />
                  </label>
                  <label className="grid gap-1">
                    Mínimo de partidas
                    <input
                      name="minimum"
                      type="number"
                      min={0}
                      required
                      defaultValue={s.minimum}
                      className={input}
                    />
                  </label>
                  <label className="grid gap-1">
                    Plazas de consolación
                    <input
                      name="consolation"
                      type="number"
                      min={-1}
                      required
                      defaultValue={s.consolation}
                      className={input}
                    />
                    <span className="text-xs">
                      0 desactiva la consolación. −1 incluye al resto.
                    </span>
                  </label>
                </div>
              ) : (
                <p>
                  El corte está cerrado. Puedes editar los emparejamientos
                  abajo. Cambiar las fechas conserva los cuadros.
                </p>
              )}
              {reason}
              {submit("settings", "Guardar configuración")}
            </form>
          </details>
          {s.phase === "draft" && !matches.length && (
            <details className={box}>
              <summary className="cursor-pointer font-semibold">
                Cambiar el número de grupos o volver a repartir
              </summary>
              <form action={manageLeague} className="space-y-3">
                {hidden}
                <p>
                  Se sustituirán las asignaciones manuales del borrador. Se
                  conservarán las fechas, las bajas y las reglas de
                  clasificación.
                </p>
                <label className="grid gap-1">
                  Número de grupos
                  <input
                    type="number"
                    name="groups"
                    min={1}
                    max={128}
                    required
                    defaultValue={s.groups}
                    className={input}
                  />
                </label>
                <label className="block">
                  <input type="checkbox" name="confirmRedistribute" required />{" "}
                  Confirmo que quiero reemplazar el reparto actual
                </label>
                {submit("redistribute", "Volver a repartir")}
              </form>
            </details>
          )}
          {editable && (
            <details className={box}>
              <summary className="cursor-pointer font-semibold text-emerald-300">
                Previsualizar playoffs · {projected[0]?.filter(Boolean).length}{" "}
                de {s.groups * s.places} plazas
              </summary>
              <p>
                Simulación con las reglas guardadas y los resultados aprobados.
                No cierra la clasificatoria ni publica los cruces.
              </p>
              <Playoffs
                season={{ ...s, draws: projected }}
                results={{}}
                name={name}
              />
            </details>
          )}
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
                    <tr
                      key={r.playerKey}
                      className={
                        projected[0]?.includes(r.playerKey)
                          ? "bg-emerald-500/10 border-t border-emerald-300/20"
                          : "border-t border-white/10"
                      }
                    >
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
                        stateOf(r.playerKey, r.played),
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
                  <h3 className="text-lg font-semibold">
                    Cerrar clasificatoria
                  </h3>
                  <p>
                    El corte cierra también el margen de envío. Revisa empates y
                    plazas vacantes en el borrador antes de publicarlo.
                  </p>
                  {simple("cut", "Cerrar clasificatoria y preparar playoffs")}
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
          {s.draws.length > 0 && (
            <Playoffs
              season={s}
              name={name}
              results={resultsOf(matches)}
              editRound={(b, round) => {
                if (s.phase !== "live") return null;
                const list = games.filter((g) => g.board === b);
                const prev = list.filter((g) => g.round === round - 1);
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
              }}
              controls={(g) =>
                s.phase === "live" &&
                g.a &&
                g.b &&
                (!g.winner || s.decisions[g.id]) && (
                  <details>
                    <summary>Gestionar cruce</summary>
                    <form action={manageLeague} className="grid gap-2">
                      {hidden}
                      <input type="hidden" name="fixture" value={g.id} />
                      {g.winner ? (
                        <input type="hidden" name="winner" value="undo" />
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
                          <select className={input} name="winner">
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
                        g.winner ? "Revocar decisión" : "Guardar resolución",
                      )}
                    </form>
                  </details>
                )
              }
            />
          )}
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
