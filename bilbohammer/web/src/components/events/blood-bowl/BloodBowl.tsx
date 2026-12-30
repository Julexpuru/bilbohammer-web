"use client";
import { useEffect, useRef, useState } from "react";
import type { Action, Section, View } from "@/lib/events/blood-bowl";
import { Rules } from "./Rules";
import Teams from "./Teams";
import Matches from "./Matches";
import styles from "./league.module.css";

export type Controls = { v: View; send: (action: Action) => Promise<boolean> };
export default function BloodBowl({
  eventId,
  section,
}: {
  eventId: string;
  section: Section;
}) {
  const [v, set] = useState<View | null>(null);
  const [message, notice] = useState("");
  const [pending, busy] = useState(false);
  const [stale, conflict] = useState(false);
  const [retry, refresh] = useState(0);
  const writing = useRef(false);
  const edited = useRef<number | null>(null);
  const url = "/api/eventos/" + encodeURIComponent(eventId) + "/blood-bowl";
  useEffect(() => {
    let closed = false;
    const ctrl = new AbortController();
    async function load() {
      if (document.hidden || writing.current || section === "bb-reglas") return;
      try {
        const r = await fetch(url, { cache: "no-store", signal: ctrl.signal });
        const data = await r.json();
        if (closed || writing.current) return;
        if (!r.ok) {
          if ([401, 403, 404].includes(r.status)) set(null);
          notice(data.error);
          return;
        }
        if (edited.current !== null && data.revision > edited.current) {
          notice(
            "Hay cambios de otro usuario. Revisa tu borrador y recarga para ver la última versión.",
          );
          conflict(true);
          return;
        }
        set((old) =>
          old && old.revision > data.revision
            ? old
            : !old ||
                data.revision > old.revision ||
                old.manager !== data.manager ||
                old.locked !== data.locked ||
                old.mine !== data.mine ||
                old.canJoin !== data.canJoin ||
                JSON.stringify(old.participants) !==
                  JSON.stringify(data.participants)
              ? data
              : old,
        );
      } catch {
        if (!closed)
          notice("No se pudo actualizar la liga. Comprueba la conexión.");
      }
    }
    void load();
    const timer = setInterval(load, 10000);
    document.addEventListener("visibilitychange", load);
    return () => {
      closed = true;
      ctrl.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [url, retry, section]);
  async function send(action: Action) {
    if (!v || writing.current || stale) return false;
    writing.current = true;
    busy(true);
    notice("");
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-TourGame": "1" },
        body: JSON.stringify({ revision: v.revision, action }),
      });
      const data = await r.json();
      if (!r.ok) {
        notice(data.error);
        if (r.status === 409) conflict(true);
        if ([401, 403, 404].includes(r.status)) refresh((x) => x + 1);
        return false;
      }
      edited.current = null;
      set(data);
      return true;
    } catch {
      notice(
        "No se ha podido confirmar el cambio. Recarga antes de repetirlo.",
      );
      conflict(true);
      return false;
    } finally {
      busy(false);
      writing.current = false;
    }
  }
  return (
    <div className={styles.league}>
      {message && (
        <div role="alert">
          {message}{" "}
          <button
            type="button"
            className="btn"
            onClick={() => {
              notice("");
              edited.current = null;
              set(null);
              conflict(false);
              refresh((x) => x + 1);
            }}
          >
            Recargar
          </button>
        </div>
      )}
      {section === "bb-reglas" ? (
        <Rules rules={v?.c.rules} />
      ) : v ? (
        <>
          <div className="flex flex-wrap justify-between gap-2 text-sm text-[var(--muted)]">
            <span>
              {v.locked
                ? "Solo lectura"
                : v.started
                  ? "Liga en curso"
                  : v.games.length
                    ? "Calendario preparado"
                    : "Inscripciones"}{" "}
              · {v.teams.length} equipos
            </span>
            <span aria-live="polite">
              {pending ? "Guardando…" : "Versión " + v.revision}
            </span>
          </div>
          <fieldset
            disabled={pending || stale}
            className="min-w-0 space-y-4"
            onChange={(e) => {
              if ((e.target as HTMLElement).closest("form"))
                edited.current = v.revision;
            }}
          >
            <Panel v={v} send={send} section={section} />
          </fieldset>
        </>
      ) : (
        !message && <p>Cargando liga…</p>
      )}
    </div>
  );
}
function Panel({ v, send, section }: Controls & { section: Section }) {
  const closed = v.games.filter((g) => g.signed.length === 2).length;
  if (section === "bb-equipos") return <Teams v={v} send={send} />;
  if (section === "bb-jornadas") return <Matches v={v} send={send} />;
  if (section === "bb-comisario" && v.manager)
    return (
      <>
        <h2>Comisario</h2>
        <form
          key={v.revision}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void send({
              op: "configurar",
              budget: Number(f.get("budget")),
              rules: String(f.get("rules")),
            });
          }}
        >
          <label>
            Presupuesto inicial en miles de monedas de oro
            <input
              type="number"
              name="budget"
              readOnly={!!v.teams.length}
              defaultValue={v.c.budget}
              min={1}
              max={9999}
              required
            />
          </label>
          <label>
            Bases específicas de la liga
            <textarea name="rules" defaultValue={v.c.rules} maxLength={600} />
          </label>
          {!v.locked && <button className="btn">Guardar configuración</button>}
        </form>
        {!v.locked && !v.started && (
          <div>
            <p>
              {v.games.length
                ? "Al empezar quedarán bloqueadas las plantillas iniciales."
                : "Cada inscrito necesita una cuenta asociada y un equipo. El calendario es de todos contra todos a una vuelta."}
            </p>
            <button
              className="btn btn-accent"
              disabled={
                v.teams.length < 2 ||
                v.participants.some((p) => p.team === null)
              }
              onClick={() => {
                if (
                  confirm(
                    v.games.length
                      ? "¿Iniciar la competición?"
                      : "¿Cerrar las altas y generar el calendario?",
                  )
                )
                  void send({ op: v.games.length ? "iniciar" : "calendario" });
              }}
            >
              {v.games.length ? "Iniciar competición" : "Generar calendario"}
            </button>
          </div>
        )}
      </>
    );
  if (section === "bb-inscripciones" && v.manager)
    return (
      <>
        <h2>Entrenadores</h2>
        <p>Gestiona las altas desde las inscripciones de este evento.</p>
        {v.participants.map((p, i) => (
          <article key={i}>
            {p.name} ·{" "}
            {p.team !== null
              ? v.teams[p.team].name
              : p.linked
                ? "Pendiente de equipo"
                : "Pendiente de vincular cuenta"}
          </article>
        ))}
      </>
    );
  if (section === "bb-estadisticas")
    return (
      <>
        <h2>Estadísticas individuales</h2>
        <p>Solo cuentan actas con dos firmas.</p>
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                {[
                  "Jugador",
                  "Equipo",
                  "TD",
                  "Pases",
                  "Bajas",
                  "MVP",
                  "PE disponibles",
                ].map((n) => (
                  <th key={n}>{n}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...v.stats]
                .sort((a, b) => b.pe - a.pe)
                .map((s) => (
                  <tr key={s.i + "-" + s.j}>
                    <td>{v.teams[s.i].players[s.j].name}</td>
                    <td>{v.teams[s.i].name}</td>
                    <td>{s.TD}</td>
                    <td>{s.Pase}</td>
                    <td>{s.Baja}</td>
                    <td>{s.MVP}</td>
                    <td>{s.pe}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </>
    );
  return (
    <>
      {section === "bb-liga" && (
        <article>
          <h2>{v.name}</h2>
          <p>
            {closed} de {v.games.length} partidos cerrados · Presupuesto inicial{" "}
            {(v.c.budget * 1000).toLocaleString("es-ES")}
          </p>
          {v.canJoin && <p>Abre Equipos para inscribir tu plantilla.</p>}
          {v.mine !== null && (
            <strong>Tu equipo · {v.teams[v.mine].name}</strong>
          )}
          <p className="whitespace-pre-line">{v.c.rules}</p>
        </article>
      )}
      <h2>Tabla de liga</h2>
      {!v.teams.length ? (
        <p>Aún no hay equipos inscritos.</p>
      ) : (
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                {[
                  "Pos.",
                  "Equipo",
                  "PJ",
                  "G",
                  "E",
                  "P",
                  "TD+",
                  "TD−",
                  "Bajas",
                  "Pts",
                ].map((n) => (
                  <th key={n}>{n}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {v.ranking.map((r, i) => (
                <tr key={r.i}>
                  <td>{i + 1}</td>
                  <td>{r.name}</td>
                  <td>{r.pj}</td>
                  <td>{r.w}</td>
                  <td>{r.d}</td>
                  <td>{r.l}</td>
                  <td>{r.f}</td>
                  <td>{r.a}</td>
                  <td>{r.b}</td>
                  <td>
                    <strong>{r.pts}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
