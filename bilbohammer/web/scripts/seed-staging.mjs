import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { stagingUrl } from "../staging.mjs";

const db = new PrismaClient({ datasourceUrl: stagingUrl(process.env) });
try {
  const users = [];
  const passwords = new Set();
  for (let i = 0; i <= 12; i++) {
    const password = process.env["TG_PASSWORD_" + i];
    if (!password || password.length < 16 || passwords.has(password))
      throw new Error("Se requieren 13 contraseñas distintas de al menos 16 caracteres");
    passwords.add(password);
    users.push({
      email: (i ? "coach" + i : "admin") + "@example.invalid",
      nick: i ? "Entrenador" + i : "Comisario",
      roles: [i ? "AMIGO" : "ADMIN"], etiquetas: [],
      passwordHash: await bcrypt.hash(password, 12),
    });
  }
  await db.$transaction(async tx => {
    const [target] = await tx.$queryRaw`SELECT current_database() AS db, current_schema() AS ns`;
    if (target.db !== "tourgame_test" || target.ns !== "tg_staging" ||
        await tx.user.count() || await tx.event.count() || await tx.game.count())
      throw new Error("Se requiere una base de pruebas vacía con el esquema instalado");
    const game = await tx.game.create({ data: { slug: "bb", name: "Blood Bowl" } });
    const entries = [];
    for (const data of users) {
      const user = await tx.user.create({ data });
      if (data.roles.includes("AMIGO")) entries.push({ userId: user.id, playerName: data.nick });
    }
    await tx.event.create({ data: {
      title: "PRUEBAS · Liga Bilbohammer", type: "LEAGUE", format: "GENERAL",
      status: "PUBLISHED", gameId: game.id, capacityMax: 12, capacityCurrent: 12,
      startsAt: new Date(), endsAt: new Date(Date.now() + 90 * 86400000),
      registrations: { create: entries },
    } });
  }, { timeout: 30000 });
} finally {
  await db.$disconnect();
}
