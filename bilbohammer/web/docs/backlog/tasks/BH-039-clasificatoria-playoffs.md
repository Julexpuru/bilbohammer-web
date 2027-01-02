# BH-039 · Ligas con clasificatoria y playoffs

Estado: in_progress
Tipo: feature
Prioridad: P2
Área: eventos
Owner: shared
Origen: solicitud del usuario
Última actualización: 2027-01-02

## Contexto

Se pide una clasificatoria por tiempo y grupos, N plazas por grupo, cruces editables y un posible cuadro para quienes queden fuera. Debe servir para Villano de 40K y para adaptar AoS Anarka 26/27 en curso. El [envío a varias ligas](BH-040-partidas-varias-ligas.md) es independiente. La organización ha aceptado el análisis con las precisiones que se recogen aquí.

## Entrega del 2 de enero

- En creación y edición, marcar la opción de configurar competición al guardar. También se accede desde Competitivo. La convivencia se gestiona ahí aunque la liga siga siendo continua.
- Villano usa General con victoria 3, empate 1 y derrota 0 en grupos. Se conserva una sola partida de liga por pareja en toda la clasificatoria. Se avisa antes de enviar y las repeticiones se registran como pachanga. Un cruce asignado admite revancha.
- Anarka mantiene el formato y su histórico. En playoffs sigue el cuadro común. Para desempatar en AoS se comparan puntos o diferencial, después tácticas completadas y por último se resuelve manualmente. Basta con indicar victoria o derrota. Un 10–10 WTC no sustituye al ganador del cruce.
- La organización genera un borrador, revisa el histórico y confirma la apertura. Los grupos guardan cambios con fecha efectiva y el corte congela sus tablas. La clasificación global anterior sigue disponible como resumen. Los cuadros admiten cambios iniciales, reordenación de ganadores entre rondas completas, pases, plazos y decisiones administrativas. La final determina automáticamente el ganador.
- Migración aditiva `20270102120000_league_playoffs`. Cada evento tiene una temporada opcional con estado JSON versionado y revisiones. Los resultados siguen en las tablas competitivas. No se convierte ningún evento automáticamente.

## Gestión y consulta de playoffs

- Si hay más de un grupo, cada grupo tiene pestaña, posiciones y CSV propios. Se mantiene la tabla global antes de Partidas. Al entrar sin pestaña explícita se muestra el grupo del inscrito activo o el primero si no hay asignación. En borrador solo los gestores acceden a las hojas por grupo.
- Una vez iniciados los playoffs publicados se abre el cuadro del jugador. Playoffs y Consolación tienen pestañas independientes cuando existen los dos. Por defecto se muestra el principal para visitantes y participantes sin cuadro. Un enlace explícito a una pestaña conserva prioridad.

- Solo quienes pueden gestionar el evento acceden a la página de organización. El motivo es opcional. Se registra siempre la acción, el usuario y el momento.
- Desde el borrador se pueden simular los cruces sin cerrar la fase. Durante la clasificatoria se pueden editar las fechas, el margen de envío, los mínimos y las plazas. El cierre fija los clasificados.
- La publicación habilita la pestaña Playoffs en Datos competitivos. Es la pestaña inicial al comenzar la fase, salvo selección explícita de otra hoja. Sin fecha propia de inicio, se abre por defecto al publicar. Los cuadros ya publicados conservan sus datos.
- Se puede ajustar el calendario de playoffs sin alterar los cruces. Las fechas son opcionales, inclusivas y compatibles con los plazos particulares. No pueden excluir resultados existentes ni reportes pendientes.

## Límites de la primera entrega

