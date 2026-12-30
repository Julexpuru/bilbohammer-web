import { auth } from "@/lib/auth";
import { extractRoles } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { changeKey, keyInput, KeyConflict, keyManager } from "@/lib/club-key-service";
import { membershipIssue } from "@/lib/membership";
import { isSystemAccount } from "@/constants/system-users";
import { operations } from "@/lib/club-keys";

export async function GET(req:Request) {
  const session = await auth();
  const actor = Number(session?.user?.id);
  if (!Number.isSafeInteger(actor) || !extractRoles(session).some(r => r === "ADMIN" || r === "JUNTA") ||
    !await keyManager(prisma,actor)) return Response.json({error:"Acceso restringido."},{status:403});
  const raw = new URL(req.url).searchParams.get("user");
  const user = raw ? Number(raw) : undefined;
  if (raw && (!user || !Number.isSafeInteger(user) || user < 1 || user > 2147483647)) return Response.json({}, {status:400});
  const [keys,logs,book,users] = await prisma.$transaction([
    prisma.clubKey.findMany({where:user ? {OR:[{holderId:user},{state:"available"}]} : {}}),
    prisma.keyMovement.findMany({where:{userId:user},orderBy:{id:"desc"},omit:{requestId:true}}),
    prisma.keyBookEntry.findMany({orderBy:{sourceRow:"asc"}}),
    prisma.user.findMany({where:{id:user},select:{id:true,updatedAt:true,email:true,name:true,roles:true,membershipUntil:true,
      memberRecord:{select:{firstName:true,lastName:true,memberNumber:true}},
      memberships:{where:{voided:false},select:{memberNumber:true,ended:true}}}}),
  ],{isolationLevel:"RepeatableRead"});
  const people = users.filter(u => !isSystemAccount(u.email)).map(u => {
    const m = u.memberRecord;
    const number = m?.memberNumber ?? null;
    return {id:u.id,number,version:u.updatedAt,label:m ? [m.firstName,m.lastName].join(" ") : u.name || "Usuario",
      eligible:!!number && !membershipIssue(u.roles,number,!!u.membershipUntil,u.memberships.find(m=>!m.ended)?.memberNumber ?? null),
      former:!number && u.memberships.some(m=>m.ended),
      checked:[operations.none,operations.receive].some(action=>action===logs.find(l => l.userId === u.id)?.action)};
  });
  const entries = book.filter(e=>!e.resolutionId && (!user || e.userId===user)).map(e=>({
    sourceRow:e.sourceRow,userId:e.userId,reference:e.reference,
    duplicate:book.some(b=>b.sourceRow!==e.sourceRow && b.reference===e.reference),
  }));
  return Response.json({keys,logs,people,entries},{headers:{"Cache-Control":"private, no-store"}});
}

export async function POST(req:Request) {
  const session = await auth();
  const actor = Number(session?.user?.id);
  const denied = () => Response.json({error:"Acceso restringido."},{status:403});
  if (!Number.isSafeInteger(actor) || actor < 1 || !extractRoles(session).some(r => r === "ADMIN" || r === "JUNTA")) return denied();
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json") return denied();
  const parsed = keyInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({error:"Comprueba la fecha y los datos de la operación."},{status:400});
  try {
    const ok = await prisma.$transaction(tx => changeKey(tx,actor,parsed.data),{timeout:10000});
    return ok ? Response.json({ok:true}) : denied();
  } catch (e) {
    if (e instanceof KeyConflict) return Response.json({error:e.message},{status:409});
    if ((e as {code?:string}).code === "P2002") return Response.json({error:"La referencia ya existe. Consulta el inventario."},{status:409});
    return Response.json({error:"No se pudo verificar el resultado. Recarga antes de repetir."},{status:500});
  }
}
