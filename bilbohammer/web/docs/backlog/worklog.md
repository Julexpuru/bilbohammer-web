# Worklog

Registro cronologico breve de trabajo realizado o contexto consolidado.

## 2027-01-02

- BH-039 · Pestañas por grupo y por cuadro, apertura personalizada según inscripción y fase, y CSV del grupo seleccionado.

- BH-039 · Pestaña pública de playoffs, acceso privado a la gestión, calendario editable, corte provisional y simulación. Motivo opcional con registro automático de cada acción.

- BH-039 y BH-040 · Clasificatoria con playoffs y envío a varias ligas desde la web y Telegram guiado. Validación con datos ficticios. La conversión de Anarka requiere confirmación de la organización.

## 2026-12-30

- BH-033 · Inventario progresivo, custodias e incidencias en la rama `bh-033`. Integración con bajas, reingresos, ficha y Mi perfil. Migraciones probadas sobre BH-032 y validación con datos ficticios. Autorizada la publicación y la incorporación de 37 anotaciones del libro para revisión de Junta. BH-037 sigue separada.

- Gestión de usuarios · «Invitar» permite copiar el registro público de amigos junto a la invitación nominal de socios. El formulario de incorporación sigue pendiente en BH-037.

- BH-032 · Altas, bajas, reingresos, periodos y último inicio de sesión en la rama local `bh-032`. Validación con cuentas ficticias, PostgreSQL aislado y Chrome. BH-037 permanece aparte. Publicada en Render con `8ff4847`. Censo verificado sin discrepancias. Cerrada por indicación del usuario. El siguiente paso es el análisis de BH-033.

## 2026-12-29

- Cerrado el alcance inicial de BH-031. Las integraciones continúan en BH-032 a BH-037. Creada BH-038 para configurar SMTP en Render y comprobar la entrega de correo.

- BH-031 · Primera versión publicada en `4f90163` y revisada por el usuario. Añadidos «Todos», revocación de roles propios y aviso cuando falta SMTP. Verificadas ambas configuraciones de correo con simulaciones, sin envíos reales.

- BH-031 · Directorio y ficha individual implementados en local, con ambos correos, edición por lotes y consulta de historial. Probados los componentes con datos ficticios y los permisos de API con servicios simulados. Pendientes la revisión integrada y el despliegue autorizado, sin incluir BH-037.

- BH-030 · Censo consolidado y contrastado en producción en `46af164`. Organizado el trabajo en BH-031 a BH-037. El siguiente paso es validar el diseño de Gestión de usuarios y la ficha individual. BH-037 queda pendiente de la junta.

- BH-030 · Revisión y simulación del censo completadas. Se separan las fichas administrativas de los perfiles, con consulta restringida y activación individual sin contraseña predeterminada. El cambio del flujo de invitación sigue pendiente de validación.

## 2026-12-28

- BH-030 · Delimitada la revisión del censo vigente antes de cualquier escritura. Separadas las decisiones de la junta sobre futuras altas y la gestión de vitrinas. Sin datos personales en el backlog.

- Gestión de usuarios incorpora enlaces genéricos de un solo uso para socio o amigo con caducidad de 24 horas. Aplicar la migración `20261228120000_generic_user_invites` antes de habilitarlos. El rediseño de la ficha de socio queda en la bandeja de entrada hasta revisar el catálogo de datos.

## 2026-12-27

- Las tablas competitivas ordenan las fechas por instante de juego y alta, los marcadores y porcentajes por su valor numérico y los enlaces por nombre. Gestión de usuarios interpreta fechas solo en sus columnas de fecha. El historial narrativo permite alternar el sentido de la fecha sin modificar el orden de cálculo de las consecuencias.

- BH-024 · Validaciones de consecuencias por unidad, desglose de saldos, hora de alta, senderos personalizados y edición compartida del relato de partida.

- BH-029 · Variante AoS Anarka 26/27 con diferencial WTC, pintura por jugador y migración del histórico del evento.

## 2026-12-23

- BH-024. Consulta, corrección y eliminación de reportes narrativos desde el historial, con recálculo de consecuencias y comprobación de versiones.

- BH-024. Permisos de álbum por evento, historial tabular y revisión independiente. Secuencias listas antes de aprobar y recálculo cronológico de gloria, renombre y heridas con protección de ajustes manuales. Validación con PostgreSQL local. Pendiente de confirmación antes del despliegue.

