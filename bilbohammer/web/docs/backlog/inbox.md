# Inbox

Captura rapida de ideas todavia no refinadas.

## Como usarlo

- Anade una linea por idea.
- Si ya conoces el area, prioridad o contexto, anotala en la misma linea.
- Cuando una idea madure, muevela a `tasks/` y deja referencia al ID.

## Entradas

- 2027-01-02 · Convertidas en [BH-039](tasks/BH-039-clasificatoria-playoffs.md) y [BH-040](tasks/BH-040-partidas-varias-ligas.md) las propuestas de ligas con playoffs y envío de partidas a varias ligas.

- 2026-12-30 · Revisar el primer acceso simultáneo a preferencias de notificaciones. En pruebas locales de BH-032 apareció una colisión de clave única en `UserNotificationPreference.userId` desde `/api/me/notifications`.
- 2026-12-30 · Revisar cómo inicializar bases vacías de pruebas. La cadena histórica de migraciones recrea el tipo `Rol` en `20251126100000_juego_organizado_base`.

- 2026-12-29 · Las propuestas del 28 de diciembre sobre el censo, la ficha, los recursos y las incorporaciones se han trasladado a [BH-031 a BH-037](current.md#gestión-de-usuarios). BH-030 queda cerrada.

- 2026-12-28 · Vitrinas, prioridad próxima. Integrar la lista de espera existente. Cuando se valide el futuro formulario, solicitar vitrina deberá añadir a la persona a la cola una sola vez, respetando los turnos existentes. La asignación efectiva se registrará por separado.
- 2026-12-28 · Conciliación del censo vigente y criterios de incorporación recogidos en BH-030. Los cambios de invitaciones y la automatización del alta quedan pendientes de la junta.

- 2026-12-28 · Rediseñar Gestión de usuarios con un listado de tareas pendientes y una ficha por socio. Evaluar altas, bajas y reingresos, entrega y devolución de llaves, cuotas, avisos verbales y sanciones. Antes de ampliar la base de datos, revisar un catálogo sin datos personales con finalidad, permisos por cargo, conservación y fuente de cada campo. Revisar también el CSV y el historial general. Pendiente decidir qué queda fuera de la web y qué incidencias requieren revisión humana.

- 2026-12-19 · Descripciones de recursos y segunda fase del roster trasladadas a BH-027 y BH-024.
- 2026-12-19 · Cambio global de Fyreslayers a Khazalite Holds confirmado y trasladado a BH-028.
- 2026-12-19 · La reconstrucción completa de PostgreSQL falla al recrear Rol en 20251126100000_juego_organizado_base. Revisar la línea base de migraciones para nuevas instalaciones sin alterar el histórico desplegado.

- [ ] Convertido en `BH-022`: eventos narrativos modulares con capítulos, generales, galería y mapa de campaña.
- [ ] Convertido en `BH-008`: vista publica de mesa por QR con informacion de juego, escenografia, layout y calendario diario.
- [x] Cerrado como `BH-001`: se elimina el placeholder de `/admin`.
- [ ] Convertido en `BH-002`: definir alcance de gestion documental.
- [x] Cerrado como `BH-003`: Novedades y Galería mantienen sus flujos propios, sin centralización adicional.
- [ ] Sustituir placeholders de textos e imagenes provisionales repartidos por la web.
- [ ] Completar adecuadamente las secciones de juegos: contenido, textos y materiales pendientes.
- [ ] Convertido en `BH-018`: rediseñar el bloque de redes sociales de Inicio.
- [ ] Revisar la seccion del inicio orientada a socios con noticias o contenido similar por si ha quedado obsoleta.
- [ ] Corregir bug del editor de secciones con texto complejo: al aplicar formato de lista, el efecto no se ve mientras se edita, aunque sí queda aplicado al terminar.
- [ ] Limpiar y refrescar las bases de datos expuestas para eliminar usuarios de prueba y datos similares antes de cierre real.
- [ ] Hacer una revision global de toda la web cuando no queden tareas funcionales importantes abiertas.
- [ ] Convertido en `BH-020`: crear una fusión administrativa segura para usuarios duplicados con correos o identidades OAuth distintas.
