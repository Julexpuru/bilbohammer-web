import type { Person } from "./table-config";

export const base = "/admin/gestion-usuarios";
export const title = (p: Person) => [p.firstName, p.lastName].filter(Boolean).join(" ") || p.name || p.nick || p.email;
export const numbered = (p: Person) => !p.system && !!p.memberNumber;
export const role = (p: Person, key: string) => p.roles.split(", ").includes(key);
export const canActivate = (p: Person) => numbered(p) && p.isActive && !p.local && role(p, "SOCIO");
export const method = (p: Person) => p.google ? (p.local ? "Google y contraseña" : "Google · sin clave local") : p.local ? "Contraseña" : "Sin método configurado";
export const metrics = {
  "Socios": numbered,
  "Cuentas web": () => true,
  "Sin contraseña local": (p: Person) => numbered(p) && !p.local,
  "Desactivadas": (p: Person) => !p.isActive,
};
export const quick = {
  "Cuentas web": metrics["Cuentas web"], Socios: numbered, Amigos: (p: Person) => role(p, "AMIGO"), Junta: (p: Person) => role(p, "JUNTA"),
  "Antiguos socios": (p: Person) => p.former,
  "Con llaves": (p: Person) => p.keys.some(k => k.state === "held" || k.state === "due"),
  "Por devolver": (p: Person) => p.keys.some(k => k.state === "due"),
  "Requiere revisión": (p: Person) => !!p.issue,
  "Sin contraseña local": metrics["Sin contraseña local"], Desactivadas: metrics.Desactivadas,
};
export const filters = {
  Censo: ["Con número", "Sin número", "Sin ficha"],
  Rol: ["SOCIO", "AMIGO", "REDACTOR", "JUNTA", "ADMIN"],
  Estado: ["Activa", "Desactivada"],
  Acceso: ["Google", "Contraseña", "Ambos", "Ninguno"],
  Contacto: ["Mismo correo", "Distintos"],
  Actividad: ["Con conexión", "Sin conexión registrada"],
};
export const initial = {
  q: "", scope: "Cuentas web" as keyof typeof quick, sort: "Número", desc: false, page: 1, size: 25,
  filters: {} as Record<string, string>,
};
const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export function results(rows: Person[], state: typeof initial) {
  const q = normalize(state.q.trim());
  const parts = q.split(/\s+/);
  const f = state.filters;
  const list = rows.filter(p => {
    if (!quick[state.scope](p) || f.Rol && !role(p, f.Rol)) return false;
    if (f.Censo && !(f.Censo === "Sin ficha" ? !p.hasRecord : numbered(p) === (f.Censo === "Con número"))) return false;
    if (f.Estado && p.isActive !== (f.Estado === "Activa")) return false;
    if (f.Contacto && (p.contactEmail === p.email) !== (f.Contacto === "Mismo correo")) return false;
    if (f.Actividad && !!p.lastLoginAt !== (f.Actividad === "Con conexión")) return false;
    if (f.Acceso && !({ Google: p.google, Contraseña: p.local, Ambos: p.google && p.local, Ninguno: !p.google && !p.local } as Record<string, boolean>)[f.Acceso]) return false;
    if (/^#\d+$/.test(q)) return p.memberNumber === String(Number(q.slice(1)));
    if (/^id:\d+$/.test(q)) return p.id === String(Number(q.slice(3)));
    const haystack = normalize([p.id,p.memberNumber,p.firstName,p.lastName,p.nick,p.name,p.email,p.contactEmail,p.roles,p.etiquetas].join(" "));
    return parts.every(part => haystack.includes(part)) || (!!q && p.memberNumber === String(Number(q)));
  });
  const exact = (p: Person) => Number(!!q && [p.memberNumber,p.id].includes(String(Number(q))));
  const key = (p: Person) => {
    switch (state.sort) {
      case "Número": return p.memberNumber || "9999999999";
      case "ID": return p.id;
      case "Contacto": return p.contactEmail;
      case "Último inicio de sesión": return p.lastLoginAt;
      default: return title(p);
    }
  };
  const collator = new Intl.Collator("es", { numeric: true, sensitivity: "base" });
  return list.sort((a,b) => exact(b)-exact(a) || (state.desc ? -1 : 1)*collator.compare(key(a),key(b)) || Number(a.id)-Number(b.id));
}

export function csv(rows: Person[]) {
  const quote = (s: string) => '"' + (/^\s*[=+@-]/.test(s) ? "'" : "") + s.replace(/"/g, '""') + '"';
  return [["ID","Nombre de perfil","Nick","Correo de acceso","Roles","Etiquetas","Activa","Último inicio de sesión","Creación","Modificación"],
    ...rows.map(p => [p.id,p.name,p.nick,p.email,p.roles,p.etiquetas,p.isActive ? "Sí" : "No",p.lastLoginAt,p.createdAt,p.updatedAt])]
    .map(row => row.map(quote).join(";")).join("\r\n");
}

export const labels: Record<string,string> = {
  name: "Nombre de perfil", nick: "Nick", email: "Correo de acceso", contactEmail: "Correo de contacto",
  firstName: "Nombre", lastName: "Apellidos", descripcion: "Descripción", etiquetas: "Etiquetas",
  roles: "Roles", admin: "Administración", junta: "Junta", redactor: "Redactor", isActive: "Cuenta activa",
  membership: "Membresía", passwordHash: "Contraseña", membershipSince: "Fecha de alta", membershipUntil: "Fecha de baja",
};
export const display = (v: unknown) => v === true || v === "true" ? "Sí" : v === false || v === "false" ? "No" : String(v ?? "") || "—";
export type Changes = Record<string, string | boolean | null>;
export const update = (p: Person, changes: Changes) => ({ userId: Number(p.id), updatedAt: p.updatedAt, changes });
export async function post(url: string, body: object) {
  const response = await fetch("/api/admin/users/" + url, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || "No se pudo completar la operación.");
  return data;
}
