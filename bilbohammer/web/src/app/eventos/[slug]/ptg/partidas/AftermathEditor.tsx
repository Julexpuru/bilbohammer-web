"use client";

import Wounds from "./Wounds";
import PathChoice from "../PathChoice";
import { Dice } from "./Dice";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ptgOptions, wildsUrl } from "@/lib/events/ptg-catalog";
import { planIndex as findPlanIndex } from "@/lib/events/ptg-map";
import { calculateGlory, checkSequence, conditions, expansions, laureates, netGlory, unitResult, type Aftermath, type UnitRecord } from "@/lib/events/ptg-aftermath";
import { savePostBattle } from "../actions";
import { button, card, input, Sections } from "../RosterFields";

const steps = ["Recompensas", "1. Gloria", "2. Renombre", "3. Gestión", "4. Heridas"] as const;
const rewardOptions = ["Habilidad para la próxima partida", "Mejora", "Hechizo o plegaria", "Segundo laureado", "Curación", "Gloria", "Mejora de Ghyran", "Otra"];
const rewardsByPlan = [
  "Mejora, hechizo o plegaria", "Mejora, hechizo o plegaria", "Hechizo o plegaria",
  "Segundo laureado", "Hechizo o plegaria", "Curar 1D3 + 3 heridas a una unidad que participó",
  "10D6 PG adicionales", "Mejora, hechizo o plegaria", "Mejora, hechizo o plegaria",
  "Retirar una cicatriz si lo autoriza la organización", "Mejora del regimiento o Lugar de Ghyran",
  "Curación final de 1D6 por unidad. Consulta con la organización la retirada de una cicatriz",
];

function NumberField({ label, value, set, max = 100000, disabled }: {
  label: string; value: number | null; set: (n: number) => void; max?: number; disabled?: boolean;
}) {
  return <label className="block min-w-0 text-sm">{label}
    <input type="number" min={0} max={max} inputMode="numeric" className={input} disabled={disabled}
      value={value ?? ""} onChange={e => set(Number(e.target.value))} />
  </label>;
}

type Props = {
  initial: Aftermath; balance: number; revision: string; confirmed: boolean; eventId: string;
  registrationId: string; battleId: string; status: string; faction: string; plan: string;
  victory: "none" | "major" | "minor"; points: number | null;
};

