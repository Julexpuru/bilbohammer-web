# BH-032 · Altas, bajas, reingresos y numeración

Estado: todo
Tipo: feature
Prioridad: P1
Área: socios
Owner: shared
Origen: revisión de Gestión de usuarios
Última actualización: 2026-12-29

## Contexto

La cuenta web conserva su identidad al cambiar la condición de socio. El número de socio queda libre tras una baja.

## Alcance

Diseñar las transiciones desde la ficha. Acordar el criterio para escoger números libres, los responsables de confirmar movimientos y qué historial es necesario. Propuesta inicial de asignación al menor número disponible.

## Criterios de aceptación

- [ ] Al confirmar el alta, aprovechar la cuenta existente si la hay y asignar un número único. Dos altas simultáneas no pueden ocupar el mismo número.
- [ ] La baja libera el número y conserva ID, actividad y credenciales. Tratar por separado los permisos adicionales y la desactivación de la cuenta.
- [ ] El reingreso reutiliza la cuenta sin reclamar un número ya ocupado. Respetar fechas desconocidas y excluir la cuenta del sistema.
- [ ] Comprobar el recuento del censo y la coherencia entre ficha, roles y fechas después de cada operación. Revisar pendientes de llaves y vitrinas cuando estén disponibles.

## Notas técnicas y dependencias

Partir de BH-030 y coordinar las acciones de ficha con BH-031. Usar una transacción para cada cambio de estado. La invitación y el formulario corresponden a BH-037.

Ver el [plan de Gestión de usuarios](../current.md#gestión-de-usuarios) para los criterios comunes de privacidad y validación.

## Historial

- 2026-12-29 · Tarea creada tras el cierre de BH-030.
