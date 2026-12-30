import { useState } from "react";
import {
  engine,
  glossary,
  type Position,
} from "@/lib/events/blood-bowl-engine";
import type { Team } from "@/lib/events/blood-bowl";
import type { Controls } from "./BloodBowl";

const roles = (race: string) => engine.races[race].slice(1) as Position[];
const skills = (race: string, role: string) =>
  engine
    .profile(race, role)
    .base.map((k) => glossary[k]?.[0] ?? k)
    .join(", ");
const money = (n: number) => (n * 1000).toLocaleString("es-ES") + " mo";

function Builder({ v, send, t }: { t: number | null } & Controls) {
  const old = t === null ? null : v.teams[t];
  const [race, change] = useState(old?.race ?? "Skaven");
  const positions = roles(race);
  const [counts, set] = useState(
    positions.map(
      ([role]) => old?.players.filter((p) => p.role === role).length ?? 0,
    ),
  );
  const [staff, edit] = useState({
    rr: old?.rr ?? 0,
    apo: old?.apo ?? 0,
    assistants: old?.assistants ?? 0,
    cheers: old?.cheers ?? 0,
    fans: old?.fans ?? 1,
  });
  const price = engine.races[race][0];
  const cost =
    counts.reduce((s, n, i) => s + n * positions[i][1], 0) +
    price * staff.rr +
    50 * staff.apo +
    10 * (staff.assistants + staff.cheers) +
    (staff.fans - 1) * 5;
  const total = counts.reduce((s, n) => s + n, 0);
  const labels = {
    rr: "Segundas oportunidades · " + price + " k",
    apo: "Apotecario · 50 k",
    assistants: "Ayudantes · 10 k",
    cheers: "Animadoras · 10 k",
    fans: "Hinchas · 5 k desde el segundo",
  };
  const max = {
    rr: 8,
    apo: engine.noApo.includes(race) ? 0 : 1,
    assistants: 6,
    cheers: 6,
    fans: 3,
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const name = String(new FormData(e.currentTarget).get("name"));
        const data = { race, name, ...staff, counts };
        void send(
          t === null
            ? { op: "alta", ...data }
            : { op: "plantilla", t, ...data },
        );
      }}
    >
      <h2>{old ? "Modificar plantilla" : "Crear mi equipo"}</h2>
      <label>
        Equipo
        <input name="name" required maxLength={80} defaultValue={old?.name} />
      </label>
      <label>
        Plantilla
        <select
          value={race}
          onChange={(e) => {
            change(e.target.value);
            set(roles(e.target.value).map(() => 0));
            edit({ ...staff, apo: 0 });
          }}
        >
          {Object.keys(engine.races).map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      {positions.map(([role, fee, limit], i) => (
        <div key={role} className="flex items-center justify-between gap-3">
          <div>
            <strong>
              {role} · {fee} k
            </strong>
            <br />
            <small>
              MO / FU / AG / PA / AR ·{" "}
              {engine.profile(race, role).attr.join(" / ")} ·{" "}
              {skills(race, role)}
            </small>
          </div>
          <label className="w-24 shrink-0">
            Máx. {limit}
            <input
              aria-label={role}
              type="number"
              min={0}
              max={limit}
              value={counts[i]}
              onChange={(e) =>
                set(
                  counts.map((n, j) => (i === j ? Number(e.target.value) : n)),
                )
              }
            />
          </label>
        </div>
      ))}
      <div className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
          <label key={k}>
            {labels[k]}
            <input
              type="number"
              value={staff[k]}
              min={k === "fans" ? 1 : 0}
              max={max[k]}
              disabled={!max[k]}
              onChange={(e) => edit({ ...staff, [k]: Number(e.target.value) })}
            />
          </label>
        ))}
      </div>
      <div className="sticky bottom-0 rounded-xl bg-[var(--card)] py-3">
        <p aria-live="polite">{total} jugadores · Se necesitan entre 11 y 16</p>
        <strong>
          {cost > v.c.budget ? "Exceso" : "Disponible"} ·{" "}
          {money(Math.abs(v.c.budget - cost))} de {money(v.c.budget)}
        </strong>{" "}
        <button
          className="btn btn-accent"
          disabled={total < 11 || total > 16 || cost > v.c.budget}
        >
          Guardar equipo
        </button>
      </div>
    </form>
  );
}

function Market({
  team,
  t,
  send,
}: {
  team: Team;
  t: number;
  send: Controls["send"];
}) {
  return (
    <details>
      <summary>Fichajes y personal</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void send({
            op: "fichaje",
            t,
            pos: Number(f.get("pos")),
            name: String(f.get("name")),
          });
        }}
      >
        <label>
          Posición
          <select name="pos">
            {roles(team.race).map(([role, cost], i) => (
              <option key={role} value={i + 1}>
                {role} · {cost} k
              </option>
            ))}
          </select>
        </label>
        <label>
          Nombre
          <input name="name" required maxLength={80} />
        </label>
        <button className="btn">Fichar</button>
      </form>
      <div className="flex flex-wrap gap-2">
        {(["rr", "apo", "assistants", "cheers"] as const).map((item) => (
          <button
            key={item}
            className="btn"
            onClick={() =>
              void send({ op: "personal", t, item, remove: false })
            }
          >
            {
              {
                rr:
                  "Segunda oportunidad · " +
                  engine.races[team.race][0] * 2 +
                  " k",
                apo: "Apotecario · 50 k",
                assistants: "Ayudante · 10 k",
                cheers: "Animadora · 10 k",
              }[item]
            }
          </button>
        ))}
      </div>
    </details>
  );
}

