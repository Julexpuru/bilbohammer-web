# TourGame · TG-017 a TG-022

## Prueba local

Usa un PostgreSQL desechable y una base vacía llamada `tourgame`. Desde `bilbohammer/web`, prepara la configuración local siguiendo el README del club. El ejemplo usa el puerto 5432, un usuario local con permisos de creación de tablas y un secreto temporal de NextAuth.

```bash
export DATABASE_URL="postgresql://usuario:clave@127.0.0.1:5432/tourgame"
export AUTH_SECRET="$(openssl rand -hex 32)"
export AUTH_URL=http://localhost:3000
npm ci
npx prisma db push
TOURGAME_TEST_DB=1 npx vitest run src/lib/events/blood-bowl.integration.test.ts
npm run dev
```

El comando db push es solo para una base local vacía. La secuencia histórica desde cero contiene una segunda declaración de Rol en 20251126100000_juego_organizado_base. Para una instalación existente, verifica el historial y la copia de seguridad antes del despliegue habitual del club. El cambio 20261230090000_blood_bowl_league añade dos tablas con claves externas, sin importar la demo. Las pruebas de integración solo se habilitan con la variable indicada y una URL local de la forma anterior.

## Recorrido

1. Con las cuentas de prueba del club, crea un evento de Blood Bowl (bb), Liga, General. Publícalo e inscribe a dos usuarios con su cuenta vinculada.
2. En Comisario, fija el presupuesto en miles antes de que exista un equipo. El valor inicial equivale a un millón. El precio y los cupos se validan en el servidor.
3. En dos sesiones independientes, entra en Equipos, elige Skaven y crea una plantilla por participante con once ratas de clan. Comprueba los dos equipos en ambas sesiones.
4. Genera el calendario e inicia la competición desde Comisario. En Jornadas y actas, registra el touchdown con el equipo correspondiente. Cada entrenador firma una vez. Comprueba la tabla y los PE.
5. Comprueba que un tercero sin inscripción solo ve las reglas públicas y las secciones generales que permita el evento. Al cancelar una inscripción se revoca su acceso. Evita cambiar la lista después de generar el calendario. Las bajas de equipos ya inscritos necesitan resolución por el organizador antes de iniciar la liga.

## Integración

La página del evento usa React y TypeScript. El motor y el catálogo de la demo se reutilizan con una interfaz tipada. La API GET y POST de `/api/eventos/{id}/blood-bowl` obtiene la identidad de NextAuth, consulta los roles y la inscripción activa y acepta comandos validados con Zod. La organización conserva permisos de corrección. La identidad de la plantilla se vincula al identificador de inscripción de ese evento.

BloodBowlLeague contiene el estado JSONB y la revisión por evento. BloodBowlChange registra el autor, la operación y la revisión en la misma transacción. Un envío obsoleto devuelve 409. La vista consulta cambios cada diez segundos y al recuperar la visibilidad. Revisa los borradores antes de recargar en caso de conflicto. Las firmas se invalidan al modificar el acta.

El prototipo estático de public/tourgame sigue aislado. El evento no lee localStorage. La liga compartida usa una vuelta de todos contra todos. No se sincronizan los resultados con el ranking competitivo multijuego. Los participantes externos sin cuenta vinculada y los formatos especiales quedan fuera de este sprint. Las plantillas y excepciones de reglamento siguen pendientes de revisión deportiva.
