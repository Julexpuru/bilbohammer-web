# BH-040 · Enviar una partida a varias ligas compatibles

Estado: in_progress
Tipo: feature
Prioridad: P2
Área: eventos
Owner: shared
Origen: solicitud del usuario
Última actualización: 2027-01-02

## Contexto

Una partida física de 40K podría contar en Paladín 2027 y Villano con un solo envío. La convivencia debe servir también entre ligas continuas y combinarse con [BH-039](BH-039-clasificatoria-playoffs.md). Se ha confirmado la elección del tipo de partida por destino, incluidos playoffs.

## Entrega del 2 de enero

- El gestor vincula ligas desde Competitivo. Cada autorización se representa por una dirección de LeagueLink. La convivencia exige ambas direcciones. El envío web y el flujo guiado de Telegram comprueban participantes, fechas y opciones por destino. Ante una liga aprobada previa solo se permite pachanga o un cruce de playoff válido.
- Los reportes de una partida se crean en una transacción con un identificador común de envío. Conservan resolución y auditoría locales. La web muestra el estado por liga. Se avisa a los organizadores de los destinos relacionados si se corrige o anula un resultado. No hay propagación automática.
- Cuando los modos de puntuación difieren, la web solicita el segundo marcador. El bot guiado remite a la web para ese caso. El mensaje rápido de Telegram sigue siendo individual.
- Pendiente de ampliación el alta de un destino después de enviar, la conciliación versionada de discrepancias y el recuento deduplicado en estadísticas globales. La primera versión agrupa por identificador de envío, sin entidad adicional de partida física. Revisar permisos y experiencia en navegador y bot real.

## Configuración y envío

1. En creación o edición, seleccionar «Convive con» entre ligas del mismo juego con fechas compatibles. Guardar la solicitud al crear el evento. Requerir autorización de ambas organizaciones, en un paso si el gestor controla las dos. Una relación por pareja, visible desde ambos lados, con vigencia, fases y clases de partida admitidas por cada destino. Permitir varias relaciones explícitas. A con B y B con C no implica A con C. Exigir compatibilidad mutua de todos los destinos seleccionados.
2. Se permite que una eliminatoria válida en una liga sea liga o pachanga en otra. La selección es independiente y editable por destino. Los pases, resoluciones administrativas e incomparecencias no se comparten.
3. Al indicar jugadores y fecha, mostrar «Contar también en…» sin marcar. Incluir solo eventos visibles para el remitente. Comprobar en servidor juego, vínculo, fechas de juego y envío, permisos, identidades de ambos inscritos, grupo o cruce, facciones y restricciones deportivas. Explicar impedimentos visibles sin revelar inscripciones privadas. Si un invitado no tiene correspondencia inequívoca, exigir vinculación antes de compartir.
4. Recoger una sola vez jugadores, facciones reales, fecha y marcador original con su unidad. Pedir por separado ronda, cruce, modalidad y campos adicionales de cada liga. Mostrar el resultado que recibirá cada una. Si una exige 0–100 y otra suma 20, convertir solo con una regla acordada y datos suficientes. No reconstruir un marcador original a partir del WTC. Si faltan datos, pedirlos o desmarcar el destino. Evitar copiar notas privadas.
5. Revalidar al enviar. Crear todos los reportes seleccionados en una transacción. Si uno deja de ser válido, conservar el formulario y ofrecer reenviar solo a los válidos con confirmación. Tras el envío, mostrar estado, enlace y motivo de rechazo por destino. Desactivar la convivencia impide nuevos envíos conjuntos y conserva lo enviado. No importar automáticamente partidas anteriores.

## Ejemplos y excepciones