export default function Teams({ v, send }: Controls) {
  const [edit, open] = useState(false);
  const own = v.mine;
  return (
    <>
      {v.canJoin && <Builder v={v} send={send} t={null} />}
      {own !== null && !v.started && !v.locked && (
        <>
          <button className="btn" onClick={() => open(!edit)}>
            {edit ? "Cerrar editor" : "Modificar mi plantilla"}
          </button>
          {edit && (
            <Builder
              key={v.revision}
              v={v}
              send={async (a) => {
                const ok = await send(a);
                if (ok) open(false);
                return ok;
              }}
              t={own}
            />
          )}
        </>
      )}
      {!v.teams.length && !v.canJoin && (
        <p>No hay equipos inscritos todavía.</p>
      )}
      {v.teams.map((team, t) => {
        const manage = !v.locked && (own === t || v.manager);
        const market =
          manage &&
          v.started &&
          v.games.some((g) => g.signed.length === 2 && g.pair.includes(t));
        return (
          <details key={t} open={own === t}>
            <summary>
              {team.name} · {team.race} · {team.coach}
            </summary>
            <p>
              Tesorería · {money(team.cash)} · {team.rr} segundas oportunidades
              · {team.fans} hinchas · {team.apo} apotecarios
            </p>
            {market && <Market team={team} t={t} send={send} />}
            {v.manager && v.started && !v.locked && (
              <button
                className="btn"
                onClick={() => {
                  const cash = prompt("Tesorería en miles", String(team.cash));
                  if (cash) {
                    const reason = prompt("Motivo del ajuste");
                    if (reason)
                      void send({
                        op: "ajuste",
                        t,
                        cash: Number(cash),
                        reason,
                      });
                  }
                }}
              >
                Ajustar tesorería
              </button>
            )}
            {team.players.map((p, j) => {
              const pe = v.stats.find((x) => x.i === t && x.j === j)?.pe ?? 0;
              const choices = market && !p.out ? engine.choices(team, p) : [];
              const offers = choices.filter((o) => o.cost <= pe);
              const categories = choices.flatMap((o) =>
                o.cat && !o.secondary ? [o.cat] : [],
              );
              const rolls =
                market && !p.out && !p.pending
                  ? [...new Set([...categories, "attr" as const])].filter(
                      (cat) => engine.rollCost(p, cat) <= pe,
                    )
                  : [];
              return (
                <div key={j} className="border-t border-[var(--hairline)] pt-3">
                  <strong>
                    #{j + 1} {p.name} · {p.role} · {pe} PE
                  </strong>
                  <p>
                    {p.out
                      ? "Fuera de plantilla"
                      : p.rest
                        ? "Se pierde el próximo partido"
                        : ""}
                  </p>
                  <small>
                    MO / FU / AG / PA / AR ·{" "}
                    {engine.effective(team, p).join(" / ")} ·{" "}
                    {[skills(team.race, p.role), ...p.skills]
                      .filter(Boolean)
                      .join(", ")}
                  </small>
                  {manage && !p.out && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="btn"
                        onClick={() => {
                          const name = prompt("Nombre del jugador", p.name);
                          if (name) void send({ op: "nombre", t, p: j, name });
                        }}
                      >
                        Renombrar
                      </button>
                      {market && (
                        <button
                          className="btn"
                          onClick={() => {
                            if (confirm("¿Despedir a " + p.name + "?"))
                              void send({ op: "despido", t, p: j });
                          }}
                        >
                          Despedir
                        </button>
                      )}
                    </div>
                  )}
                  {p.pending && (
                    <p>
                      Mejora pendiente · {p.pending.cost} PE pagados ·{" "}
                      {Array.isArray(p.pending.roll)
                        ? p.pending.roll.join(" / ")
                        : "D8 " + p.pending.roll}
                    </p>
                  )}
                  {!!rolls.length && (
                    <details>
                      <summary>Mejora aleatoria</summary>
                      {rolls.map((cat) => {
                        const cost = engine.rollCost(p, cat);
                        return (
                          <button
                            className="btn"
                            key={cat}
                            onClick={() => {
                              if (
                                confirm(
                                  "¿Gastar " +
                                    cost +
                                    " PE y guardar la tirada?",
                                )
                              )
                                void send({ op: "tirada", t, p: j, cat });
                            }}
                          >
                            {cat === "attr" ? "Atributo" : cat} · {cost} PE
                          </button>
                        );
                      })}
                    </details>
                  )}
                  {!!offers.length && (
                    <details>
                      <summary>Subir de nivel</summary>
                      {offers.map(({ skill, cost, extra }) => (
                        <button
                          className="btn"
                          key={skill}
                          onClick={() => {
                            if (
                              confirm(
                                "¿Aprender " + skill + " por " + cost + " PE?",
                              )
                            )
                              void send({
                                op: "mejora",
                                t,
                                p: j,
                                skill,
                                cost,
                                extra,
                              });
                          }}
                        >
                          {skill} · {cost} PE · +{extra} k
                        </button>
                      ))}
                    </details>
                  )}
                </div>
              );
            })}
          </details>
        );
      })}
    </>
  );
}
