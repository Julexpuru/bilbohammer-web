import { auth } from "@/auth";
import { command } from "@/lib/events/blood-bowl";
import { LeagueError, leagueRequest } from "@/lib/events/blood-bowl-service";

export const dynamic = "force-dynamic";
async function handle(
  request: Request,
  { params }: { params: { id: string } },
) {
  const reply = (value: unknown, status = 200) =>
    Response.json(value, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  try {
    const session = await auth();
    if (request.method === "POST") {
      if (
        request.headers.get("x-tourgame") !== "1" ||
        !request.headers.get("content-type")?.startsWith("application/json")
      )
        return reply({ error: "Petición no válida." }, 400);
      const raw = await request.text();
      if (raw.length > 12000)
        return reply({ error: "Solicitud demasiado grande." }, 413);
      const result = command.safeParse(JSON.parse(raw));
      if (!result.success)
        return reply({ error: "Revisa los datos de la acción." }, 400);
      return reply(await leagueRequest(params.id, session, result.data));
    }
    return reply(await leagueRequest(params.id, session));
  } catch (e) {
    if (e instanceof LeagueError) return reply({ error: e.message }, e.status);
    if (e instanceof SyntaxError)
      return reply({ error: "JSON no válido." }, 400);
    console.error(
      "[Blood Bowl] Error de persistencia",
      e instanceof Error ? e.name : "unknown",
    );
    return reply({ error: "No se pudo consultar la liga." }, 500);
  }
}
export { handle as GET, handle as POST };
