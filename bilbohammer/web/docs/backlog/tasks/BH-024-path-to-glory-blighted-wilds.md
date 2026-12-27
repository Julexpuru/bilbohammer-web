# BH-024 - Path to Glory: Blighted Wilds

Estado: in_progress
Tipo: feature
Prioridad: P2
Área: eventos
Owner: shared
Origen: bases y roster de ejemplo facilitados por el usuario
Última actualización: 2026-12-27

## Revisión del 27 de diciembre de 2026

- Renombre identifica las unidades laureadas por nombre y tirada. La confirmación indica el paso y la corrección necesaria. Los borradores siguen admitiendo secuencias incompletas.
- Los selectores de senderos de unidad, avance y cambio admiten «Otro» y conservan texto libre. Ampliadas las sugerencias con los senderos adicionales de Blighted Wilds y los de Ascension y Ravaged Coast. Traducciones orientativas sujetas a las bases del club.
- Los errores de saldo identifican el movimiento que causa el déficit, los importes y una posible partida anterior sin contabilizar. Se mantiene el orden por fecha de juego, instante original de alta y, en caso de empate, identificador. Se muestra el alta en horario de Madrid.
- El relato compartido admite 30 000 caracteres. Lo editan los dos jugadores de la partida y la organización desde el historial, con comprobación de conflictos. Se conserva en el campo de notas del reporte sin cambiar el resultado ni las consecuencias. Sin migración.

## Alcance analizado

- Formato Narrativo + Age of Sigmar ya disponible. Reutilizar información del evento, capítulos, generales, galería e inscripciones; no crear clasificación competitiva.
- Descripción y recursos: bases editables y documentos anexos gestionados por organización; capítulos para avance de la historia.
- Generales conserva la cuadrícula y las fichas públicas de solo lectura.
- Army roster por participante y campaña. Quienes pueden ver el evento pueden consultar los rosters guardados. El jugador edita el suyo y la organización y administración pueden editar todos. Incluye facción, gran alianza, formación, ejército y general, escenografía de facción; regimientos, héroes y unidades con tamaño, puntos adquiridos, sendero, renombre, rango, habilidades, mejoras, heridas y cicatrices; saberes, hechizos, plegarias y manifestaciones; auxiliares, lugar y regimiento de Ghyran y Yunque de la Apoteosis. Soportar trasfondo e imágenes, elementos opcionales y progresión sin depender de un número fijo de filas.
- Puntos de gloria: libro mayor con fecha, concepto, cantidad y trazabilidad; saldo disponible y total histórico ganado son magnitudes distintas. Registrar bonificaciones, gastos y retiradas sin sobrescribir el historial.
- Partidas narrativas: fecha, participantes, plan de batalla, resultado, victoria mayor/menor, puntos de ejército y datos de recompensas; permitir repeticiones de contrincantes y planes. Reporte de jugador pendiente y revisión de organización; distinguir partidas de terceros registradas por organización. Evitar aplicar restricciones competitivas o puntuación 0-100 por defecto.
- Secuencia posterior: recompensas elegidas delante del rival; ganancias de gloria y renombre por unidad, guerreros laureados, senderos y ascensos, una expansión por batalla, retirada, cambios de general o sendero, descansos, heridas, cicatrices y curación. Ofrecer elección entre registro guiado de resultados resueltos en mesa y ayuda con cálculos, con tiradas manuales en ambas opciones. La relación entre aprobación y cambios del roster queda pendiente.
- El mapa específico de Blighted Wilds representa los planes, las sendas y la posición de cada general. El cierre de campaña por victoria en Pureza o putrescencia sigue a cargo de la organización.
- Cierre y premios: final por victoria en el plan final o plazo máximo; premios y votaciones potenciales, sin clasificación general. Acordar qué partes gestiona la web.

## Evidencia y cuestiones abiertas

