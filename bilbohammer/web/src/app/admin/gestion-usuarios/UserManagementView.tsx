"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ChevronIcon } from "@/components/ui/ChevronIcon";
import type { Person } from "./table-config";
import { Directory } from "./Directory";

type InviteResult = {
  status: "created" | "pending" | string;
  url: string;
  email: string;
  message?: string | null;
};

const ROLE_OPTIONS = ["AMIGO", "REDACTOR", "ADMIN"] as const;
function parseRoles(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((role) => role.trim())
    .filter((role) => role.length > 0);
}

const NEW_USER_TEMP_PASSWORD = "NuevoSocio";

type NewUserFormState = {
  name: string;
  nick: string;
  email: string;
  roles: string;
  etiquetas: string;
  isActive: boolean;
  descripcion: string;
};

function createEmptyNewUserForm(): NewUserFormState {
  return {
    name: "",
    nick: "",
    email: "",
    roles: "AMIGO",
    etiquetas: "",
    isActive: true,
    descripcion: "",
  };
}

function RolesDropdown({ value, onChange }: { value: string | undefined; onChange: (next: string) => void }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const roles = useMemo(() => parseRoles(value).sort(), [value]);
  const rolesSet = useMemo(() => new Set(roles), [roles]);

  useEffect(() => {
    if (!open) return;
    function handleClick(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const toggleRole = (role: string) => {
    const next = new Set(rolesSet);
    if (next.has(role)) next.delete(role);
    else next.add(role);
    onChange(Array.from(next).sort().join(", "));
  };

  const count = roles.length;
  const label = count === 0 ? "Sin roles" : count === 1 ? roles[0] : `${count} roles`;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        className="inline-flex items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--card)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em]"
        onClick={() => setOpen((prev) => !prev)}
      >
        {label}
        <ChevronIcon open={open} />
      </button>
      {open && (
        <div className="absolute left-0 z-10 mt-2 w-48 rounded-xl border border-[var(--hairline)] bg-[var(--card)] p-3 shadow-xl">
          <div className="space-y-2 text-sm text-[var(--text)]">
            {ROLE_OPTIONS.map((role) => (
              <label key={role} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={rolesSet.has(role)} disabled={role === "AMIGO"}
                  onChange={() => toggleRole(role)}
                  className="h-4 w-4 rounded border-[var(--hairline)] bg-[var(--card-muted)]"
                />
                <span>{role}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function FriendRegistrationLink() {
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState("");
  const url = new URL("/register", window.location.origin).href;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Enlace copiado.");
    } catch {
      input.current?.focus();
      input.current?.select();
      setStatus("Copia manualmente el enlace seleccionado.");
    }
  }

  return (
    <section className="space-y-2 rounded-xl border border-[var(--hairline)] bg-[var(--card-muted)] p-4">
      <h3 className="font-semibold">Amigo · Registro público</h3>
      <p className="text-sm text-[var(--muted)]">
        Comparte este enlace con quien quieras. Crea una cuenta de amigo sin número ni permisos de socio.
      </p>
      <input ref={input} aria-label="Enlace de registro para amigos" readOnly value={url}
        onFocus={event => event.target.select()}
        className="w-full rounded-xl border border-[var(--hairline)] bg-[var(--card)] px-3 py-2 text-sm" />
      <button type="button" className="btn btn-accent w-full" onClick={copy}>Copiar enlace de registro</button>
      <p role="status" className="text-sm">{status}</p>
    </section>
  );
}

export function UserManagementView({ initialRows }: { initialRows: Person[] }) {
  const [newUserOpen, setNewUserOpen] = useState(false);
  const [newUserForm, setNewUserForm] = useState<NewUserFormState>(createEmptyNewUserForm());
  const [newUserLoading, setNewUserLoading] = useState(false);
  const [newUserError, setNewUserError] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteResult, setInviteResult] = useState<InviteResult | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteCopied, setInviteCopied] = useState(false);
  const handleOpenNewUser = useCallback(() => {
    setNewUserOpen(true);
    setNewUserForm(createEmptyNewUserForm());
    setNewUserError(null);
    setNewUserLoading(false);
  }, []);

  const handleCloseNewUser = useCallback(() => {
    setNewUserOpen(false);
    setNewUserLoading(false);
    setNewUserError(null);
  }, []);

  const handleNewUserFormChange = useCallback((patch: Partial<NewUserFormState>) => {
    setNewUserForm((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleCreateUser = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (newUserLoading) return;
      if (!newUserForm.email.trim()) {
        setNewUserError("El email es obligatorio.");
        return;
      }

      setNewUserError(null);
      setNewUserLoading(true);
      try {
        const response = await fetch("/api/admin/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: newUserForm.name,
            nick: newUserForm.nick,
            email: newUserForm.email,
            roles: newUserForm.roles,
            etiquetas: newUserForm.etiquetas,
            isActive: newUserForm.isActive,
            descripcion: newUserForm.descripcion,
          }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok || !data?.row) {
          const message = typeof data?.error === "string" ? data.error : "No se pudo crear el usuario.";
          throw new Error(message);
        }
        window.location.assign("/admin/gestion-usuarios/" + data.row.id);
        setNewUserOpen(false);
        setNewUserForm(createEmptyNewUserForm());
      } catch (error) {
        console.error("[gestion-usuarios] create-user", error);
        setNewUserError(error instanceof Error ? error.message : "No se pudo crear el usuario.");
      } finally {
        setNewUserLoading(false);
      }
    },
    [newUserForm, newUserLoading],
  );

  const handleOpenInvite = useCallback(() => {
    setInviteOpen(true);
    setInviteEmail("");
    setInviteResult(null);
    setInviteError(null);
    setInviteCopied(false);
    setInviteLoading(false);
  }, []);

  const handleCloseInvite = useCallback(() => {
    setInviteOpen(false);
    setInviteLoading(false);
    setInviteCopied(false);
  }, []);

  const handleInviteSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const targetEmail = inviteEmail.trim();
      if (!targetEmail) {
        setInviteError("Introduce un correo válido.");
        return;
      }
      setInviteLoading(true);
      setInviteError(null);
      setInviteResult(null);

      try {
        const response = await fetch("/api/admin/user-invitations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: targetEmail }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok || !data) {
          const message =
            typeof data?.error === "string" ? data.error : "No se pudo crear el enlace.";
          throw new Error(message);
        }

        const inviteInfo = (data.invite ?? {}) as Record<string, unknown>;
        const inviteUrlRaw =
          typeof inviteInfo.url === "string"
            ? inviteInfo.url
            : typeof data.inviteUrl === "string"
            ? data.inviteUrl
            : "";
        if (!inviteUrlRaw) {
          throw new Error("El servidor no devolvió la URL de invitación.");
        }

        setInviteResult({
          status: String(data.status ?? "created"),
          url: inviteUrlRaw,
          email: typeof inviteInfo.email === "string" ? inviteInfo.email : targetEmail,
          message: typeof data.message === "string" ? data.message : null,
        });
      } catch (error) {
        setInviteError(error instanceof Error ? error.message : "No se pudo crear el enlace.");
      } finally {
        setInviteLoading(false);
      }
    },
    [inviteEmail],
  );

  const handleCopyInvite = useCallback(async () => {
    if (!inviteResult?.url) return;
    try {
      if (typeof navigator === "undefined" || !navigator.clipboard) {
        throw new Error("Clipboard API no disponible");
      }
      await navigator.clipboard.writeText(inviteResult.url);
      setInviteCopied(true);
      setTimeout(() => setInviteCopied(false), 2000);
    } catch {
      setInviteError("No se pudo copiar el enlace. Cópialo manualmente.");
    }
  }, [inviteResult]);

  const handleInviteReset = useCallback(() => {
    setInviteResult(null);
    setInviteEmail("");
    setInviteError(null);
    setInviteCopied(false);
  }, []);

  return <>
    <Directory rows={initialRows} actions={<>
      <button type="button" className="btn" onClick={handleOpenNewUser}>+ Nuevo usuario</button>
      <button type="button" className="btn" onClick={handleOpenInvite}>Invitar</button>
    </>} />
      {newUserOpen && (
        <div
          className="fixed inset-0 z-[999] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
          onClick={handleCloseNewUser}
        >
          <div
            className="max-h-[90dvh] overflow-y-auto w-full max-w-3xl rounded-3xl border border-[var(--hairline)] bg-[var(--card)] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-center justify-between border-b border-[var(--hairline)] px-6 py-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-[var(--muted)]">Alta manual</p>
                <h2 className="text-lg font-semibold text-[var(--text)]">Crear nuevo usuario</h2>
              </div>
              <button type="button" className="btn" onClick={handleCloseNewUser}>
                Cerrar
              </button>
            </header>
            <form onSubmit={handleCreateUser} className="space-y-5 px-6 py-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-[var(--text)]">Nombre completo</label>
                  <input
                    type="text"
                    value={newUserForm.name}
                    onChange={(event) => handleNewUserFormChange({ name: event.target.value })}
                    className="w-full rounded-xl border border-[var(--hairline)] bg-transparent px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-[var(--text)]">Nick</label>
                  <input
                    type="text"
                    value={newUserForm.nick}
                    onChange={(event) => handleNewUserFormChange({ nick: event.target.value })}
                    className="w-full rounded-xl border border-[var(--hairline)] bg-transparent px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <label className="text-sm font-semibold text-[var(--text)]">Email</label>
                  <input
                    type="email"
                    required
                    value={newUserForm.email}
                    onChange={(event) => handleNewUserFormChange({ email: event.target.value })}
                    className="w-full rounded-xl border border-[var(--hairline)] bg-transparent px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none"
                    placeholder="persona@email.com"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-[var(--text)]">Roles</label>
                  <RolesDropdown value={newUserForm.roles} onChange={(value) => handleNewUserFormChange({ roles: value })} />
                  <p className="text-xs text-[var(--muted)]">Para incorporar al censo utiliza «Alta de socio».</p>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-[var(--text)]">Etiquetas</label>
                  <input
                    type="text"
                    value={newUserForm.etiquetas}
                    onChange={(event) => handleNewUserFormChange({ etiquetas: event.target.value })}
                    className="w-full rounded-xl border border-[var(--hairline)] bg-transparent px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none"
                    placeholder="pago, llaves, liga"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--hairline)] bg-[var(--card-muted)] px-4 py-3">
                <span className="text-sm font-semibold text-[var(--text)]">Estado</span>
                <label className="inline-flex items-center gap-2 text-sm text-[var(--muted)]">
                  <input
                    type="checkbox"
                    checked={newUserForm.isActive}
                    onChange={(event) => handleNewUserFormChange({ isActive: event.target.checked })}
                    className="h-4 w-4 rounded border-[var(--hairline)] bg-[var(--card)]"
                  />
                  {newUserForm.isActive ? "Activo" : "Inactivo"}
                </label>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-[var(--text)]">Descripción pública</label>
                <textarea
                  rows={3}
                  value={newUserForm.descripcion}
                  onChange={(event) => handleNewUserFormChange({ descripcion: event.target.value })}
                  className="w-full rounded-xl border border-[var(--hairline)] bg-transparent px-3 py-2 text-sm focus:border-[var(--accent)] focus:outline-none"
                  placeholder="Texto visible en el perfil de la comunidad."
                />
              </div>

              <div className="rounded-xl border border-dashed border-[var(--hairline)] bg-[var(--card-muted)] px-4 py-3 text-sm text-[var(--muted)]">
                La cuenta se creará con la contraseña temporal{" "}
                <span className="font-semibold text-[var(--text)]">{NEW_USER_TEMP_PASSWORD}</span>. El sistema la
                hasheará automáticamente y podrás solicitar al socio que la cambie tras el primer acceso.
              </div>

              {newUserError && <p className="text-sm text-red-400">{newUserError}</p>}

              <div className="flex justify-end gap-3">
                <button type="button" className="btn" onClick={handleCloseNewUser}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-accent" disabled={newUserLoading}>
                  {newUserLoading ? "Creando..." : "Crear usuario"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {inviteOpen && (
        <div
          className="fixed inset-0 z-[998] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm"
          onClick={handleCloseInvite}
        >
          <div
            className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--hairline)] bg-[var(--card)] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-center justify-between border-b border-[var(--hairline)] px-6 py-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-[var(--muted)]">Invitaciones</p>
                <h2 className="text-lg font-semibold text-[var(--text)]">{inviteResult ? "Invitación de socio" : "Invitar a Bilbohammer"}</h2>
              </div>
              <button type="button" className="btn" onClick={handleCloseInvite}>
                Cerrar
              </button>
            </header>
            <div className="space-y-4 px-6 py-5">
              {!inviteResult && <FriendRegistrationLink />}
              {inviteResult ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[var(--hairline)] bg-[var(--card-muted)] p-4">
                    <p className="text-sm font-semibold text-[var(--text)]">
                      {inviteResult.status === "pending" ? "Formulario pendiente" : "Enlace listo"}
                    </p>
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      {inviteResult.message ??
                        (inviteResult.status === "pending"
                          ? "Ese correo ya tenía un formulario sin usar. Reutiliza el mismo enlace."
                          : "Comparte este enlace con la persona invitada. Deja de funcionar en cuanto complete el registro.")}
                    </p>
                    <p className="mt-2 text-xs text-[var(--muted)]">
                      Correo vinculado: <span className="font-semibold text-[var(--text)]">{inviteResult.email}</span>
                    </p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs uppercase text-[var(--muted)]">Enlace de registro</label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        readOnly
                        value={inviteResult.url}
                        className="flex-1 rounded-xl border border-[var(--hairline)] bg-[var(--card)] px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        className="btn btn-accent whitespace-nowrap"
                        onClick={handleCopyInvite}
                      >
                        {inviteCopied ? "Copiado" : "Copiar"}
                      </button>
                    </div>
                    <p className="text-xs text-[var(--muted)]">
                      Si el navegador no permite copiar automáticamente, selecciona y copia el enlace manualmente.
                    </p>
                  </div>
                  {inviteError && <p className="text-sm text-red-400">{inviteError}</p>}
                  <div className="flex flex-wrap justify-between gap-3">
                    <button type="button" className="btn" onClick={handleInviteReset}>
                      Generar nuevo enlace
                    </button>
                    <button type="button" className="btn btn-accent" onClick={handleCloseInvite}>
                      Listo
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleInviteSubmit} className="space-y-4">
                  <h3 className="font-semibold">Socio · Invitación vinculada al correo</h3>
                  <div className="space-y-2">
                    <label htmlFor="invite-email" className="text-sm font-semibold text-[var(--text)]">Correo del invitado</label>
                    <input
                      type="email"
                      required
                      id="invite-email"
                      value={inviteEmail}
                      onChange={(event) => setInviteEmail(event.target.value)}
                      className="w-full rounded-xl border border-[var(--hairline)] bg-transparent px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                      placeholder="persona@email.com"
                      disabled={inviteLoading}
                    />
                    <p className="text-xs text-[var(--muted)]">
                      Enlace de un solo uso. Compártelo en privado. Tras el registro, completa el alta en la ficha para asignar el número.
                    </p>
                  </div>
                  {inviteError && <p className="text-sm text-red-400">{inviteError}</p>}
                  <div className="flex justify-end gap-3">
                    <button type="button" className="btn" onClick={handleCloseInvite}>
                      Cancelar
                    </button>
                    <button type="submit" className="btn btn-accent" disabled={inviteLoading}>
                      {inviteLoading ? "Generando..." : "Generar enlace"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

  </>;
}