| Situación | Resultado propuesto |
|---|---|
| Ambos inscritos, mismo grupo en Villano y primer duelo válido en las dos | Un envío, dos reportes vinculados. Cada tabla cambia cuando su organización aprueba. |
| Grupos distintos o clasificatoria cerrada en Villano | Ofrecer solo Paladín si es válida. Si se empezó en Villano, permitir cambiar el destino principal expresamente. |
| Ya jugaron en Paladín | Bloquear segunda partida de liga allí. Si sus bases admiten pachanga, ofrecerla explícitamente y explicar su efecto. Mantener el reporte de Villano si es válido. |
| Revancha en semifinales de Villano | Permitir compartir y validar Paladín desde cero. El desempate administrativo del cruce no cambia el resultado deportivo en Paladín. |
| Gestor de una sola liga registra a terceros desde la web | Aplicar BH-025 solo donde tenga permiso y no participe. El otro reporte sigue su propia revisión si está autorizado a enviarlo. |
| Una liga rechaza o anula | Mantener la otra. Separar infracción local de error común. Avisar a la otra organización si se cuestionan jugadores, fecha, marcador o existencia de la partida. |
| Corrección común después de aprobar | Registrar propuesta versionada y avisar a cada destino. Cada gestor valida su efecto, con revisión de cuadros afectados según BH-039. Mostrar discrepancia hasta resolver. Ningún gestor modifica resultados de otra liga. |
| Se olvidó marcar una liga | Como ampliación, añadir un destino desde la partida original con permiso, plazo, vínculo y validaciones vigentes. No crear otra partida física. |

## Particularidad de Paladín

Actualmente la tabla Liga solo puntúa partidas de liga aprobadas. El cálculo Paladín recibe también pachangas aprobadas, deduplica por pareja y día UTC y depende del orden de juego para Elo. Por ello una pachanga puede afectar a Paladín y dos partidas reales el mismo día pueden contar una sola vez en esa tabla. Mantener la regla vigente salvo decisión expresa para 2027. Mostrar una advertencia antes de enviar y distinguir «aprobada» de «computada». Revisar fechas cercanas a medianoche y no alterar el orden histórico al vincular partidas.

## Notas técnicas

- En `prisma/schema.prisma` cada reporte tiene un evento y la partida aprobada tiene un `sourceReportId` único. Conservar ese flujo. Añadir una entidad de partida física con identificador común, datos originales versionados y destinos únicos por evento. Cada destino conserva reporte, revisión, cálculo y auditoría locales. Los envíos antiguos de una liga siguen funcionando sin vínculo. No fusionar por coincidencia de nombres o fechas.
- El mensaje externo ya es único por canal e identificador. Registrar la recepción una vez y asociar sus destinos, sin repetir la misma clave en varios reportes. Usar clave de idempotencia también en web. Proteger por transacción la plaza de cada cruce y la unicidad deportiva local. Detectar reportes cruzados de ambos jugadores, incluso con orden inverso. Señalar posibles duplicados antes de aprobar sin descartar revanchas legítimas.
- Centralizar validación en el servicio competitivo, incluida la edición posterior. Registrar actividad y límites de envío sin multiplicar artificialmente los intentos del usuario. Enviar notificaciones tras confirmar la transacción, solo a gestores del destino pendiente. Respetar visibilidad por evento en exportaciones e historial. Contar una partida física en estadísticas globales de actividad y una participación por liga en informes deportivos.
- Entrega inicial web, con Telegram manteniendo envío individual y las mismas restricciones de fase. Añadir después selección múltiple en el bot con resumen y confirmación. Probar también el registro administrativo y el comportamiento con vínculos desactivados.

## Criterios de aceptación

- Probar en ambos sentidos Paladín y Villano, una tercera liga sin relación directa, un jugador no inscrito, cambio de grupo, fecha límite, marcador incompatible y liga privada.
- Simular doble clic, reintento de Telegram, envío inverso del rival, aprobación simultánea y cierre durante el envío. No generar duplicados ni envíos parciales silenciosos.
- Verificar aprobación y rechazo independientes, correcciones con cuadro ya publicado, exportaciones separadas y una sola partida en el recuento global. Comparar tablas históricas de Paladín antes y después.

## Historial

- 2027-01-02 · Reglas confirmadas e implementación inicial de envíos múltiples y revisión independiente.