- Las bases citan anexos «Sendas», «Battleplans», «Recompensas», «Senderos», «Saberes y mejoras», «Lugares de Ghyran», «Regimientos de Ghyran» y «Cicatrices de batalla»; no están entre los dos archivos recibidos. Evitar inventar su contenido.
- Confirmado por el usuario: el regimiento del general admite hasta cuatro unidades además del general; los demás admiten un héroe y hasta tres unidades. El Excel es una referencia de la campaña anterior y las nuevas bases prevalecen sobre él.
- La fórmula de puntos del Excel suma G22:G117, por lo que no incluye las filas del regimiento de Ghyran; su histórico de PG suma hasta C102 mientras el saldo suma hasta C296. No replicar esas limitaciones automáticamente: aclarar qué debe contarse.
- El ejemplo incluye una imagen incrustada de warscroll en Yunque, una tabla de puntos de destino y textos de trasfondo; las hojas Lugar y Regimiento de Ghyran están vacías. No asumir que sean modelos completos.
- Los puntos de renombre iniciales, rangos, puntos de gloria por valor del rival, bonificación por pintado y expansión se recogen en las bases, pero hay dados, decisiones y anexos que requieren resolución o datos adicionales.
- Aclarar la visibilidad de sendas ocultas, el alcance exacto de la opción de cálculos y qué se valida antes/después de aprobar una batalla.
- Guardar costes históricos de unidades: los cambios de puntos vigentes no deben modificar compras anteriores. Tratar tiradas físicas como resultados registrados salvo decisión posterior.

## Historial

- 2026-12-10: lectura de las 14 páginas de bases, incluida la tabla visual, y de las seis hojas del roster de ejemplo; análisis inicial y decisiones pendientes con el usuario.
- 2026-12-10: el usuario confirma consulta y edición de rosters por organización y administración, y elección entre registro guiado y cálculos asistidos con tiradas manuales.
- 2026-12-10: el usuario confirma la excepción del regimiento principal y la prevalencia de las nuevas bases; se inicia implementación hasta pruebas manuales.

## Primera implementación y pendientes

- Implementados roster privado por inscripción con autorización de participante u organización, unidad y regimientos, renombre y rangos, avisos de límites, campos de personalización, puntos de unidades y Lugar de Ghyran, libro de gloria y calculadora orientativa; la ficha pública del general se muestra como tarjeta desplegable sin exponer el roster.
- Implementados reportes narrativos repetibles y revisión, con avisos a organizadores y al remitente usando las preferencias existentes de reportes. La organización aprueba automáticamente sus registros de partidas entre terceros; sus propias partidas siguen pendientes.
- El historial y la revisión se integran en la pestaña «Partidas narrativas» del evento; el botón superior «Registrar partida» abre el formulario y «Revisar partidas» lleva a la organización a los reportes pendientes. Las antiguas direcciones de partidas redirigen a la pestaña.
- Si una inscripción tiene roster o partidas narrativas no se elimina físicamente: se indica cancelarla para preservar el historial. El esquema protege también las referencias.
- Implementado registro independiente y privado de la secuencia postbatalla para cada jugador, con modos manual y asistido. Sus notas y la calculadora todavía no aplican progresión ni puntos al roster: los movimientos y cambios se registran manualmente, y falta asociarlos de forma transaccional a la aprobación, evitar duplicaciones, permitir correcciones y construir cálculos por unidad.
- Pendientes: flujo de roster inicial para aprobación, adjuntos privados, historial de revisiones de roster, modelado estructurado completo de Yunque y anexos de Ghyran, catálogos y validaciones de facción; nodos y desbloqueos individuales, final de campaña y premios. No se inventan los anexos ausentes.
- La migración `20261210120000_ptg_rosters_and_battles` es nueva y está sin aplicar. Requiere probar con base real, R2, permisos y navegación en móvil antes de considerar terminada esta fase.
- Han pasado 19 pruebas automatizadas y comprobaciones de compilación; en este entorno no hay base PostgreSQL accesible, por lo que la migración, autorizaciones reales, notificaciones y flujo completo siguen sin validar en ejecución.

## Segunda etapa · 2026-12-19