- Zona Europe/Madrid y fechas por día. La organización puede cerrar manualmente desde el último día, incluso si queda margen de envío. Revisar los empates deportivos y revisar los ajustes al publicar. La selección de reservas y voluntarios es manual. Los cuadros requieren dos participantes como mínimo.
- Anarka con histórico empieza en un único grupo. La simulación usa los mismos resultados y cálculo que la tabla actual. Falta comparar la exportación y resolver posibles identidades históricas en el evento real. Paladín sigue continua.
- Antes de corregir un resultado con dependencias hay que resolver los reportes y anular los cruces posteriores afectados en orden inverso. No se implementa una reconstrucción automática. Quedan pendientes los avisos a jugadores por cambios de cuadro, la exportación agrupada y las comprobaciones en navegador y Telegram real.

## Configurar una liga

Separar tres decisiones en el formulario de creación y edición.

| Decisión | Opciones y efecto |
|---|---|
| Nombre público | El título del evento identifica temporada y liga. Villano puede tener nombre propio sin programar una nueva fórmula. |
| Reglamento | Conservar el catálogo de BH-023 y sus restricciones de juego. General usa 3/1/0, Anarka usa WTC y pintura, Paladín conserva su cálculo. |
| Estructura | Liga continua por defecto o «Clasificatoria con playoffs» para ligas de cualquier juego. Activar la estructura añade grupos, plazos, corte y cuadros. |

Paladín 2027 seguirá continua. Villano usará la estructura nueva con puntuación General. AoS Anarka 26/27 mantendría su identificador de formato y nombre, con la estructura nueva cuando la organización confirme la conversión. Para una futura Paladín con grupos, calcular Elo y fórmula dentro de cada grupo y fijar si entran pachangas antes de abrir. Evitar ofrecer combinaciones sin un cálculo definido.

## Recorrido de la organización

1. **Borrador.** Definir inicio, fin, zona horaria, margen de envío, grupos, N, mínimo de partidas para optar al corte, desempates, reglas de cruces y consolación. Mostrar una simulación con inscritos actuales y advertir si el calendario o los cupos son inviables. Publicar las bases y guardar su versión.
2. **Clasificatoria abierta.** Un grupo por defecto. Con varios, repartir inscritos activos aleatoriamente en tamaños que difieran como máximo en uno, guardar el reparto y permitir intercambios antes de publicar. Ofrecer asignación manual y avisar de desequilibrios. Cada participante ocupa un solo grupo a la vez. Usar la inscripción como identidad deportiva y resolver invitados sin depender del nombre visible.
3. **Partidas.** Propuesta inicial de calendario libre dentro del grupo, como máximo una puntuable por pareja durante la clasificatoria. Mostrar rivales disponibles y pendientes. No exigir completar todos los cruces salvo que las bases lo indiquen. Una pachanga entre grupos no da puntos de grupo con el baremo general. Reservar jornadas obligatorias e ida y vuelta para una ampliación.
4. **En revisión.** Al vencer el plazo termina el juego puntuable. Usar la fecha de juego, con el último día local incluido si se recogen fechas sin hora. Admitir dentro del margen envíos de partidas jugadas en plazo. La aprobación puede llegar después. Impedir el cierre con reportes relevantes pendientes, identidades ambiguas o empates decisivos. Permitir ampliar el plazo con motivo opcional.
5. **Corte confirmado.** Mostrar tabla por grupo, incluidos inscritos sin partidas, bajas, excluidos, motivos y reservas. Guardar una versión con resultados de origen, reglas, posiciones, elegibles, sustituciones y autor. Generar los cuadros en borrador. Hasta publicarlos, permitir reabrir, invalidar el borrador y recalcular expresamente.
6. **Playoffs publicados.** Mostrar en la ficha del jugador cuadro, ronda, rival, plazo y acción para reportar. Publicar por separado clasificaciones congeladas, cuadro principal y consolación. Las partidas eliminatorias nunca suman a la clasificatoria. Cerrar cada cuadro por separado y finalizar la liga cuando todos los activos estén resueltos.

## Movimientos y elegibilidad