export default function AftermathEditor(props: Props) {
  const { eventId, battleId, registrationId, status, points, victory } = props;
  const [data, setData] = useState(props.initial);
  const favoured = laureates(data);
  const [confirmed, setConfirmed] = useState(props.confirmed);
  const [revision, setRevision] = useState(props.revision);
  const [step, select] = useState<typeof steps[number]>(steps[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) alert.current?.scrollIntoView({ block: "center" });
  }, [error]);
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const router = useRouter();
  const options = ptgOptions(props.faction);
  const totals = calculateGlory(data, victory);
  const planIndex = findPlanIndex(props.plan);
  const recommended = rewardsByPlan[planIndex];
  const heroes = data.units.filter(u => u.role !== "UNIT");
  const change = (patch: Partial<Aftermath>) => {
    setData(prev => ({ ...prev, ...patch }));
    setDirty(true);
    setNotice("Cambios sin guardar");
    setError("");
  };
  const update = (u: UnitRecord, patch: Partial<UnitRecord>) =>
    change({ units: data.units.map(v => v.id === u.id ? { ...u, ...patch } : v) });
  const notes = (key: "rewards" | "glory" | "renown" | "management" | "injuries", label: string) =>
    <label className="block text-sm">{label}<textarea className={input} rows={3} maxLength={5000} value={data[key]} onChange={e => change({ [key]: e.target.value })} /></label>;
  const choice = (key: "promotion" | "replacement" | "enhancements" | "purchase" | "choice", label: string, values: string[]) =>
    <label className="block text-sm">{label}
      <input className={input} maxLength={200} value={data[key]} list={key} onChange={e => change({ [key]: e.target.value })} />
      <datalist id={key}>{values.map((v, i) => <option key={i} value={v} />)}</datalist>
    </label>;

  async function save(confirm: boolean) {
    setError(""); setNotice("");
    if (confirm) {
      const problem = checkSequence(data);
      if (problem) {
        if (problem.startsWith("Renombre")) select(steps[2]);
        if (problem.startsWith("Heridas")) select(steps[4]);
        return setError(problem);
      }
    }
    const form = new FormData();
    for (const [k, v] of Object.entries({ eventId, battleId, registrationId, revision, action: confirm ? "confirm" : "draft", data: JSON.stringify(data) })) form.set(k, v);
    setBusy(true);
    try {
      const result = await savePostBattle(form);
      if ("revision" in result) {
        setRevision(result.revision);
        setConfirmed(confirm);
        setDirty(false);
        setNotice(result.applied ? "Consecuencias aplicadas al roster." : confirm ? "Secuencia lista para la aprobación." : "Borrador guardado sin modificar la gloria.");
        router.refresh();
      } else setError(result.error);
    } catch { setError("No se pudo guardar. Conserva los cambios e inténtalo de nuevo."); }
    finally { setBusy(false); }
  }

  return <fieldset disabled={busy || status === "REJECTED"} className="min-w-0 space-y-4">
    <p className="text-sm text-[var(--muted)]">Registra las tiradas hechas en mesa. Se actualizarán la gloria, el renombre y las heridas de las unidades del roster. Los cambios de sendero, altas y retiradas se hacen a mano.</p>
    <Sections labels={steps} active={step} select={select} />
    {error && <p ref={alert} role="alert" className="rounded-xl border border-red-400/40 bg-red-950/30 p-3 text-red-200">{error}</p>}
    {step === steps[0] && <section className={card}>
      <h2 className="text-xl font-semibold">Recompensa acordada con el rival</h2>
      <p className="text-sm">Comprueba la condición de victoria del plan y quién elige antes de continuar.</p>
      {recommended && <p className="text-sm text-sky-200">Opciones orientativas del plan · {planIndex !== 11 && "Habilidad para la próxima partida / "}{recommended}</p>}
      <label className="block text-sm">Recompensa
        <select className={input} value={data.rewardType} onChange={e => change({ rewardType: e.target.value })}>
          <option value="">Sin recompensa</option>
          {rewardOptions.map(v => <option key={v}>{v}</option>)}
        </select>
      </label>
      {choice("choice", "Elección o referencia de facción", data.rewardType === "Mejora" ? options.improvements
        : data.rewardType === "Hechizo o plegaria" ? [...options.spells, ...options.prayers]
        : [...options.improvements, ...options.spells, ...options.prayers, ...options.manifestations])}
      {data.rewardType === "Gloria" && <p className="text-sm">Anota el resultado de la tirada en «PG adicionales» en el paso de gloria.</p>}
      {notes("rewards", "Efecto, unidad y duración de la recompensa")}
    </section>}
    {step === steps[1] && <section className={card}>
      <h2 className="text-xl font-semibold">Gloria ganada</h2>
      <label className="block text-sm">Modo de registro
        <select className={input} value={data.mode} onChange={e => change({ mode: e.target.value as Aftermath["mode"] })}>
          <option value="manual">Registrar lo resuelto en mesa</option>
          <option value="assisted">Calcular según las bases</option>
        </select>
      </label>
      {data.mode === "manual" ? <NumberField label="Gloria de la batalla, incluido el pintado" value={data.manual} set={manual => change({ manual })} />
      : <>
        <p>{{ major: "Victoria mayor", minor: "Victoria menor", none: "Sin victoria" }[victory]}</p>
        <NumberField label="Puntos del rival" value={points ?? data.opponentPoints} disabled={points != null} set={opponentPoints => change({ opponentPoints })} />
        <label className="block"><input type="checkbox" checked={data.alive} onChange={e => change({ alive: e.target.checked })} /> El general sobrevivió</label>
        <label className="block"><input type="checkbox" checked={data.painted} onChange={e => change({ painted: e.target.checked })} /> Nueva unidad pintada o ejército completo pintado (+20 PG)</label>
      </>}
      <NumberField label="PG adicionales por recompensas u otras bonificaciones" value={data.bonus} set={bonus => change({ bonus })} />
      {notes("glory", "Detalles de la gloria y bonificaciones")}
    </section>}
    {step === steps[2] && <section className={card}>
      <h2 className="text-xl font-semibold">Renombre por unidad</h2>
      <p className="text-sm">Marca las unidades que participaron. Elige una laureada distinta del general y anota su D6. Si una recompensa lo permite, elige una segunda.</p>
      <p aria-live="polite" className={favoured.selected.length > favoured.limit ? "text-red-300" : "text-sm"}>
        Laureadas · {favoured.selected.length} de {favoured.limit} {favoured.names && " · " + favoured.names}
        {favoured.selected.length > favoured.limit && " · Elige «Sin tirada» en las unidades sobrantes."}
      </p>
      {!data.units.length && <p>Sin unidades guardadas al iniciar la secuencia. Puedes anotar el resultado en el campo inferior.</p>}
      {data.units.map(u => {
        const result = unitResult(u, data);
        return <details key={u.id} className={card}>
          <summary className="cursor-pointer">{u.name} · {conditions[u.condition]} · +{result.gain} PR · {result.rank}{u.favoured > 0 && " · Laureada"}</summary>
          <label className="block text-sm">Participación
            <select className={input} value={u.condition} onChange={e => update(u, {
              condition: e.target.value as UnitRecord["condition"], survival: 0, injuries: 0, rest: 0, favoured: 0, bonus: 0, contamination: false,
            })}>{Object.entries(conditions).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
          {u.condition === "survived" && <Dice label="Supervivencia" sides={3} value={u.survival} set={survival => update(u, { survival })} />}
          {u.condition === "destroyed" && <p>Unidad eliminada · +1 PR</p>}
          {["survived", "destroyed"].includes(u.condition) && <>
            {u.role !== "GENERAL" && <Dice label="Guerreros laureados" sides={6} value={u.favoured} set={favoured => update(u, { favoured })} />}
            <NumberField label="PR por purificación y otros bonos" value={u.bonus} set={bonus => update(u, { bonus })} />
          </>}
          <p>{u.renown} → {u.renown + result.gain} PR · {result.rank}</p>
          <PathChoice label="Sendero o habilidad elegida" options={options.paths} value={u.advancement} onChange={advancement => update(u, { advancement })} />
        </details>;
      })}
      {notes("renown", "Rangos, habilidades y resultados adicionales")}
    </section>}
    {step === steps[3] && <section className={card}>
      <h2 className="text-xl font-semibold">Gestión del ejército</h2>
      {choice("promotion", "Héroe ascendido a líder de regimiento", heroes.map(u => u.name))}
      <label className="block text-sm">Expansión · una por batalla
        <select className={input} value={data.expansion} onChange={e => change({ expansion: e.target.value as Aftermath["expansion"], purchase: "", cost: 0 })}>
          {Object.entries(expansions).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
      </label>
      {data.expansion !== "none" && <>
        {choice("purchase", "Adquisición", data.expansion === "reinforce" ? data.units.map(u => u.name) : [])}
        <NumberField label="Coste en PG según el valor en puntos" value={data.cost} set={cost => change({ cost })} />
      </>}
      <details className="space-y-2"><summary className="cursor-pointer">Retiradas · recuperar la mitad del coste</summary>
        {data.units.map(u => <label key={u.id} className="block text-sm"><input type="checkbox" checked={u.retire} onChange={e => update(u, { retire: e.target.checked })} /> {u.name} (+{u.points / 2} PG)</label>)}
        <NumberField label="Otros reintegros acordados en mesa (sin repetir los anteriores)" value={data.refund} set={refund => change({ refund })} />
      </details>
      {choice("enhancements", "Mejoras transferidas o retiradas", options.improvements)}
      {choice("replacement", "Nuevo general, si cambia", heroes.filter(u => u.role !== "GENERAL").map(u => u.name))}
      {data.replacement && <Dice label="Heridas del antiguo general" sides={3} value={data.generalWounds} set={generalWounds => change({ generalWounds })} />}
      <PathChoice label="Cambio de sendero (baja un rango)" options={options.paths} value={data.pathChange} onChange={pathChange => change({ pathChange })} />
      <p className="text-sm text-[var(--muted)]">Al cambiar de sendero, ajusta el renombre al mínimo del nuevo rango y vuelve a elegir las habilidades correspondientes.</p>
      {notes("management", "Unidades afectadas, habilidades y otros cambios")}
    </section>}
    {step === steps[4] && <Wounds data={data} heroes={heroes} update={update} change={change}>
      {notes("injuries", "Heridas, cicatrices y curaciones resueltas en mesa")}
    </Wounds>}
    <div className="flex flex-wrap gap-3">
      <button type="button" className={button} disabled={step === steps[0]} onClick={() => select(steps[steps.indexOf(step) - 1])}>Anterior</button>
      {step !== steps[4] && <button type="button" className={button} onClick={() => select(steps[steps.indexOf(step) + 1])}>Siguiente</button>}
      <a className="self-center text-sm underline" href={wildsUrl + "#The-Aftermath-Sequence"} target="_blank" rel="noreferrer">Reglas de campaña</a>
      {options.url && <a className="self-center text-sm underline" href={options.url + "#PATH-TO-GLORY"} target="_blank" rel="noreferrer">Reglas de facción</a>}
    </div>
    <p className="text-sm">Saldo anterior {props.balance} PG · Ganados {totals.earned} · Recuperados {totals.refund} · Gastados {totals.spent} · <strong>Saldo previsto {props.balance + netGlory(totals)} PG</strong></p>
    {props.balance + netGlory(totals) < 0 && <p className="text-amber-200">Faltan {-props.balance - netGlory(totals)} PG para este gasto. Solo cuentan las partidas anteriores aprobadas con consecuencias confirmadas. A igual fecha se usa la hora de registro.</p>}
    {status === "PENDING" && <p className="text-amber-200">{confirmed ? "Secuencia lista." : "Puedes dejar la secuencia lista."} Se aplicará cuando la organización apruebe la partida.</p>}
    <p className="text-sm text-[var(--muted)]">Quienes puedan ver el evento podrán consultar las consecuencias confirmadas. Los borradores solo los veis tú y la organización.</p>
    {notice && <p role="status">{notice}</p>}
    <div className="flex flex-wrap gap-3">
      {(!confirmed || status === "PENDING") && status !== "REJECTED" && <button type="button" className={button} onClick={() => save(false)}>{confirmed ? "Volver a borrador" : "Guardar borrador"}</button>}
      {status !== "REJECTED" && <button type="button" disabled={confirmed && !dirty} className={button + " bg-emerald-700"} onClick={() => {
        if (window.confirm("¿Confirmar las consecuencias? Saldo previsto tras esta partida de " + (props.balance + netGlory(totals)) + " PG. Revisa antes si ya lo anotaste a mano.")) void save(true);
      }}>
        {confirmed ? "Guardar corrección" : status === "PENDING" ? "Dejar lista para aprobación" : "Confirmar consecuencias"}
      </button>}
    </div>
  </fieldset>;
}
