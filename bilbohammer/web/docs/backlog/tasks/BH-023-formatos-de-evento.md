# BH-023 - Formatos de evento por tipo y juego

Estado: in_progress
Tipo: feature
Prioridad: P2
Área: eventos
Owner: shared
Origen: solicitud del usuario
Última actualización: 2026-12-10

## Alcance y decisiones

- Añadir a todos los eventos un formato estable con General como valor por defecto, también cuando no hay juego seleccionado.
- Las variantes específicas se definen en un catálogo de código compartido entre formulario y servidor, limitadas por tipo y juego: Liga Paladín para Liga + W40K y Path to Glory: Blighted Wilds para Narrativo + AoS.
- El formulario de creación y edición filtra las opciones y vuelve a General cuando cambia a una combinación incompatible. El servidor rechaza formatos incompatibles.
- Los eventos existentes migran a General, con una excepción acotada al ID `cmpzhic5l000pn53sc6hwy9k6`: si sigue siendo una liga de W40K, la migración la marca como Liga Paladín. No se infiere por título ni por ajustes competitivos.
- La liga en curso conserva temporalmente el comportamiento Paladín incluso si su formato figura como General, siempre que mantenga ese ID, tipo Liga y juego W40K. Se protege con pruebas y se revisará cuando ya no sea necesaria la excepción.
- Solo Liga Paladín muestra y exporta la tabla y fórmula Paladín; la liga General mantiene la tabla Liga y la consulta de partidas. Las clasificaciones y fórmulas almacenadas no se alteran. Path to Glory todavía no tiene reglas específicas.
- La migración es aditiva. El despliegue incluye también la migración pendiente del editor de mapa de `BH-022` si aún no se ha aplicado. Aplicar `npx prisma migrate deploy` en el entorno de la base correcta antes de ejecutar el código nuevo.

## Pendiente de validación

- Han pasado lint, TypeScript y 12 pruebas automatizadas, incluida la protección de la liga en curso. `migration:guards` no pudo conectar con `db:5432`; no se ha aplicado ninguna migración ni se ha probado el recorrido con la base de datos real.
- Comprobar creación y edición de eventos, cambios de tipo y juego, persistencia, filtros del selector y asignación manual de la liga en un entorno con datos reales.
- Definir después las reglas y módulos específicos de Path to Glory y cuándo retirar la excepción de la liga en curso.

## Historial

- 2026-12-10: se implementa el catálogo y el selector; queda pendiente la migración y la comprobación en la web.
- 2026-12-10: se asigna Paladín a la liga identificada por ID en la migración y se añade protección temporal; la tabla Paladín se restringe a ese formato sin cambiar sus cálculos ni datos.