| Caso | Tratamiento propuesto |
|---|---|
| Alta tardía | Asignación desde su entrada, sin puntos ficticios. Avisar si ya no puede alcanzar el mínimo. |
| Cambio sin resultados | Traslado inmediato, revisando reportes pendientes y emparejamientos afectados. |
| Cambio con resultados | Registrar grupo anterior, nuevo y fecha efectiva. Por defecto el jugador conserva sus puntos y los rivales los suyos. Cada jugador aparece una vez en su grupo vigente. La partida conserva el grupo de origen. Validar por pertenencia en la fecha jugada y mantener el límite por pareja en toda la fase. |
| Grupos con calendarios desiguales | Antes del traslado mostrar ambas tablas simuladas, rivales aún disponibles y máximo de partidas alcanzable. El arrastre puede dar ventaja. Exigir confirmación motivada o bloquear el traslado si las bases exigen calendarios idénticos. En formatos que dependen de la fuerza del rival, definir el recálculo antes de permitir traslados con resultados. |
| Baja o expulsión | Conservar resultados, marcar fuera de concurso y ofrecer la plaza al siguiente elegible del grupo. Una sustitución por otra persona no hereda puntos. Una corrección de identidad conserva el historial. |
| Renuncia tras el corte | Antes de jugar, promover reserva del mismo grupo y retirar su plaza de consolación. Si ya jugó en ese cuadro, impedir doble participación y resolver por incomparecencia o revisión excepcional. |

Separar el mínimo para premios existente del mínimo clasificatorio. Recomendar al menos una partida para avanzar en nuevas ligas, configurable. Aplicar primero elegibilidad y después tomar los N mejores de cada grupo. Si faltan elegibles, dejar vacantes explícitas. Solo redistribuir entre grupos con una regla previa, especialmente si tienen tamaños distintos. No comparar sumas brutas entre grupos desiguales para adjudicar plazas extra.

Mantener el orden de cada reglamento. Si el último criterio es alfabético, usarlo para visualización y pedir resolución deportiva cuando afecte a plazas, pases o cruces. Ofrecer desempate jugado, sorteo registrado o resolución motivada según bases. Mostrar el motivo junto al corte, sin cambiar el marcador histórico.

## Cuadros y edición

- Eliminación directa a una partida. Con grupo único, sembrar por posición, separando a los dos primeros hasta la final. Con dos grupos y dos plazas, A1 contra B2 y B1 contra A2. Para más grupos, ofrecer plantilla con casillas por grupo y puesto, priorizar primeros contra últimos y evitar repetir grupo en primera ronda cuando sea posible. Mostrar los conflictos antes de publicar. Permitir asignar cruces manualmente desde cero.
- Ejemplo con 23 inscritos en grupos de 8, 8 y 7 y dos plazas por grupo. Pasan seis al principal. En un cuadro de ocho hay dos pases directos, nunca puntos de partida. Una opción es dar pase a A1 y B1 por sorteo entre los tres primeros, jugar C1 contra A2 y B2 contra C2 y cruzar sus ganadores con B1 y A1 respectivamente. La organización debe publicar cómo se reparten esos pases.
- Con cero elegibles, cancelar o reabrir. Con uno, pedir decisión expresa sobre proclamación o cancelación. Con dos, final directa. Para cualquier otro tamaño completar hasta la siguiente potencia de dos, sin enfrentar dos huecos. Distinguir pase, retirada, descalificación e incomparecencia de una victoria jugada.
- Consolación opcional e independiente. Admitir a todos los restantes elegibles que acepten o limitar a M según cupos y orden publicados. En el ejemplo quedarían hasta 17, con 15 pases en un cuadro de 32. Mostrar este efecto antes de elegir. Si la prioridad es garantizar varias partidas, ofrecer en una fase posterior rondas de colocación o grupos secundarios. La eliminación simple solo garantiza una partida si hay rival disponible. El ganador de consolación recibe su propia distinción y no disputa el título principal.
- Cada cruce tiene dos plazas procedentes de clasificados, ganadores previos o asignaciones manuales, plazo y resolución. Validar rivales, cuadro, dependencias sin ciclos, ausencia de duplicados y una única resolución activa. Solo una aprobación válida o decisión administrativa hace avanzar. En empate, mantener pendiente hasta desempate según bases. Un 10–10 WTC puede requerir un vencedor separado del resultado. Conservar los intentos de desempate.
- Permitir intercambiar plazas libres, rehacer una ronda aún no jugada, cambiar fechas y resolver incidencias. Si ya hay reportes, exigir su revisión antes de sustituir a nadie. Al corregir o anular, mostrar los cruces dependientes y bloquear su avance. Si no se jugaron, regenerar solo los afectados tras confirmación. Si ya se jugaron, exigir resolución explícita para conservar el cuadro por decisión deportiva o invalidar y repetir lo afectado. Conservar versiones, resultados anulados y avisar a implicados. Nunca regenerar todo al guardar.
- Reservar cambios estructurales a gestores del evento. Registrar autor, momento, motivo opcional y antes/después. Separar la explicación pública de las notas privadas. Proteger publicaciones y aprobaciones concurrentes mediante versiones y transacciones.