- Ejército incluye datos, regimientos y saberes. Pestañas independientes para BattleScrolls, personalización y gloria. Se conservan las unidades, grupos, textos, importes y copias anteriores. El selector deriva de FaccionesAoS y del catálogo de perfiles. BH-028 incluye la migración a Khazalite Holds y la compatibilidad con copias antiguas.
- Cada subsección de BattleScrolls admite imágenes y notas enriquecidas. Consultar docs/r2-uploads.md para configurar el bucket privado. Las demás secciones del roster no lo requieren.
- Registrar partida recoge el resultado común. Cada participante y la organización pueden anotar y corregir sus consecuencias. El borrador pendiente se confirma expresamente tras aprobar la partida. Una partida rechazada no admite modificaciones ni aporta saldo. La confirmación posterior utiliza la clave de partida e inscripción y controla la versión y el saldo en una transacción. No se crean apuntes nuevos en el libro manual.
- La gloria es de solo lectura en el roster. Se suman los movimientos previos y una secuencia confirmada por partida aprobada. Las devoluciones aumentan el saldo, separadas de la gloria ganada. Las correcciones reemplazan la versión vigente. Sin auditoría de versiones anteriores. Comprobar si ya se apuntó una partida a mano antes de confirmar. Falta acordar la gestión de premios iniciales fuera de partidas.
- El modo asistido utiliza los puntos del rival y la perspectiva del participante. La secuencia captura las unidades al comenzar, permite tiradas de mesa, progresión, una expansión, retiradas, rituales y notas. Solo actualiza el historial de gloria. El jugador aplica los cambios a las fichas para evitar sobrescribir ediciones posteriores.
- Referencias consultadas el 19 de diciembre de 2026 en [Blighted Wilds](https://wahapedia.ru/aos4/the-rules/blighted-wilds/) y los índices de facción, por ejemplo [Lumineth](https://wahapedia.ru/aos4/factions/lumineth-realm-lords/#PATH-TO-GLORY). Sugerencias locales editables, con traducciones orientativas. No hay sincronización, validación exhaustiva de elegibilidad ni catálogo completo de perfiles, costes o habilidades individuales. Revisar los nombres con los anexos del club.
- Prevalecen las bases locales para expansión única por batalla, los 20 PG por pintado y la composición de regimientos. Se excluye al general de los laureados según el suplemento. Consultar si las recompensas específicas pueden retirar cicatrices pese a la permanencia indicada en el PDF.
- Pruebas en PostgreSQL temporal sobre el esquema anterior y en componentes a 320 y 360 píxeles con servicios simulados. Falta revisión funcional con dos participantes, organización y R2 real. Probar una partida pendiente, aprobación, corrección, repetición, rechazo y una secuencia antigua. Validar que el rival no ve los borradores.

## Consulta de rosters y partidas · 2026-12-19

- El roster se abre en modo lectura. «Editar roster» activa el formulario para el titular de la inscripción activa y la organización. Guardar o cancelar vuelve a la misma sección. Cancelar pide confirmación si se han hecho cambios.
- La lista incluye los rosters guardados, también los anteriores al cambio. El jugador encuentra el suyo en primer lugar aunque todavía no lo haya guardado. La organización conserva acceso a todas las inscripciones. En eventos en borrador o cancelados se mantienen los accesos anteriores.
- BattleScrolls presenta Yunque, Regimiento y Lugar de Ghyran, en ese orden. Las imágenes se sirven desde el bucket privado a través de la aplicación. Solo las referencias guardadas del roster son visibles para terceros.
- El historial del evento muestra las partidas aprobadas. Las consecuencias se comparten cuando el jugador o la organización las confirma tras la aprobación. Los borradores siguen accesibles solo para el titular y la organización. Las partidas pendientes o rechazadas siguen visibles para los dos contrincantes y la organización.
- Comprobadas las vistas de móvil, el cambio de modo y la consulta anónima con datos ficticios en PostgreSQL. Queda la validación en Render con R2 real. No requiere migración ni cambios de configuración.

## Sendas y trasfondo · 2026-12-19

- En Campaña → Configurar campaña, activar Mapa. La variante Blighted Wilds presenta directamente los 12 planes y 19 conexiones de la página 8 de las bases. El SVG dibuja las flechas y los nodos HTML alojan los retratos. Se conserva el mapa libre si ya contiene fondo o instantáneas. Las demás variantes siguen usando el editor genérico.
- Dádivas de Thyria y Fortaleza forestal están disponibles al inicio. Las partidas aprobadas acreditan el plan jugado y abren las sendas ordinarias en el sentido indicado. Las cuatro sendas ocultas se abren al ganador según las bases del club, que prevalecen sobre la redacción de [Wahapedia](https://wahapedia.ru/aos4/the-rules/blighted-wilds/). La comparación de rivales muestra la intersección de planes disponibles.
- La posición se elige manualmente entre los planes disponibles, incluidos los anteriores. Se admite arrastre o selección. El titular de la inscripción activa gestiona su general y la organización puede corregir cualquier posición sin conceder desbloqueos. El servidor comprueba permisos, destino y posición anterior. Reasignar un general borra su posición.
- Los nombres históricos del selector siguen sirviendo para calcular desbloqueos y recomendaciones. La organización ve un aviso si hay planes sin identificar. Pendiente valorar la resolución manual de nombres libres y si conviene restringir la selección al registrar partidas. El mapa no cierra automáticamente la campaña.
- Todas las campañas narrativas comparten el editor de bloques y la presentación de Crónicas. El trasfondo de texto anterior se abre como párrafo. Las imágenes nuevas se suben al almacenamiento público de eventos y se guardan por URL. Los capítulos conservan su propio editor.
- Migración aditiva `20261219150000_narrative_blocks_ptg_nodes`. Añade `NarrativeCampaign.introductionBlocks` y `NarrativeGeneral.ptgNode` opcionales. Aplicar antes de servir la versión nueva. Se mantienen los textos y coordenadas previos.
- Validar con dos jugadores y organización en Render. Comprobar partida pendiente y aprobada, victoria de cada contrincante, comparación de rivales, corrección de posiciones, arrastre táctil, varias fichas por plan, fotos reales y edición de una crónica existente.

## Revisión del 23 de diciembre de 2026

- Los organizadores del evento comparten la gestión del álbum vinculado. La creación rápida lo vincula en la misma transacción y reserva al creador el rol OWNER en los colaboradores. Si se desvincula, el creador sigue teniendo acceso. El permiso de organización termina al desvincular. Un socio no puede asociar un álbum ajeno para obtener permisos.
- El historial muestra los puntos de ejército en el orden de los jugadores y el ganador desde la perspectiva del resultado declarado. La revisión tiene su propia sección. Los botones distinguen falta de confirmación, borrador, secuencia lista y puntos contabilizados.
- Un jugador puede dejar lista su secuencia antes de la aprobación. Al aprobar se aplican las listas en una transacción. Los borradores siguen pendientes y se pueden confirmar después. Una corrección reemplaza el resultado anterior. La gloria se calcula por fecha de partida, alta e identificador, junto con movimientos manuales por fecha. Se rechazan saldos intermedios negativos.
- El renombre y las heridas se recalculan por identificador estable de unidad. Cada ajuste manual fija el contador editado hasta su última partida contabilizada. Los resultados posteriores parten de ese valor. Las retiradas, altas, senderos y cicatrices siguen siendo manuales.
- Para rosters anteriores sin registro de ajustes, si el contador guardado difiere del valor inicial de la primera secuencia confirmada, se conserva como ajuste manual. Si coincide, se reproduce el historial. Revisar con el organizador casos de anotación parcial y partidas antiguas sin datos estructurados. Sin migración ni escritura masiva.
- Historial público probado en Chrome a 390 y 1366 píxeles. La tabla admite desplazamiento horizontal dentro de su contenedor. Pendiente la subida real de fotos a R2 como socio. Prueba de integración opcional con PTG_INTEGRATION=1 en el esquema local desechable ptg_test.
- «Ver partida» abre el reporte para quien ya puede ver la fila. La organización y la administración pueden corregirlo o eliminarlo con confirmación. Se mantiene la revisión debajo de la tabla. Cambiar participantes solo es posible antes de guardar consecuencias. La eliminación borra también los borradores y las secuencias de esa partida. Los cambios conservan los ajustes manuales, recalculan la progresión y las rutas disponibles y mantienen la posición elegida de los generales. Se rechazan conflictos de versión y saldos negativos sin cambios parciales.
