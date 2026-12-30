// Exclusive to staging/tourgame-vercel. Never merge into the club site.
export function stagingUrl(env) {
  for (const key of Object.keys(env)) {
    if (env[key] && /^(DATABASE_URL$|DIRECT_URL$|POSTGRES_|SMTP_|STORAGE_|TELEGRAM_|VAPID_|NEXT_PUBLIC_VAPID_|NOTIFICATIONS_|AUTH_GOOGLE_|GOOGLE_|NEXTAUTH_URL$|AUTH_URL$|APP_BASE_URL$)/.test(key))
      throw new Error("Configuración incompatible con pruebas: " + key);
  }
  const raw = env.TOURGAME_DATABASE_URL;
  let url;
  try { url = new URL(raw); } catch { throw new Error("Falta la conexión de pruebas"); }
  if (url.protocol !== "postgresql:" || !url.password ||
      url.hostname !== env.TOURGAME_TEST_HOST ||
      url.pathname !== "/tourgame_test" ||
      url.searchParams.getAll("schema").join() !== "tg_staging" ||
      url.searchParams.getAll("sslmode").join() !== "require" ||
      [...url.searchParams.keys()].some(k => !["schema","sslmode","pgbouncer","connection_limit"].includes(k)))
    throw new Error("Destino de pruebas incorrecto");
  return raw;
}
