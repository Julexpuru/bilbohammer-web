import type { KeyState } from "@prisma/client";

export const states: Record<KeyState, string> = {
  held: "Entregada", due: "Por devolver", external: "Custodia externa", available: "Disponible",
  lost: "Extravío sin notificar", notified: "Notificada al edificio", replaced: "Extraviada · sustituida",
  retired: "Retirada", review: "En revisión",
};
export const operations = {
  dismiss: "Archivar anotación del libro",
  register: "Registrar llave", initial: "Registrar custodia existente", none: "Confirmar sin llave",
  deliver: "Entregar", external: "Entregar a mantenimiento", claim: "Solicitar devolución",
  keep: "Confirmar continuidad", receive: "Registrar devolución", loss: "Registrar pérdida",
  notify: "Confirmar notificación al edificio", replace: "Entregar reposición", recover: "Registrar recuperación",
  retire: "Retirar de circulación", correct: "Rectificar", verify: "Confirmar disponibilidad",
};
export type Operation = keyof typeof operations;
export type BookEntry = {sourceRow:number; reference:string; userId:number; duplicate:boolean};
export const transitions: Record<KeyState, Partial<Record<Operation, KeyState>>> = {
  available: {deliver:"held", external:"external", retire:"retired"},
  held: {claim:"due", receive:"available", loss:"lost"},
  due: {keep:"held", receive:"available", loss:"lost"},
  external: {receive:"available", loss:"lost"},
  lost: {notify:"notified", recover:"review"},
  notified: {replace:"replaced", recover:"review", retire:"retired"},
  replaced: {recover:"review"}, retired: {}, review: {verify:"available", initial:"held", retire:"retired"},
};
export const inCustody = (state: KeyState) => state === "held" || state === "due";
export const openLoss = (state: KeyState) => state === "lost" || state === "notified";
export const cleanRef = (s: string) => s.trim().replace(/\s*\/\s*/g, "/").replace(/\s+/g," ");
export type KeyRow = {id:number; reference:string; state:KeyState; version:number; holderId:number|null; external:string|null; since:string|null};
export type KeyPerson = {id:number; label:string; number:number|null; version:string; eligible:boolean; former:boolean; checked:boolean};
export type KeyLog = {id:number; keyId:number|null; userId:number|null; actorId:number; reference:string|null;
  action:string; effective:string|null; recordedAt:string; reason:string|null; external:string|null; state:KeyState|null};
