# BH-022 - Eventos narrativos modulares

Estado: in_progress
Tipo: feature
Prioridad: P2
Área: eventos
Owner: shared
Origen: propuesta de socio y encaje acordado con el usuario
Última actualización: 2026-12-19

## Contexto y decisiones

- Añadir Narrativo al selector y filtros de tipos de evento. Campaña, capítulos, generales y mapa se integran como pestañas específicas de la ficha; se mantiene la galería del evento.
- Módulos de capítulos, generales y mapa activables por la organización. El trasfondo es texto independiente.
- Los capítulos tienen orden y estado de publicación. La organización gestiona la campaña y puede crear y vincular fichas. Cada participante con inscripción activa y sin general vinculado puede crear el suyo con retrato incluido. Después puede editar sus fichas. Una inscripción cancelada pierde ese permiso.
- El mapa admite imagen y marcadores de generales con posición manual en coordenadas relativas. La organización crea regiones poligonales, nodos y conexiones explícitas dirigidas o bidireccionales, con tipo, icono y descripción; no se aplican reglas automáticas del juego.
- Fondo configurable desde el mapa (opacidad, brillo y contraste); al sustituirlo se conservan coordenadas y se advierte del posible desajuste. Los cambios requieren guardado explícito y cuentan con control de versión para evitar sobrescrituras.
- Instantáneas completas y de solo lectura con fondo, estilo, elementos, conexiones y marcadores. Pueden vincularse a un capítulo publicado; por ahora no hay restauración. El historial conserva la dirección de la imagen, por lo que su disponibilidad depende del almacenamiento correspondiente.
- Los datos competitivos se ofrecen en ligas y torneos; la revisión de reportes competitivos queda deshabilitada para eventos narrativos hasta definir su posible aplicación.
- Las imágenes se suben a R2. El organizador sube el fondo y los retratos; un jugador vinculado puede subir el retrato de su general. Las imágenes pueden indicarse también por URL.

## Comprobación pendiente

- Editor del mapa: pasan lint, compilación y 8 pruebas automatizadas; `migration:guards` no puede conectar con `db:5432` y Docker local no está disponible. Migración `20261208110000_narrative_map_editor` pendiente de aplicar y validar en una base identificada; falta probar el editor, las instantáneas y R2 en navegador.
- Validaciones locales: `npm run lint`, `npm run build` y `npx tsc --noEmit` completados. `npm run migration:guards` no pudo conectar con `db:5432`; no se ha aplicado la migración ni se ha probado el flujo con datos reales.
- Aplicar la migración en un entorno de desarrollo identificado y verificar el recorrido completo en navegador: creación, filtros, módulos, borradores, permisos, cargas y colocación de marcadores en ordenador y móvil.
- Comprobar que los permisos de visibilidad del evento y la galería satisfacen las necesidades concretas de la campaña.

## Evolución posterior a valorar con el usuario

- Validar con campañas reales la creación y edición del mapa, especialmente en móvil y con tecnologías de asistencia. Los polígonos se redibujan completos; queda por valorar edición individual de vértices, zoom, restauración de instantáneas y ubicación manual de las líneas de conexión.
- Encuadre personalizable de retratos, entradas de evolución separadas y ordenadas, fotos adicionales, moderación, edición táctil y mejoras de accesibilidad.
- Definir si se necesitan varias galerías, mapas, reglas de juego, participantes sin cuenta o formularios específicos para distintas campañas.

## Historial

- El 19 de diciembre de 2026 se habilita el alta del primer general por el participante. La web lo vincula a su inscripción y comprueba que no exista otro al guardar, incluso en envíos simultáneos.

- 2026-11-18: propuesta recogida en inbox y estudiado el encaje técnico.
- 2026-12-08: el usuario confirma el nuevo tipo y autoriza una primera versión; se inicia implementación y se mantienen las funciones complejas para revisión posterior.
- 2026-12-08: tras revisar la web, se integran los módulos narrativos en las pestañas de evento, se acotan los accesos competitivos y se prioriza el nick en la gestión de participantes sin modificar el nombre guardado.
- 2026-12-08: se plantea ampliar el mapa con regiones, nodos, conexiones e instantáneas para campañas de distintos juegos; el encaje técnico y la interfaz quedan pendientes de concreción.
- 2026-12-08: se implementa una primera versión del editor SVG, ajustes del fondo y consulta de instantáneas; requiere migración y validación funcional con datos y almacenamiento reales.
