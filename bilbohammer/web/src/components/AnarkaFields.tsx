type Props = {
  directWtc?: boolean;
  firstPainted?: boolean;
  secondPainted?: boolean;
};

export default function AnarkaFields({ directWtc, firstPainted, secondPainted }: Props) {
  return (
    <fieldset className="space-y-3 rounded-2xl border border-sky-300/20 bg-sky-500/10 p-4 text-sm text-sky-100">
      <legend className="px-1 font-semibold">AoS Anarka 26/27</legend>
      <p>La clasificación suma puntos WTC por diferencial. El resultado se calcula automáticamente.
        Introduce los puntos GW de ambos jugadores o el reparto WTC ya calculado. Por ejemplo, 90–75 en GW da 12–8 WTC.</p>
      <label className="block">
        Formato del marcador
        <select name="scoreFormat" defaultValue={directWtc ? "wtc" : "vp"}
          className="mt-1 block w-full rounded-xl border border-white/20 bg-slate-950 p-3 text-white">
          <option value="vp">Puntos GW / VP (0–100 por jugador)</option>
          <option value="wtc">WTC ya calculado (ambos deben sumar 20)</option>
        </select>
      </label>
      <div className="flex flex-wrap gap-4">
        <label><input type="checkbox" name="firstPainted" defaultChecked={firstPainted} /> Jugador 1 · Todo pintado</label>
        <label><input type="checkbox" name="secondPainted" defaultChecked={secondPainted} /> Rival · Todo pintado</label>
      </div>
    </fieldset>
  );
}