## 2026-12-19

- BH-022 permite a los inscritos sin general crear su primera ficha y subir el retrato. La organización mantiene sus permisos de gestión. Sin migración.

- BH-024 identifica los retratos que se pueden mover desde cualquier nodo, resalta destinos durante el arrastre y desplaza la vista al alcanzar los bordes. Probados movimientos consecutivos con ratón y gestos táctiles simulados en el diagrama y desplazamiento en la lista.

- BH-024 incorpora el diagrama interactivo de Blighted Wilds y el editor de Crónicas para el trasfondo de las campañas. Migración aditiva ensayada en PostgreSQL temporal. Se conserva el contenido anterior y se separan posición y desbloqueos.

- BH-024 incorpora el retrato del general y el nombre del ejército al listado de rosters. Se respeta la visibilidad de Generales y se muestra una inicial si falta la imagen.

- BH-024 abre los rosters guardados en modo lectura y comparte las consecuencias confirmadas de partidas aprobadas. La edición y la previsualización de imágenes sin guardar siguen reservadas al titular y a la organización. Sin migración ni cambios en R2.

- BH-028 sustituye Fyreslayers por Khazalite Holds. Se renombra el PNG original sin cambiar su contenido. Se han probado las dos migraciones nuevas en orden con datos ficticios en PostgreSQL.

- BH-024 avanza con pestañas, regimientos, imágenes privadas en BattleScrolls, referencias por facción y secuencias individuales. El saldo se calcula desde los movimientos antiguos y las secuencias confirmadas de partidas aprobadas.
- BH-027 incorpora las descripciones de archivos y enlaces. Migración aditiva probada en PostgreSQL temporal sobre el esquema previo. Pendientes las pruebas con R2 privado y usuarios reales.

- Se investiga `BH-026`: un usuario recibe un error genérico al guardar el roster. El registro de Render confirma que un texto supera 5000 caracteres; se amplía el límite, se devuelven errores y conflictos legibles y se añade recuperación de copia. Queda pendiente validar el cambio desplegado.

## 2026-12-11

- Se integran las partidas narrativas en la ficha del evento, con botón superior de registro y acceso de organización a la revisión (`BH-024`).

## 2026-12-10

- Se analizan las bases y el roster de Path to Glory para `BH-024`: se identifican progresión, privacidad, partidas repetibles, sendas y anexos pendientes. Se corrige el registro de partidas de terceros por organización con aprobación atómica (`BH-025`).
- Se incorpora `BH-023`: selector de formato por tipo y juego, General para eventos existentes y variantes Paladín y Path to Glory: Blighted Wilds. La migración identifica la liga Paladín en curso por su ID y una salvaguarda conserva su funcionamiento; la tabla Paladín se limita a ese formato.

## 2026-12-08

- Se implementan en `BH-022` el editor de regiones, nodos y conexiones, ajustes del fondo y las instantáneas del mapa; quedan pendientes migración y pruebas funcionales.
- Se plantea en `BH-022` el modelo del mapa narrativo con regiones, nodos, conexiones e instantáneas, y se identifica que la carga del fondo está oculta en la configuración de campaña.
- Se integran los módulos narrativos en las pestañas del evento, se restringen los accesos competitivos según el tipo y se muestra el nick primero en la gestión de participantes (`BH-022`).
- Se inicia `BH-022`: nuevo tipo Narrativo, campaña con capítulos y generales, y mapa inicial con marcadores; quedan pendientes validación y refinamientos documentados en la tarea.
- Se registra y corrige `BH-021`: el formulario de revisión de reportes desactiva el autocompletado y se reinicializa al cambiar los datos guardados. Queda pendiente comprobarlo en el navegador donde se observó el fallo.

## 2026-11-18

- Se recoge en el inbox la propuesta de eventos narrativos modulares y su mapa de campaña, pendientes de definición funcional y priorización.

## 2026-08-02

- Se elimina el placeholder de `/admin`: no tenía uso funcional ni enlaces internos. Se conserva `/admin/*` como espacio común para módulos administrativos concretos, sin panel general. Con ello se cierran `BH-001` y `BH-003`; Novedades y Galería mantienen sus flujos propios.
- Se baja `BH-011` (bot de Telegram) a P3: el flujo está implementado y su prueba real/pulido visual queda diferido. Se cierra `BH-017` tras comprobación manual de los filtros competitivos. `BH-019` (noticias breves solo con hero y resumen) pasa a P1.
- Se elimina el borrado físico desde gestión de usuarios: ahora desactiva la cuenta, conserva relaciones y bloquea futuras autenticaciones. Las sesiones JWT se resuelven siempre contra el ID canónico y dejan de autorizar si el usuario no existe o está desactivado.
- Se crea `BH-020` para implementar posteriormente una fusión administrativa segura de cuentas duplicadas, con traslado transaccional de identidades OAuth y datos relacionados.

