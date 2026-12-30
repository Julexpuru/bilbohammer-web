# BH-033 · Inventario y custodia de llaves

Estado: in_progress
Tipo: feature
Prioridad: P2
Área: socios
Owner: shared
Origen: revisión de Gestión de usuarios
Última actualización: 2026-12-30

## Contexto

Las llaves están numeradas. La junta, habitualmente Presidencia, gestiona las entregas y devoluciones.

## Alcance

Definir el inventario, el titular actual y el historial de movimientos. Acordar cómo se tratan extravíos y retiradas.

## Criterios de aceptación

- [x] Consultar por número de llave o socio y distinguir las llaves disponibles de las entregadas.
- [x] Registrar entrega y devolución con fecha y responsable. Impedir dos asignaciones activas de la misma llave.
- [x] Una baja con devolución pendiente sigue siendo visible hasta que se registre la devolución efectiva. Vincular los movimientos al ID estable.
- [x] Limitar consulta y cambios a personas autorizadas. Verificar los permisos también en la API.
- [ ] Publicación autorizada y validación personal en producción.

## Notas técnicas y dependencias

El inventario empieza vacío. Presidencia contrasta cada inscripción del reverso. El libro contiene 37 anotaciones y 83 celdas vacías, con referencias dudosas y una pareja repetida. Se conserva una referencia textual por unidad, sin inferir qué identifica cada parte. La búsqueda parcial ayuda a contrastar fragmentos. La unicidad solo resuelve referencias completas. No cargar el libro automáticamente ni inventar fechas.

Junta gestiona, ADMIN presta asistencia y ambos pueden operar sobre sus propias custodias. La excepción de segunda llave exige autorización y motivo. Se admite mantenimiento sin cuenta. Las solicitudes se hacen en persona y las pérdidas se notifican al edificio fuera de la web. Sin automatizaciones de acceso, pagos, sanciones o correo.

La tabla ClubKey mantiene la única custodia actual por referencia. KeyMovement conserva las operaciones y rectificaciones privadas, vinculadas al titular y gestor por ID. Fecha efectiva y momento de registro se distinguen. Coordinar con Junta el plazo de conservación antes de la carga real. En BH-020 revisar las custodias activas y preservar el autor y el historial de origen. BH-034 a BH-038 permanecen independientes.

## Validación y publicación

- Rama local `bh-033` desde `adc4d3d`. Migración aditiva `20261230130000_club_keys` aplicada en PostgreSQL temporal sobre el esquema BH-032. Prisma sin diferencias. Sin cambios en semillas ni datos previos.
- Verificados tipos, lint, build, guardias y 125 pruebas en dos ejecuciones. La prueba de llaves requiere `KEY_INTEGRATION=1` y una base local desechable `bh033` con esquema `key_test`. La prueba de PTG utiliza su propio esquema aislado. Dos entregas simultáneas produjeron una sola custodia. Comprobados baja, reingreso, continuidad y reintento.
- Chrome con datos ficticios a 375 y 1280 px en claro y oscuro. Búsqueda, ficha, Mi perfil, confirmaciones, entrega propia y denegación de consulta y escritura por API.
- Antes de publicar verificar la base de la rama frente a main y excluir los cambios locales de BH-037. Aplicar la migración antes de servir el nuevo código. No ejecutar semillas. Contrastar recuentos de usuarios y periodos, inventario vacío y permisos tras el despliegue. Cualquier carga real requiere revisión y autorización aparte.

Ver el [plan de Gestión de usuarios](../current.md#gestión-de-usuarios) para los criterios comunes de privacidad y validación.

## Historial

- 2026-12-30 · Implementación y pruebas locales completadas. Pendiente de publicación.

- 2026-12-29 · Tarea creada tras el cierre de BH-030.