## Transición de Anarka y ligas existentes

1. Migración aditiva. Las ligas sin configuración siguen el recorrido actual, incluida la excepción histórica de Paladín. Conservar URL, identificadores, inscripciones, reportes, auditoría y configuración. No inferir estructura por título ni modificar la migración de BH-029.
2. Ofrecer conversión voluntaria con vista previa. Para Anarka proponer un grupo único desde el inicio real, incluir las partidas de liga aprobadas y mantener aparte pachangas, anuladas y pendientes. Conciliar jugadores históricos sin inscripción, bajas y nombres repetidos. Si ya había grupos reales, pedir asignación histórica y resolver cruces entre grupos antes de activar.
3. Mantener GW de 0 a 100, WTC directo que suma 20, conversión vigente, pintura individual y desempates. Comparar por jugador partidas, WTC, victorias, empates, derrotas, pintura, orden y exportación antes y después. No volver a convertir marcadores ni rellenar otra vez casillas de pintura. Separar premios de pintura de playoffs salvo decisión expresa.
4. Bloquear la activación ante diferencias inexplicadas. Confirmar fecha de corte, plazas y bases. Aplicar una sola vez, permitiendo repetir la simulación sin duplicar datos. Antes de resultados exclusivos de la estructura nueva, permitir desactivar conservando trazabilidad. Después, exigir revisión y plan de reversión. No se han comprobado datos reales.

## Notas técnicas y criterios de aceptación

- Revisar `src/lib/events/formats.ts`, `src/lib/competitive-matches.ts` y `prisma/schema.prisma`. Añadir configuración por evento, fases, grupos con pertenencias temporales, corte versionado, cuadros y cruces. Vincular reporte y partida a su fase y, si procede, cruce. El número de ronda visible es opcional y no identifica un cruce.
- Hoy la aprobación y la edición buscan una pareja en todo el evento. Mantener esa regla para ligas continuas, acotarla a clasificatoria y validar por cruce e intento en eliminatorias. Probar una revancha en la final, doble envío simultáneo y corrección de un semifinalista con final jugada.
- Compartir reglas entre web, Telegram, revisión, edición, exportaciones y aprobación automática de terceros. Si un canal no sabe seleccionar cruce, dirigir a la web antes de aceptar un reporte ambiguo. Probar un grupo, grupos impares, empate en el corte, traslado retroactivo, pendientes fuera de plazo, reservas, cuadro de seis y consolación desactivada.
- Entregar primero clasificación y conversión simulada, después corte y cuadro principal editable, finalmente consolación reutilizando el mismo sistema. Activar una liga real cuando esté disponible todo lo que exijan sus bases.

## Historial

- 2027-01-02 · Análisis, confirmación de las reglas de Villano y Anarka e implementación inicial. Pruebas automatizadas con PostgreSQL temporal y datos ficticios.
