# BH-022 - Eventos narrativos modulares

Estado: in_progress
Tipo: feature
Prioridad: P2
Área: eventos
Owner: shared
Origen: propuesta de socio y encaje acordado con el usuario
Última actualización: 2026-12-08

## Contexto y decisiones

- Añadir Narrativo al selector y filtros de tipos de evento. Campaña, capítulos, generales y mapa se integran como pestañas específicas de la ficha; se mantiene la galería del evento.
- Módulos de capítulos, generales y mapa activables por la organización. El trasfondo es texto independiente.
- Los capítulos tienen orden y estado de publicación. La organización gestiona la campaña y crea las fichas; cada jugador con inscripción activa vinculada puede editar sus generales y publicar cambios directamente. Una inscripción cancelada pierde ese permiso. Una ficha puede no estar vinculada a un usuario.
- El mapa inicial admite imagen y marcadores de generales con posición manual en coordenadas relativas. La organización selecciona el general y pulsa en el mapa o introduce coordenadas. El estado actual no aplica reglas de juego ni conserva historial.
- Los datos competitivos se ofrecen en ligas y torneos; la revisión de reportes competitivos queda deshabilitada para eventos narrativos hasta definir su posible aplicación.
- Las imágenes se suben a R2. El organizador sube el fondo y los retratos; un jugador vinculado puede subir el retrato de su general. Las imágenes pueden indicarse también por URL.

## Comprobación pendiente

- Validaciones locales: `npm run lint`, `npm run build` y `npx tsc --noEmit` completados. `npm run migration:guards` no pudo conectar con `db:5432`; no se ha aplicado la migración ni se ha probado el flujo con datos reales.
- Aplicar la migración en un entorno de desarrollo identificado y verificar el recorrido completo en navegador: creación, filtros, módulos, borradores, permisos, cargas y colocación de marcadores en ordenador y móvil.
- Comprobar que los permisos de visibilidad del evento y la galería satisfacen las necesidades concretas de la campaña.

## Evolución posterior a valorar con el usuario

- Regiones poligonales, capas de color, puntos de interés y edición visual más completa.
- Historial o instantáneas del mapa por capítulo, y comportamiento al sustituir la imagen de fondo.
- Encuadre personalizable de retratos, entradas de evolución separadas y ordenadas, fotos adicionales, moderación, edición táctil y mejoras de accesibilidad.
- Definir si se necesitan varias galerías, mapas, reglas de juego, participantes sin cuenta o formularios específicos para distintas campañas.

## Historial

- 2026-11-18: propuesta recogida en inbox y estudiado el encaje técnico.
- 2026-12-08: el usuario confirma el nuevo tipo y autoriza una primera versión; se inicia implementación y se mantienen las funciones complejas para revisión posterior.
- 2026-12-08: tras revisar la web, se integran los módulos narrativos en las pestañas de evento, se acotan los accesos competitivos y se prioriza el nick en la gestión de participantes sin modificar el nombre guardado.
