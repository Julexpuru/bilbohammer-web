"use client";
import { useEffect, useRef, useState } from "react";
import type { Choice } from "@/lib/league-submission";
import { previewDestinations } from "./actions";

const style = "rounded-xl border border-white/20 bg-zinc-900 p-2 text-sm";
function Row({
  option: o,
  primary,
  alternate,
}: {
  option: Choice;
  primary: boolean;
  alternate: boolean;
}) {
  const [enabled, enable] = useState(primary);
  const [type, select] = useState(o.types[0]);
  return (
    <section className="space-y-3 rounded-xl border border-white/15 bg-black/20 p-4">
      <label className="flex items-center gap-3 font-semibold">
        {!primary && (
          <input
            type="checkbox"
            name="destination"
            value={o.id}
            checked={enabled}
            onChange={(e) => enable(e.target.checked)}
          />
        )}
        {o.title}
      </label>
      {enabled && (
        <>
          {o.warning && <p className="text-sm text-amber-200">{o.warning}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <label>
              Tipo{" "}
              <select
                name={"type-" + o.id}
                className={style}
                value={type}
                onChange={(e) => select(e.target.value)}
              >
                {o.types.map((t) => (
                  <option key={t} value={t}>
                    {t === "LEAGUE"
                      ? "Liga"
                      : t === "PLAYOFF"
                        ? "Playoff"
                        : "Pachanga"}
                  </option>
                ))}
              </select>
            </label>
            {type === "PLAYOFF" && (
              <label>
                Resultado del primer jugador{" "}
                <select
                  required
                  name={"winner-" + o.id}
                  defaultValue=""
                  className={style}
                >
                  <option value="">Elige vencedor</option>
                  <option value="WIN">Victoria</option>
                  <option value="LOSS">Derrota</option>
                </select>
              </label>
            )}
            {!primary && o.round && (
              <label>
                Ronda{" "}
                <input
                  name={"round-" + o.id}
                  type="number"
                  min={0}
                  className={style + " w-20"}
                />
              </label>
            )}
          </div>
          {o.anarka && type === "PLAYOFF" && (
            <p>
              Desempate de AoS por puntos o diferencial, después tácticas
              completadas y, si persiste, resolución manual. Indica el vencedor
              aunque el WTC sea 10–10.
            </p>
          )}
          {o.paladin && (
            <p className="text-sm text-amber-200">
              Paladín incluye pachangas y solo computa un resultado por pareja y
              día UTC.
            </p>
          )}
          {alternate && (
            <div className="space-y-2">
              <p>
                Este evento requiere otro marcador (
                {o.sum20 ? "suma 20" : "0–100"}). Introduce los puntos en el
                mismo orden.
              </p>
              {["first-", "second-"].map((k, i) => (
                <label key={k}>
                  {i === 0 ? "Jugador" : "Rival"}{" "}
                  <input
                    className={style + " w-24"}
                    type="number"
                    name={k + o.id}
                    min={0}
                    max={o.sum20 ? 20 : 100}
                    required
                  />
                </label>
              ))}
            </div>
          )}
          {!primary && !alternate && (
            <p className="text-sm">
              Se enviará el mismo marcador ({o.sum20 ? "suma 20" : "0–100"}),
              sin las notas privadas.
            </p>
          )}
        </>
      )}
    </section>
  );
}
export default function Destinations({ eventId }: { eventId: string }) {
  const ref = useRef<HTMLFieldSetElement>(null);
  const [choices, set] = useState<Choice[]>([]);
  const [message, show] = useState(
    "Selecciona jugadores y fecha para comprobar las ligas.",
  );
  useEffect(() => {
    const form = ref.current!.form!;
    let version = 0;
    function refresh(e?: Event) {
      if (
        e &&
        ![
          "playerRegistrationId",
          "opponentRegistrationId",
          "playedAt",
        ].includes((e.target as HTMLInputElement).name)
      )
        return;
      const data = new FormData(form);
      const [a, b, d] = [
        "playerRegistrationId",
        "opponentRegistrationId",
        "playedAt",
      ].map((k) => String(data.get(k) ?? ""));
      const n = ++version;
      set([]);
      if (!a || !b || !d || a === b)
        return show("Elige dos jugadores distintos y una fecha.");
      show("Comprobando ligas…");
      previewDestinations(eventId, [a, b], d)
        .then((rows) => {
          if (version !== n) return;
          if (!rows.some((o) => o.id === eventId))
            return show("No se han podido identificar ambas inscripciones.");
          set(rows);
          show("");
        })
        .catch(() =>
          show("No se pudieron comprobar las ligas. Revisa la selección."),
        );
    }
    refresh();
    form.addEventListener("change", refresh);
    return () => {
      version++;
      form.removeEventListener("change", refresh);
    };
  }, [eventId]);
  return (
    <fieldset ref={ref} className="space-y-3" aria-live="polite">
      <legend className="font-semibold">Enviar resultado a</legend>
      {message && (
        <label>
          {message}{" "}
          <select className={style} required defaultValue="">
            <option value="">Pendiente</option>
          </select>
        </label>
      )}
      {choices.map((o) => (
        <Row
          key={o.id}
          option={o}
          primary={o.id === eventId}
          alternate={o.sum20 !== choices[0].sum20}
        />
      ))}
    </fieldset>
  );
}
