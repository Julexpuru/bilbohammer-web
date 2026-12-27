"use client";

import { useState } from "react";
import { input } from "./RosterFields";

export default function PathChoice({ label, value, options, onChange }: {
  label: string; value: string; options: string[]; onChange: (value: string) => void;
}) {
  const [custom, setCustom] = useState(false);
  const other = custom || (!!value && !options.includes(value));
  return <div className="min-w-0 space-y-2 text-sm">
    <label className="block">{label}
      <select className={input} value={other ? "__other" : value} onChange={event => {
        const next = event.target.value;
        setCustom(next === "__other");
        onChange(next === "__other" ? "" : next);
      }}>
        <option value="">Sin especificar</option>
        {options.map(path => <option key={path}>{path}</option>)}
        <option value="__other">Otro</option>
      </select>
    </label>
    {other && <label className="block">Especifica el sendero o la habilidad
      <input className={input} value={value} maxLength={200} onChange={e => onChange(e.target.value)} />
    </label>}
  </div>;
}
