"use client";
import { useState } from "react";

type Row = {
  id: string;
  name: string;
  group: number;
  points: number;
  opponents: string[];
  excluded: boolean;
};
export default function Roster({
  rows,
  count,
}: {
  rows: Row[];
  count: number;
}) {
  const [groups, move] = useState<Record<string, number>>({});
  const current = (r: Row) => groups[r.id] ?? r.group;
  const summary = Array.from({ length: count }, (_, i) =>
    rows.filter((r) => current(r) === i + 1),
  );
  return (
    <>
      {rows.map((r) => (
        <div key={r.id} className="flex flex-wrap items-center gap-3">
          <span className="min-w-40">{r.name}</span>
          <select
            name={"group-" + r.id}
            className="rounded-xl border border-white/20 bg-zinc-900 p-2 text-sm"
            required
            value={current(r) || ""}
            onChange={(e) =>
              move({ ...groups, [r.id]: Number(e.target.value) })
            }
          >
            <option value="">Sin asignar</option>
            {summary.map((_, i) => (
              <option key={i} value={i + 1}>
                Grupo {i + 1}
              </option>
            ))}
          </select>
          <label>
            <input
              type="checkbox"
              name={"exclude-" + r.id}
              defaultChecked={r.excluded}
            />{" "}
            Fuera de concurso
          </label>
        </div>
      ))}
      {rows.some((r) => current(r) !== r.group) && (
        <section className="space-y-2 bg-black/20 p-3" aria-live="polite">
          <h3 className="font-semibold">Vista previa del reparto</h3>
          {summary.map((group, i) => (
            <div key={i}>
              <strong>
                Grupo {i + 1} · {group.length} jugadores
              </strong>
              <ol>
                {group.map((p, j) => (
                  <li
                    className={p.group === current(p) ? "" : "text-amber-200"}
                    key={p.id}
                  >
                    {j + 1}. {p.name} · {p.points} pts ·{" "}
                    {
                      group.filter(
                        (o) => o !== p && !p.opponents.includes(o.id),
                      ).length
                    }{" "}
                    rivales disponibles
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
