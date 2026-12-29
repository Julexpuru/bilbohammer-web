import { z } from "zod";
import { auth } from "@/lib/auth";
import { extractRoles } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { isMailConfigured, sendMail } from "@/lib/mailer";
import { isSystemAccount } from "@/constants/system-users";

const message = z.object({
  purpose: z.enum(["access","contact"]),
  expected: z.string().email(),
  subject: z.string().trim().min(1).max(150).regex(/^[^\r\n]+$/),
  text: z.string().trim().min(1).max(5000),
}).strict();

export async function POST(request: Request, { params }: { params: { userId: string } }) {
  const session = await auth();
  if (!session?.user || !extractRoles(session).some(role => role === "ADMIN" || role === "JUNTA")) {
    return Response.json({ error: "Acceso restringido." }, { status: 403 });
  }
  const id = Number(params.userId);
  const input = message.safeParse(await request.json().catch(() => null));
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
      !Number.isSafeInteger(id) || id < 1 || id > 2147483647 || !input.success) {
    return Response.json({ error: "Revisa el destinatario, el asunto y el mensaje." }, { status: 400 });
  }
  const person = await prisma.user.findUnique({
    where: { id }, select: { email: true, memberRecord: { select: { contactEmail: true } } },
  });
  if (!person || isSystemAccount(person.email)) {
    return Response.json({ error: "Destinatario no disponible." }, { status: 404 });
  }
  const { purpose, expected, subject, text } = input.data;
  const to = purpose === "contact" ? person.memberRecord?.contactEmail || person.email : person.email;
  if (to !== expected) return Response.json({ error: "La dirección ha cambiado. Recarga la ficha." }, { status: 409 });
  if (!isMailConfigured()) return Response.json({ error: "El correo del club no está configurado." }, { status: 503 });
  const html = "<p>" + text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replace(/\r?\n/g, "<br>") + "</p>";
  try {
    await sendMail({ to, subject, html, text });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "No se pudo confirmar el envío del mensaje." }, { status: 502 });
  }
}