## 2026-07-23

- Se crean `BH-018` para el rediseño completo del bloque de redes sociales de Inicio y `BH-019` para permitir noticias breves publicadas solo con hero y resumen. La idea de redes sociales queda convertida desde el inbox.

## 2026-07-22

- Se revisa el backlog competitivo y se registran `BH-015`, `BH-016` y `BH-017`: blindaje de Paladín con Liga y Pachanga, orden de la vista técnica para terminar en `Clasif` y filtros inclusivos en la pestaña pública `Partidas`. Se confirma que la consulta actual de Paladín ya incluye ambos tipos de partida aprobada.
- Se completa `BH-015` con prueba de regresión Liga + Pachanga en Paladín y `BH-016` reordenando la vista técnica para terminar en `Clasif`. `BH-017` queda en investigación porque el código local ya aplica filtros inclusivos y no reproduce la discrepancia observada en producción.

## 2026-06-29

- Se mejora el formulario web de envío competitivo: organizador/admin puede seleccionar el jugador reportado entre participantes, el jugador normal ve su inscripción bloqueada, las facciones pasan a desplegables del catálogo del juego y el formato de puntuación se muestra antes de resultado/puntos.

## 2026-06-21

- Se marca `BH-013 - gestión web de reportes de partidas competitivas` como `done` y se retira de próximas candidatas; nuevas incidencias del flujo de revisión se registrarán como tareas separadas.

## 2026-06-20

- Se registra en `inbox` un bug pendiente del editor de texto complejo: los formatos de lista no se previsualizan durante la edición aunque se aplican al terminar.

- Se limita la notificación de reportes competitivos pendientes a organizadores explícitos del evento; admin/junta mantienen permisos globales, pero no reciben avisos de ligas que no organizan.
- Se deja la gestión de participantes del evento plegada por defecto para organizador/admin y se ajusta la cabecera de hojas competitivas para usar el nombre del evento en la miga, sin repetirlo bajo `Datos competitivos`.
- Se compacta la visualización móvil de hojas competitivas y se sustituye el bloqueo de columnas por resaltado de la última fila pulsada; además, los participantes activos aparecen con 0 partidas en Liga/Paladín y el panel de participantes del evento pasa a ser gestión privada de organizador/admin.
- Se ajusta la página competitiva: mínimo configurable de partidas para sorteos con columna condicional, orden de métricas revisado, ayuda de criterios integrada en cabeceras de tabla, tablas reales con scroll horizontal en móvil y nota de fixture solo visible para organizador/admin.
- Se añade feedback de errores por tarjeta en la bandeja de revisión mediante formularios cliente con estado de acción; Telegram pasa a mostrar y validar puntos según el modo configurado del evento y rechaza ronda en modo rápido si el evento no la usa.
- Se corrige el dominio competitivo para bloquear reportes con el mismo jugador en ambos lados, se limita la salida de tablas/exportaciones a 2 decimales y se añade modo de puntuación configurable para reportes: puntos individuales 0-100 o suma exacta 20.
- Se endurece el flujo de revisión de reportes competitivos para que aprobar/rechazar/corregir no haga `redirect()` y permanezca en la bandeja tras revalidar. Se añade configuración de reportes por evento con opción admin/organizador para mostrar u ocultar la ronda.

## 2026-06-19

