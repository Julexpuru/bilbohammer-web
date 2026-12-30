"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

export default function ActivatePage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = form.get("password");
    if (password !== form.get("repeat")) return setError("Las contraseñas no coinciden.");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/activate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: window.location.hash.slice(1), password }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "No se pudo activar la cuenta.");
      window.history.replaceState(null, "", window.location.pathname);
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="card mx-auto my-10 max-w-md space-y-4 p-6">
    <h1 className="text-2xl font-bold">{done ? "Contraseña guardada" : "Activa tu cuenta"}</h1>
    {done ? <Link className="btn btn-accent" href="/login">Iniciar sesión</Link> :
      <form className="space-y-4" onSubmit={submit}>
        <p>Elige una contraseña de al menos 12 caracteres para acceder con tu correo.</p>
        {["password", "repeat"].map(name => <label key={name} className="block">
          {name === "password" ? "Nueva contraseña" : "Repite la contraseña"}
          <input className="mt-1 w-full rounded border bg-transparent p-2" required type="password" autoComplete="new-password" name={name} minLength={12} />
        </label>)}
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="btn btn-accent" disabled={busy}>Guardar contraseña</button>
      </form>}
  </section>;
}
