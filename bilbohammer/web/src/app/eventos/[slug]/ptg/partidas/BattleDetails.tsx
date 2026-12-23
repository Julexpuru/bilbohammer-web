"use client";

import { useRef, type ReactNode } from "react";

export default function BattleDetails({ label, title, className, children }: {
  label: ReactNode; title: string; className: string; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return <>
    <button className={className} aria-haspopup="dialog" onClick={() => ref.current?.showModal()}>{label}</button>
    <dialog ref={ref} aria-label={title} className="m-auto max-h-[85dvh] w-[min(90vw,36rem)] overflow-y-auto rounded-2xl border border-white/20 bg-slate-950 p-5 text-left text-white backdrop:bg-black/70">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h3 className="font-semibold">{title}</h3>
        <button className="rounded-full border border-white/25 px-3 py-1" onClick={() => ref.current?.close()}>Cerrar</button>
      </div>
      {children}
    </dialog>
  </>;
}