- Se reabre `BH-013` por bug pendiente: aprobar/rechazar reportes sigue redirigiendo a la página principal del evento en producción. Se añade fixture CSV de regresión para duplicados, pachangas, empates, nombres problemáticos e idempotencia, junto con SQL revisable para resetear datos competitivos de un evento.
- Se añade configuración competitiva persistente por evento para la fórmula Paladín, con auditoría de cambios; la tabla y la exportación recalculan `Clasif` desde partidas aprobadas usando la fórmula guardada.
- Se corrige la navegación tras aprobar/rechazar/corregir reportes competitivos para volver siempre a la bandeja de revisión; además, Paladín pasa a ordenarse por `Clasif`, oculta IFR/Elo en vista normal y añade vista técnica de cálculo para organizador/admin.
- Se añade importador operativo de CSV para reportes competitivos: `npm run import:competitive-reports` valida por defecto, `--apply` crea `CompetitiveMatchReport` pendientes y `--ensure-registrations` puede crear participantes manuales faltantes.
- Se cierra el alcance funcional actual de `BH-014`: se evita exponer un generador sintético en la página competitiva y se deja un CSV de fixture para importación futura controlada; se añade `npm test` con Vitest y pruebas unitarias de Liga, Paladín/Elo, deduplicación y empates; se reduce el ruido de las tarjetas móviles de `Partidas`.

## 2026-06-18

- Se añaden notificaciones competitivas a `BH-014`: organizadores/admins reciben aviso de reportes pendientes y el jugador que envió el reporte recibe aviso al aprobarse o rechazarse, usando las preferencias existentes.
- Se añaden a `BH-014` enlaces cruzados desde jugadores en clasificaciones/partidas hacia `Partidas` filtrada por jugador y un límite básico anti-spam de reportes por usuario/evento en el servicio competitivo común.
- Se amplía `BH-014` con estado y auditoría de partidas competitivas aprobadas: corrección/anulación desde el detalle, historial básico, y exclusión de partidas anuladas en clasificaciones, duplicados y exportaciones.
- Se amplía `BH-014` con unicidad de nombres de participantes por evento, filtros específicos en la hoja `Partidas`, métricas de líderes/última actualización, ayuda de criterios de cálculo y exportación CSV pública de hojas competitivas.
- Se añade a `BH-014` la vinculación de participantes manuales a usuarios registrados por correo desde la gestión de participantes, propagando `userId` a reportes y partidas competitivas del evento para evitar clasificaciones partidas.
- Se inicia la implementación de `BH-014`: formulario web de envío de resultados para jugadores inscritos, creación de `CompetitiveMatchReport` pendiente, aviso/bloqueo de duplicados de liga en envío/revisión y bloqueo definitivo al aprobar si ya existe una partida de liga entre los mismos jugadores en el evento.
- Se amplía `BH-014` con corrección de reportes pendientes desde revisión y página pública de detalle de partida aprobada con trazabilidad básica.
- Se crea `BH-014 - Página competitiva de liga` para capturar la siguiente fase: envío web, corrección de reportes, detalle/corrección de partidas aprobadas, duplicados de liga, filtros, exportación, auditoría, notificaciones y mejora móvil posterior a la funcionalidad.
- Se refina el criterio de `BH-010`: la liga estándar se centra en `Tabla Liga`; `Tabla Paladín`, pachangas y rendimiento general quedan como extensiones particulares del evento actual, no como requisito base de todas las ligas.

## 2026-06-16

- Se amplía `BH-010` con la primera vista web tipo hoja en `/eventos/[slug]/competitivo`: botón desde el evento, pestañas para `Tabla Liga`, `Tabla Paladín` y `Partidas`, tablas responsivas con búsqueda/ordenación mediante TanStack Table y datos calculados desde partidas aprobadas.

- Se inicia `BH-013` con una primera bandeja web de revisión por evento para reportes competitivos pendientes: acceso limitado a admin/organizadores, listado de contexto clave y acciones de aprobar o rechazar usando el servicio común; la edición previa a aprobar queda documentada para una iteración posterior.

- Se ajusta el bot de `BH-011` para validar facciones contra el catálogo compartido de `src/lib/games.ts` en `w40k`, `aos` y `tow`: el flujo guiado muestra lista numerada y el modo rápido exige nombres canónicos.

- Se implementa el flujo guiado de `BH-011`: sesiones persistidas en `TelegramBotSession`, soporte de botones/callbacks de Telegram, selección de liga/evento como primer paso, pachangas solo dentro de un marco con inscripción, validación de usuarios inscritos, facciones obligatorias para ambos jugadores, puntos como enteros no negativos sin asumir WTC y confirmación antes de crear `CompetitiveMatchReport`.
- Se completa la primera pasada de usabilidad del flujo guiado de `BH-011`: cancelación consistente, botón `Empezar de nuevo` y edición desde el resumen final para liga, rival, facciones, resultado, puntos y fecha.

## 2026-06-05

