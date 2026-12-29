import { auth } from "@/lib/auth";
import { extractRoles } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { Conflict, input, move, nextNumber } from "@/lib/membership-service";

export async function POST(req: Request) {
  const session = await auth();
  const actor = Number(session?.user?.id);
  if (!Number.isSafeInteger(actor) || !extractRoles(session).some(r => r === "ADMIN" || r === "JUNTA")) {
    return Response.json({ error: "Acceso restringido." }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  try {
    if (body?.preview === true) return Response.json({ number: await nextNumber(prisma) });
    const parsed = input.safeParse(body);
    if (!parsed.success) return Response.json({ error: "Comprueba los datos, el correo y las fechas." }, { status: 400 });
    const result = await prisma.$transaction(tx => move(tx, actor, parsed.data), { timeout: 10000 });
    return Response.json(result);
  } catch (e) {
    if (e instanceof Conflict) return Response.json({ error: e.message }, { status: 409 });
    if (["P2002","P2034","P2028"].includes((e as { code?: string }).code ?? "")) {
      return Response.json({ error: "Conflicto de datos. Revisa la cuenta, el correo y el número antes de confirmar." }, { status: 409 });
    }
    return Response.json({ error: "No se pudo verificar el resultado. Consulta la ficha antes de repetir." }, { status: 500 });
  }
}
