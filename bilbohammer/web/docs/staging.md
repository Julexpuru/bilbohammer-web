# TourGame en pruebas

Rama exclusiva `staging/tourgame-vercel`. No fusionar en main. Importar únicamente en un proyecto nuevo y protegido, con raíz `bilbohammer/web`, sin dominios del club ni variables compartidas. Desplegar solo esta rama. Usar npm ci y npm run build. La compilación no inicializa datos.

1. Crear un servidor PostgreSQL independiente, una base `tourgame_test` y un rol exclusivo sin permisos fuera de ella. Usar el esquema privado `tg_staging`. Restringir el acceso al equipo de pruebas.
2. Definir TOURGAME_TEST_HOST con el nombre del servidor verificado y TOURGAME_DATABASE_URL con el formato `postgresql://usuario:clave@servidor/tourgame_test?schema=tg_staging&sslmode=require`. Generar AUTH_SECRET nuevo y configurar AUTH_TRUST_HOST=true para el proyecto protegido. No importar variables del club.
3. En una terminal limpia de administración, sin archivos .env, desde la raíz de la aplicación, usar la conexión directa de pruebas y ejecutar una sola vez sobre la base nueva

   ```sh
   node --input-type=module -e 'import { stagingUrl } from "./staging.mjs"; stagingUrl(process.env)' && DATABASE_URL="$TOURGAME_DATABASE_URL" npx prisma db push --skip-generate
   npx prisma generate
   ```

4. Comprobar el resultado antes de continuar. Inyectar localmente TG_PASSWORD_0 a TG_PASSWORD_12 con valores aleatorios distintos de 16 caracteres o más. Ejecutar `node scripts/seed-staging.mjs` una vez. No subir esas claves a Vercel o al repositorio. La cuenta 0 es admin@example.invalid y el resto son coach1@example.invalid hasta coach12@example.invalid.
5. Probar acceso con dos entrenadores y el comisario. Verificar los permisos, la persistencia tras recargar y la firma del acta. Mantener el despliegue privado. Para retirarlo, desactivar el proyecto de pruebas y revocar su rol exclusivo.
