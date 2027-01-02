import type { ReactNode } from "react";
import { fixtures, roundLabel, type Season } from "@/lib/league-season";

export const displayDate = (value: string) =>
  value.split("-").reverse().join("/");

export default function Playoffs({
  season,
  results,
  name,
  board,
  controls,
  editRound,
}: {
  season: Season;
  results: Record<string, string>;
  name: (p: string) => string;
  board?: 0 | 1;
  controls?: (g: ReturnType<typeof fixtures>[number]) => ReactNode;
  editRound?: (board: number, round: number) => ReactNode;
}) {
  const games = fixtures(season, results);
  return (
    <div className="space-y-6">
      {season.draws.map((draw, b) => {
        if (board !== undefined && board !== b) return null;
        const list = games.filter((g) => g.board === b);
        const final = list[list.length - 1];
        if (!final)
          return (
            <p key={b}>
              Se necesitan al menos dos jugadores que cumplan los requisitos
              para formar el cuadro.
            </p>
          );
        const rounds = Math.log2(draw.length);
        return (
          <section
            key={b}
            className="space-y-4 rounded-2xl border border-white/10 bg-black/20 p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">
                {b === 0 ? "Playoffs" : "Consolación"}
              </h2>
              {final.winner && (
                <strong className="rounded-full bg-emerald-500/15 px-4 py-2 text-emerald-200">
                  Ganador · {name(final.winner)}
                </strong>
              )}
            </div>
            <p className="text-sm text-[var(--muted)]">
              {draw.filter(Boolean).length} jugadores · {roundLabel(rounds - 1)}
              {season.playoffStart &&
                " · Desde el " + displayDate(season.playoffStart)}
              {season.playoffEnd &&
                " · Hasta el " + displayDate(season.playoffEnd)}
            </p>
            {editRound &&
              Array.from({ length: Math.max(0, rounds - 2) }, (_, i) =>
                editRound(b, i + 2),
              )}
            <div
              className="flex gap-4 overflow-x-auto pb-2"
              tabIndex={0}
              aria-label="Cuadro de eliminatorias"
            >
              {Array.from({ length: rounds }, (_, i) => (
                <div
                  key={i}
                  className="flex min-w-[14rem] flex-1 flex-col gap-3"
                >
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
                    {roundLabel(rounds - i - 1)}
                  </h3>
                  <div className="flex flex-1 flex-col justify-around gap-4">
                    {list
                      .filter((g) => g.round === i + 1)
                      .map((g) => (
                        <article
                          key={g.id}
                          className={
                            "space-y-2 rounded-xl border p-3 " +
                            (g === final
                              ? "border-emerald-400/40 bg-emerald-900/10"
                              : "border-white/15 bg-white/[0.03]")
                          }
                        >
                          {season.deadlines[g.id] && (
                            <p className="text-xs text-[var(--muted)]">
                              Hasta el {displayDate(season.deadlines[g.id])}
                            </p>
                          )}
                          {[g.a, g.b].map((p, j) => (
                            <div
                              key={j}
                              className={
                                "flex items-center justify-between gap-2 " +
                                (!p
                                  ? "text-[var(--muted)]"
                                  : p === g.winner
                                    ? "font-semibold text-emerald-300"
                                    : "")
                              }
                            >
                              <span>
                                {p
                                  ? name(p)
                                  : g.bye
                                    ? "Pase directo"
                                    : "Pendiente"}
                              </span>
                              {p && p === g.winner && (
                                <span aria-label="Ganador">✓</span>
                              )}
                            </div>
                          ))}
                          {controls?.(g)}
                        </article>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