- Se mejora `BH-011` con botón `Conectar Telegram` en `Mi Perfil`: genera el código temporal, abre Telegram mediante deep link cuando está disponible y muestra el comando `/start` como alternativa copiable.
- Se registran pendientes de `BH-011` para pulir el bot: flujo guiado de `/resultado`, textos finales, validaciones de liga/rival/duplicados y aclaración de que cada jugador vincula su propio Telegram.
- Se crea `BH-013 - Gestión web de reportes de partidas competitivas` para la bandeja de revisión, corrección, aprobación y rechazo de reportes pendientes.

## 2026-06-04

- Se implementa la primera fase de `BH-010`: subdominio competitivo nuevo en Prisma, migración `20260604120000_competitive_matches_base`, inscripciones de evento, reportes pendientes/aprobados, partidas canónicas, jugadores por partida y crónicas múltiples por evento mediante `EventChronicle`.
- Se añade `src/lib/competitive-matches.ts` como servicio común para crear reportes, aprobarlos/rechazarlos y calcular proyecciones de `Tabla Liga` y `Tabla Paladín`; `BH-011` queda orientada a reutilizar este servicio desde Telegram.
- Se ajusta `BH-010` con el Apps Script real de Elo/IFR: Elo inicial 1500, K 32, lambda IFR 5, deduplicación por pareja+fecha y `Elo Ajustado = Elo + IFR - 1500`. Las inscripciones quedan con estados `INSCRITO`, `PAGADO` y `CANCELLED`.
- Se completa el flujo mínimo de inscripción web de `BH-010`: panel de participantes en evento público, autoinscripción/cancelación, restricción de eventos solo socios y gestión de participantes por organizador/admin. La facción/lista queda como dato opcional en inscripción.
- Se amplía el ciclo de eventos de `BH-010` con `registrationClosesAt`, estados `PREPARATION` y `IN_PROGRESS`, estado público calculado por fechas y cierre automático de nuevas inscripciones al llegar al cierre configurado o, si no existe, al inicio del evento.
- Se endurece el dominio competitivo de `BH-010`: las partidas/reportes base no pueden persistirse incompletos y `factionLabel`/`score` son obligatorios por jugador.
- Se inicia `BH-011` con primera fase de Telegram: webhook seguro, generación de código temporal de vinculación, uso de `Account(provider = "telegram")`, comando `/resultado` multilínea y creación de `CompetitiveMatchReport` pendiente por el canal `TELEGRAM`.
- Se inicializa CodeGraph en el repo para mantener indice estructural disponible durante iteraciones de trabajo.
- Se crea `BH-010 - gestión integral de liga 40K desde eventos` para capturar el frente futuro de inscripciones reales, evolución/clasificación de liga, envío autónomo de resultados por web o bots y relación evento-crónicas 1:N.
- Se amplía `BH-010` con el esquema real de hojas: `Tabla Liga`, `Tabla Paladín` y `Partidas`; el registro de partidas queda como fuente canónica y las clasificaciones como vistas calculadas.
- Se crean `BH-011` y `BH-012` para separar bot de Telegram y bot de WhatsApp como tareas independientes.

## 2026-05-27

- Se marca `BH-004 - notificaciones de juego organizado` como `done` al considerar completo el bloque funcional principal, dejando las correcciones menores futuras para incidencias concretas o tareas separadas.
- Se marca `BH-007 - bugs y glitches de juego organizado` como `done`; la estabilizacion general del modulo queda cerrada y el foco futuro pasa a proximas tareas o incidencias especificas.

- Se crea `BH-009 - estructura operativa para Codex` para adaptar una propuesta tipo Claude Code al flujo real de este proyecto.
- Se anaden `AGENTS.md`, `web/AGENTS.md` y `web/docs/ai/` con reglas, workflows y perfiles de agentes opcionales.
- Se fija explicitamente que `web/scripts` queda reservado para scripts de producto, datos, migraciones u operacion de la web; no para helpers exclusivos de Codex.

