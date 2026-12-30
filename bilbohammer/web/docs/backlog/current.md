# Current

Estado operativo actual del backlog.

## Foco actual

### Gestión de usuarios

El directorio y la ficha de **BH-031** quedan cerrados en su alcance inicial. **BH-032** está publicada y cerrada. **BH-033** está implementada en su rama y pendiente de publicación autorizada. Cada módulo de BH-034 a BH-037 incorporará y validará su integración con la ficha. La [configuración SMTP](tasks/BH-038-correo-smtp.md) se gestiona por separado.

| Orden | Tarea | Prioridad | Estado |
|---|---|---|---|
| 1 | [BH-031 · Gestión de usuarios y ficha individual](tasks/BH-031-gestion-usuarios-ficha.md) | P1 | Alcance inicial cerrado |
| 2 | [BH-032 · Altas, bajas, reingresos y numeración](tasks/BH-032-membresias.md) | P1 | Cerrada |
| 3 | [BH-033 · Inventario y custodia de llaves](tasks/BH-033-registro-llaves.md) | P2 | Pendiente de publicación y validación |
| 4 | [BH-034 · Gestión de vitrinas y lista de espera](tasks/BH-034-gestion-vitrinas.md) | P1 | Por abordar |
| 5 | [BH-035 · Estado manual de cuotas](tasks/BH-035-estado-cuotas.md) | P2 | Por abordar |
| 6 | [BH-036 · Avisos y régimen disciplinario](tasks/BH-036-avisos-sanciones.md) | P2 | Por abordar |
| 7 | [BH-037 · Invitaciones, formulario y aceptación documental](tasks/BH-037-incorporaciones.md) | P2 | Pendiente de la junta |

El orden es orientativo. Vitrinas tiene prioridad alta y puede avanzar en paralelo con llaves. La gestión de la cola existente es independiente de la aprobación del formulario.

**Criterios comunes**

- Trabajar cada bloque en una conversación propia. Revisar la implementación y las dependencias, proponer el flujo y las vistas y validar con el usuario. Tras implementar, probar, documentar y comprobar el despliegue cuando esté autorizado.
- Mantener separados el ID permanente de la cuenta, el número de socio reutilizable y el estado de acceso. Usar la ficha privada para datos administrativos y preservar el nombre de perfil y el nick.
- Antes de guardar nuevos datos, acordar finalidad, origen, acceso por cargo y conservación. Revisar permisos en servidor, historial y exportación. Usar ejemplos ficticios. Excluir teléfonos y evitar copias del censo en el repositorio.
- Mantener aparte los cambios locales de invitaciones, incluida su migración, hasta que la junta valide BH-037.

### Otros frentes

- `BH-024 - Path to Glory: Blighted Wilds`: análisis funcional de las bases y del roster de ejemplo, con reglas, visibilidad y aprobación pendientes de concretar con el usuario.
- `BH-023 - formatos de evento`: definir variantes por tipo y juego, manteniendo General por defecto y preparando Paladín y Path to Glory: Blighted Wilds.
- `BH-022 - eventos narrativos`: primera versión en desarrollo; revisar el resultado y validar antes de decidir los siguientes detalles del mapa y de la campaña.
- `BH-011 - bot de Telegram para reportar partidas` queda en prioridad P3: el flujo guiado está implementado; las pruebas reales y el pulido de textos/presentación se retomarán cuando aporte más valor.
- `BH-010 - gestión integral de liga 40K desde eventos` queda mayoritariamente completada en primera fase: modelo competitivo, inscripciones con cierre, preparación previa, reportes revisables, partidas aprobadas y proyecciones calculadas. Visualización y refinado de tablas se retomarán después de pulir el envío de partidas.
- El frente principal de `juego organizado` se considera cerrado en alcance funcional principal.
- Bajo la fotografia funcional actual asumida, `BH-005` y `BH-006` pueden darse por cerradas: mesas y su integracion con partidas ya no son el frente principal.
- `BH-004 - notificaciones de juego organizado` queda cerrada como bloque funcional principal. Ya cuenta con persistencia, preferencias, centro interno, email opcional, recordatorios, avisos compatibles, PWA basica, push web con VAPID, estado push por dispositivo, borrado de notificaciones visibles y recuperacion manual de suscripcion push.
- `BH-007 - bugs y glitches de juego organizado` queda cerrada como pasada de estabilizacion general. Cualquier correccion menor nueva debe registrarse como incidencia concreta o tarea separada si merece seguimiento.
- `BH-013 - gestión web de reportes de partidas competitivas` queda cerrada; nuevas incidencias del flujo de revisión deben registrarse como tareas separadas.
- `BH-017 - filtros inclusivos de Partidas competitivas` queda cerrada tras comprobación manual satisfactoria.

## Proximas candidatas

- `BH-019` (P1): permitir noticias breves publicadas solo con hero y resumen, sin detalle vacío.
- `BH-018`: rediseñar el bloque de redes sociales de la página de Inicio.
- `BH-008`: habilitar vista publica por QR de cada mesa con informacion base y calendario del dia.
- `BH-002`: definir el alcance funcional de gestion documental.
- Revisar el `inbox` para decidir si toca convertir placeholders, secciones de juegos, bloque de socios, limpieza de datos de prueba o revision global en tareas concretas.

## Bloqueos conocidos

- `BH-008` requiere decidir el identificador estable de URL para QR (numero de mesa vs ID persistente) antes de imprimir codigos fisicos.
- `BH-002` depende de una definicion funcional previa: que tipo de documentos, quien los sube y quien los consulta.

## Notas

- La fotografia actual del repo muestra bastante mas avance en `juego organizado` de lo que reflejaba este backlog el 2026-05-09.
- Este estado se actualiza bajo el supuesto explicito de que todo lo principal de juego organizado, incluidas notificaciones y estabilizacion menor general, queda cerrado.
- Las correcciones menores que se detecten a partir de ahora no reabren automaticamente `BH-004` ni `BH-007`; deben registrarse como incidencias concretas, tareas nuevas o entradas de `inbox` segun su entidad.
- En `BH-004` ya queda fijado que `Telegram` y `WhatsApp` no entran en el plan inmediato; el objetivo actual llega hasta push web y experiencia instalable si hace falta para multidispositivo.
- Para mantener push en produccion deben cargarse las variables VAPID y `NOTIFICATIONS_CRON_SECRET`; el valor previsto de contacto es `mailto:no-reply@bilbohammer.es`.
- Este fichero debe reflejar solo el estado actual, no el historial completo.
