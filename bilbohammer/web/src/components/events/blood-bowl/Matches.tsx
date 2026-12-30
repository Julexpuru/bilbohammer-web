import { useEffect, useRef, useState } from "react";
import { actions, type Match, type View } from "@/lib/events/blood-bowl";
import { engine } from "@/lib/events/blood-bowl-engine";
import { Rules } from "./Rules";
import type { Controls } from "./BloodBowl";

type Desk = Controls & { g: number };
function score(game: Match, t: number) {
  return game.events.filter((e) => e.t === t && e.k === "TD").length;
}
function title(v: View, game: Match) {
  const [a, b] = game.pair;
  return (
    v.teams[a].name +
    "　" +
    score(game, a) +
    " – " +
    score(game, b) +
    "　" +
    v.teams[b].name
  );
}
function dice(name: string, label: string) {
  return (
    <label key={name}>
      {label}
      <input name={name} autoComplete="off" maxLength={40} />
    </label>
  );
}
function Prep({ v, send, g }: Desk) {
  const game = v.games[g];
  const [mode, set] = useState<"auto" | "manual" | "mix">("auto");
  const [kick, choose] = useState(2);
  if (!game.events.some((e) => e.k === "Prepartido"))
    return (
      <details>
        <summary>Prepartido</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void send({
              op: "mesa",
              g,
              kind: "pre",
              mode,
              inputs: {
                fans: String(f.get("fans") ?? ""),
                climate: String(f.get("climate") ?? ""),
              },
            });
          }}
        >
          <label>
            Afición y clima
            <select
              value={mode}
              onChange={(e) => set(e.target.value as typeof mode)}
            >
              <option value="auto">Automático</option>
              <option value="manual">Dados de mesa</option>
              <option value="mix">Mixto · generar los grupos vacíos</option>
            </select>
          </label>
          {mode !== "auto" && (
            <>
              <small>
                Separa los dados con espacios. Primero local y después
                visitante.
              </small>
              {dice("fans", "Afición · D3 por equipo")}
              {dice("climate", "Clima · 2D6")}
            </>
          )}
          <button className="btn">Registrar prepartido</button>
        </form>
      </details>
    );
  return (
    <details>
      <summary>Patada inicial · dados de mesa</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void send({
            op: "mesa",
            kind: "patadaMesa",
            mode: "manual",
            inputs: {},
            g,
            receiver: Number(f.get("receiver")),
            kick,
            climate: kick === 8 ? Number(f.get("climate")) : undefined,
          });
        }}
      >
        <label>
          Recibe
          <select name="receiver">
            {game.pair.map((t, i) => (
              <option value={i} key={t}>
                {v.teams[t].name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Resultado
          <select value={kick} onChange={(e) => choose(Number(e.target.value))}>
            {engine.kickNames.map(
              (name, i) =>
                name && (
                  <option key={i} value={i}>
                    {i} · {name}
                  </option>
                ),
            )}
          </select>
        </label>
        {kick === 8 && (
          <label>
            Nuevo clima · suma de 2D6
            <input type="number" min={2} max={12} required name="climate" />
          </label>
        )}
        <button className="btn">Anotar patada</button>
      </form>
    </details>
  );
}

function Side({ v, g, t, send }: Desk & { t: number }) {
  const team = v.teams[t],
    game = v.games[g],
    other = v.teams[game.pair.find((i) => i !== t)!];
  const [p, select] = useState(0);
  const [cause, origin] = useState<"Otro" | "Falta" | "Bloqueo">("Otro");
  const [method, choose] = useState<"ko" | "regen" | "best" | "second">("ko");
  const [note, write] = useState("");
  const [fans, setFans] = useState("");
  const manual = { op: "mesa", mode: "manual", t, p, g } as const;
  return (
    <article>
      <h3>
        {team.name} · {score(game, t)} TD
      </h3>
      {game.signed.includes(t) && <p>✓ Acta firmada</p>}
      {(v.manager || v.mine === t) && (
        <>
          <label>
            Jugador
            <select value={p} onChange={(e) => select(Number(e.target.value))}>
              {team.players.map((x, j) => (
                <option value={j} key={j} disabled={!!x.out || !!x.rest}>
                  #{j + 1} {x.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Detalle opcional
            <input
              value={note}
              maxLength={250}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {actions.slice(0, 6).map((k) => (
              <button
                className="btn"
                key={k}
                onClick={async () => {
                  if (await send({ op: "evento", g, t, p, k, note })) write("");
                }}
              >
                {k}
              </button>
            ))}
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const k = new FormData(e.currentTarget).get(
                "k",
              ) as (typeof actions)[number];
              if (await send({ op: "evento", g, t, p, k, note })) write("");
            }}
          >
            <label>
              Otros sucesos
              <select name="k">
                {actions.slice(6).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <button className="btn">Anotar suceso</button>
          </form>
          <details>
            <summary>Falta y lesiones · dados de mesa</summary>
            <p>
              Selecciona arriba al afectado. Usa esta secuencia una sola vez por
              jugada.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void send({
                  ...manual,
                  kind: "hurt",
                  cause,
                  source: Number(f.get("source")),
                  step: Number(f.get("step")),
                  armMod: Number(f.get("armMod")),
                  hitMod: Number(f.get("hitMod")),
                  inputs: Object.fromEntries(
                    ["armor", "hit", "cas", "lasting"].map((n) => [
                      n,
                      String(f.get(n)),
                    ]),
                  ),
                });
              }}
            >
              <label>
                Origen
                <select
                  value={cause}
                  onChange={(e) => origin(e.target.value as typeof cause)}
                >
                  <option>Otro</option>
                  <option>Falta</option>
                  <option>Bloqueo</option>
                </select>
              </label>
              {cause !== "Otro" && (
                <label>
                  Causante
                  <select name="source">
                    {other.players.map((x, j) => (
                      <option key={j} value={j}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Empezar en
                <select name="step">
                  <option value="0">Armadura</option>
                  <option value="1">Heridas</option>
                  <option value="2">Baja</option>
                </select>
              </label>
              <small>
                Separa los dados con espacios y rellena solo las tiradas
                necesarias.
              </small>
              {dice("armor", "Armadura · 2D6")}
              {dice("armMod", "Modificador de armadura")}
              {dice("hit", "Heridas · 2D6")}
              {dice("hitMod", "Modificador de heridas")}
              {dice("cas", "Baja · D16")}
              {dice("lasting", "Secuela · D6")}
              <button className="btn">Registrar lesión</button>
            </form>
          </details>
          <details>
            <summary>Enfermería y protesta</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void send({
                  ...manual,
                  kind: "med",
                  method,
                  mod: Number(f.get("mod")),
                  inputs: Object.fromEntries(
                    ["recover", "cas", "lasting"].map((n) => [
                      n,
                      String(f.get(n)),
                    ]),
                  ),
                });
              }}
            >
              <select
                aria-label="Atención"
                value={method}
                onChange={(e) => choose(e.target.value as typeof method)}
              >
                <option value="ko">Recuperar KO</option>
                <option value="regen">Regeneración</option>
                <option value="best">Apotecario · menor daño</option>
                <option value="second">Apotecario · segunda baja</option>
              </select>
              {dice("recover", "Recuperación · D6")}
              {dice("mod", "Modificador KO")}
              {dice("cas", "Baja alternativa · D16")}
              {dice("lasting", "Secuela · D6")}
              <button className="btn">Registrar atención</button>
            </form>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send({
                  ...manual,
                  kind: "argue",
                  inputs: {
                    argue: String(new FormData(e.currentTarget).get("argue")),
                  },
                });
              }}
            >
              {dice("argue", "Protesta · D6")}
              <button className="btn">Registrar protesta</button>
            </form>
          </details>
          <details>
            <summary>MVP entre seis candidatos</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const pick = String(f.get("pick")).trim();
                void send({
                  ...manual,
                  kind: "mvp",
                  pool: f.getAll("pool").map(Number),
                  mode: pick ? "manual" : "auto",
                  inputs: { pick },
                });
              }}
            >
              {team.players.map((x, j) => (
                <label key={j}>
                  <span>
                    <input type="checkbox" name="pool" value={j} /> {x.name}
                  </span>
                </label>
              ))}
              {dice("pick", "D6 · deja vacío para sortear")}
              <button className="btn">Registrar MVP</button>
            </form>
          </details>
          {!game.signed.includes(t) && (
            <>
              {game.signed.length > 0 && (
                <label>
                  Hinchas · D6 local y visitante, opcional
                  <input
                    value={fans}
                    placeholder="4 2"
                    onChange={(e) => setFans(e.target.value)}
                  />
                </label>
              )}
              <button
                className="btn btn-accent"
                onClick={() => {
                  if (confirm("¿Confirmas el resultado y todos los sucesos?"))
                    void send({
                      op: "firma",
                      g,
                      t,
                      manualFans:
                        game.signed.length && fans.trim()
                          ? (fans.trim().split(/\s+/).map(Number) as [
                              number,
                              number,
                            ])
                          : undefined,
                    });
                }}
              >
                Firmar acta
              </button>
            </>
          )}
        </>
      )}
    </article>
  );
}
function Clock({ v, g, send }: Desk) {
  const game = v.games[g];
  const [now, tick] = useState(0);
  useEffect(() => {
    if (!game.started) return;
    tick(Date.now());
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [game.started]);
  const seconds = Math.floor(
    (game.clock + (game.started ? Math.max(0, now - game.started) : 0)) / 1000,
  );
  return (
    <div className="flex items-center gap-2">
      <strong>
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
      </strong>
      <button
        className="btn"
        onClick={() => void send({ op: "reloj", g, reset: false })}
      >
        {game.started ? "Pausar" : "Iniciar reloj"}
      </button>
      <button
        className="btn"
        onClick={() => {
          if (confirm("¿Reiniciar el cronómetro?"))
            void send({ op: "reloj", g, reset: true });
        }}
      >
        Reiniciar
      </button>
    </div>
  );
}
function Sheet({ v, send, g }: Desk) {
  const game = v.games[g];
  const edit =
    !v.locked &&
    v.ready[g] &&
    game.signed.length < 2 &&
    (v.manager || (v.mine !== null && game.pair.includes(v.mine)));
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <h2>{title(v, game)}</h2>
      <p>
        Parte {game.half} · Turno {game.turn} · {game.signed.length}/2 firmas
      </p>
      <button className="btn" onClick={() => ref.current?.showModal()}>
        Reglas rápidas
      </button>
      <dialog ref={ref}>
        <button className="btn" onClick={() => ref.current?.close()}>
          Cerrar ×
        </button>
        <Rules rules={v.c.rules} />
      </dialog>
      {edit ? (
        <>
          <Clock v={v} send={send} g={g} />
          <Prep v={v} send={send} g={g} />
          <p>
            Guarda el turno y los ingresos antes de firmar. Cualquier cambio en
            el acta anula las firmas.
          </p>
          <form
            key={v.revision}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void send({
                op: "acta",
                g,
                turn: Number(f.get("turn")),
                half: Number(f.get("half")),
                home: Number(f.get("home")),
                away: Number(f.get("away")),
                notes: String(f.get("notes")),
              });
            }}
          >
            <div className="grid gap-2 sm:grid-cols-2">
              <label>
                Parte
                <input
                  type="number"
                  name="half"
                  min={1}
                  max={3}
                  defaultValue={game.half}
                />
              </label>
              <label>
                Turno
                <input
                  type="number"
                  name="turn"
                  min={1}
                  max={8}
                  defaultValue={game.turn}
                />
              </label>
              {["home", "away"].map((n, i) => (
                <label key={n}>
                  Ingresos · {v.teams[game.pair[i]].name} (k)
                  <input
                    name={n}
                    type="number"
                    readOnly={!v.manager}
                    min={0}
                    defaultValue={game.money[i]}
                  />
                </label>
              ))}
            </div>
            <label>
              Notas e incentivos
              <textarea
                name="notes"
                maxLength={600}
                defaultValue={game.notes}
              />
            </label>
            <button className="btn">Guardar acta</button>
          </form>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void send({
                op: "mesa",
                g,
                kind: "income",
                mode: "manual",
                inputs: {},
                stall: [f.has("0"), f.has("1")],
              });
            }}
          >
            {game.pair.map((t, i) => (
              <label key={t}>
                <span>
                  <input type="checkbox" name={String(i)} /> Demora ·{" "}
                  {v.teams[t].name}
                </span>
              </label>
            ))}
            <button className="btn">Calcular ingresos</button>
          </form>
          <div className="grid gap-3 lg:grid-cols-2">
            {game.pair.map((t) => (
              <Side key={t} v={v} g={g} t={t} send={send} />
            ))}
          </div>
        </>
      ) : (
        <p>
          {game.signed.length === 2 ? "Acta cerrada" : "Solo lectura"} ·{" "}
          {game.notes}
        </p>
      )}
      {game.signed.length === 2 && v.manager && !v.locked && (
        <button
          className="btn"
          onClick={() => {
            const reason = prompt(
              "Motivo de reapertura. Se revertirán los efectos del acta.",
            );
            if (reason) void send({ op: "reabrir", reason, g });
          }}
        >
          Reabrir acta
        </button>
      )}
      <h3>Historial de partido</h3>
      {game.events
        .map((e, i) => (
          <article key={i}>
            P{e.half} · T{e.turn} ·{" "}
            {e.t !== null
              ? v.teams[e.t].name +
                " · " +
                (e.p !== null ? v.teams[e.t].players[e.p].name : "")
              : ""}{" "}
            <strong>{e.k}</strong> {e.detail} {e.note}
            {e.rolls?.map((r, j) => (
              <p key={j}>
                {r.title} · {r.manual ? "Mesa" : "Auto"} ·{" "}
                {r.values.join(" + ")}
              </p>
            ))}
            {edit &&
              (v.manager || v.mine === (e.batch ? e.by : e.t)) &&
              (!e.batch ||
                (game.events[i - 1]?.batch !== e.batch &&
                  game.events.at(-1)?.batch === e.batch)) && (
                <button
                  className="btn"
                  onClick={() => void send({ op: "quitar", g, index: i })}
                >
                  Deshacer
                </button>
              )}
          </article>
        ))
        .reverse()}
    </>
  );
}
export default function Matches({ v, send }: Controls) {
  const [selected, open] = useState<number | null>(null);
  const [round, change] = useState(
    v.games.find((g) => g.signed.length < 2)?.r ?? 1,
  );
  if (!v.games.length)
    return <p>El comisario aún no ha generado el calendario.</p>;
  if (selected !== null)
    return (
      <>
        <button className="btn" onClick={() => open(null)}>
          ← Jornada {round}
        </button>
        <Sheet g={selected} v={v} send={send} />
      </>
    );
  return (
    <>
      <label>
        Jornada
        <select value={round} onChange={(e) => change(Number(e.target.value))}>
          {[...new Set(v.games.map((g) => g.r))].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      {v.games.map(
        (game, i) =>
          game.r === round && (
            <button
              key={i}
              className="btn w-full justify-between"
              onClick={() => open(i)}
            >
              <strong>{title(v, game)}</strong>{" "}
              {game.signed.length === 2
                ? "Cerrado"
                : v.ready[i]
                  ? "Abierto"
                  : "Pendiente"}
            </button>
          ),
      )}
    </>
  );
}