- Se revisa y amplía `BH-004 - notificaciones de juego organizado` con una definicion funcional bastante mas concreta.
- Se fija `push` como canal prioritario, `email` como canal opcional activable y `Telegram` o `WhatsApp` como ampliaciones futuras fuera del plan inmediato.
- Se cierra que al aceptar una propuesta deben notificarse tambien las propuestas descartadas automaticamente del mismo slot.
- Se registra en backlog que el objetivo actual de notificaciones cubre fases 1 a 4: notificacion interna, correo opcional, preferencias y recordatorios, avisos por compatibilidad y push web.
- Se actualiza `current.md` para reflejar que `BH-004` ya no esta bloqueada por falta de definicion funcional base, sino por la futura concrecion tecnica de persistencia, entrega y UI minima.
- Bajo el supuesto operativo de que el resto de juego organizado ya esta funcionalmente terminado salvo correcciones menores, `BH-005` y `BH-006` pasan a `done` y `BH-007` pasa a `in_progress` como bolsa activa de estabilizacion menor.
- Arranca la implementacion de `BH-004` con una primera iteracion real de fase 1: nuevos modelos Prisma para notificaciones por usuario, preferencias y entregas externas; helpers de notificacion; APIs en `/api/me`; centro de notificaciones en la navegacion; y enganche del flujo de propuestas enviadas, aceptadas, rechazadas y descartadas por aceptacion ajena.
- Se amplia `BH-004` con fases posteriores: recordatorios configurables de partidas, avisos por ofertas compatibles con horario habitual, PWA manifest, service worker, API de suscripcion push, envio push con `web-push` y endpoint `/api/notifications/dispatch-reminders`. Las migraciones `20260527170000_user_notifications_phase1` y `20260527183000_notifications_push_reminders` quedan aplicadas en la BD Docker local.
- Se generan claves VAPID locales, se configuran en `web/.env`, se documentan las variables en `.env.example` con `mailto:no-reply@bilbohammer.es` para produccion y se recrea el contenedor `web` para que la API pueda validar push. Queda pendiente la prueba manual del permiso push real desde navegador/dispositivo.
- Se estabiliza la primera prueba de notificaciones en produccion: el centro de notificaciones queda adaptado a movil, los ajustes sustituyen a la lista en vez de extenderla, se anade borrado/ocultacion de notificaciones visibles, se notifica la cancelacion de partidas confirmadas y se corrige el estado `Push en este dispositivo` para usar la suscripcion local real.
- Se documenta la limitacion observada en Android/FCM: si una demo externa de Web Push tambien falla con `AbortError` o `Registration failed - push service error`, el bloqueo esta en dispositivo/red/navegador y no en Bilbohammer. La UI incorpora mensaje contextual y accion `Reparar` para limpiar service worker/suscripcion y reintentar tras cambiar WiFi/datos, VPN o DNS privado.

## 2026-05-26

- Se confirma que el backlog operativo vive en `web/docs/backlog/` y no en una carpeta `docs` de raiz de proyecto.
- Se crea `BH-008 - vista publica de mesas por QR` para capturar la peticion de APIficar informacion de mesas con pagina simple por URL fisica.
- Se actualizan `inbox.md` y `current.md` para reflejar la nueva tarea y su encaje respecto a `BH-005` y `BH-006`.
- Se anade una referencia explicita en `web/docs/README.md` para localizar rapidamente el backlog desde futuras sesiones.
- Se incorpora en `backlog/README.md` un protocolo rapido para gestionar peticiones futuras sin perder trazabilidad.

## 2026-05-15

- Se revisa el backlog local frente al estado real del repo para alinear documentacion y trabajo en curso.
- Se confirma que el frente activo real es `BH-006 - conectar busqueda de partidas y gestion de mesas`, aunque hasta ahora no estuviera marcado como `in_progress`.
- El repo ya contiene implementacion relevante del flujo de juego organizado: propuestas de slot, aceptacion o rechazo de propuestas, calendario unificado, pagina de mis partidas, disponibilidad recurrente, publicacion semanal, cancelacion de partidas y limpieza de historico.
- Se constata que `BH-005 - pulir el apartado de mesas` todavia no muestra avance equivalente en el arbol de cambios actual.
- Se constata que `BH-001 - corregir el estado reflejado en el panel admin` sigue pendiente porque `/admin` continua mostrando copy desactualizada.

## 2026-05-09

- Se crea la estructura inicial de backlog en `web/docs/backlog/`.
- Se fijan convenciones para ideas, tareas, foco actual y registro de trabajo.
- Se crean las primeras tareas semilla a partir del analisis del panel admin y gestion documental.
- Se incorpora `juego organizado` como frente principal pendiente y se descompone en tareas de notificaciones, mesas, integracion y correccion de bugs.
- Se registran en `inbox` varias lineas futuras: placeholders, secciones de juegos, redes sociales, bloque de socios en inicio, limpieza de datos de prueba y revision final global.
