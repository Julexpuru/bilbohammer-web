# BH-034 · Gestión de vitrinas y lista de espera

Estado: todo
Tipo: feature
Prioridad: P1
Área: socios
Owner: shared
Origen: revisión de Gestión de usuarios
Última actualización: 2026-12-29

## Contexto

Existe una cola de solicitudes cuyo orden debe respetarse. Una solicitud y una vitrina asignada son datos distintos.

## Alcance

Gestionar inventario, disponibilidad, orden de espera, asignaciones, renuncias y liberaciones. Acordar las reglas de prioridad, solicitudes adicionales y tratamiento de bajas.

## Criterios de aceptación

- [ ] Contrastar la cola y las asignaciones iniciales con los responsables antes de cargarlas. Mantener el orden de los turnos.
- [ ] Consultar posición y cantidad asignada por socio. Impedir que una misma vitrina tenga dos titulares simultáneos.
- [ ] Repetir una solicitud idéntica no duplica el turno. Una liberación permite identificar a la siguiente persona según las reglas aprobadas.
- [ ] Preparar la entrada desde BH-037 sin activar el formulario antes de la validación de la junta.

## Notas técnicas y dependencias

Puede diseñarse en paralelo con BH-033. Compartir la identidad de BH-030 y coordinar la consulta desde BH-031.

Ver el [plan de Gestión de usuarios](../current.md#gestión-de-usuarios) para los criterios comunes de privacidad y validación.

## Historial

- 2026-12-29 · Tarea creada tras el cierre de BH-030.
