# BH-033 · Inventario y custodia de llaves

Estado: todo
Tipo: feature
Prioridad: P2
Área: socios
Owner: shared
Origen: revisión de Gestión de usuarios
Última actualización: 2026-12-29

## Contexto

Las llaves están numeradas. La junta, habitualmente Presidencia, gestiona las entregas y devoluciones.

## Alcance

Definir el inventario, el titular actual y el historial de movimientos. Acordar cómo se tratan extravíos y retiradas.

## Criterios de aceptación

- [ ] Consultar por número de llave o socio y distinguir las llaves disponibles de las entregadas.
- [ ] Registrar entrega y devolución con fecha y responsable. Impedir dos asignaciones activas de la misma llave.
- [ ] Una baja con devolución pendiente sigue siendo visible hasta que se registre la devolución efectiva. Vincular los movimientos al ID estable.
- [ ] Limitar consulta y cambios a personas autorizadas. Verificar los permisos también en la API.

## Notas técnicas y dependencias

Coordinar la ficha con BH-031 y las bajas con BH-032. Validar el inventario de partida antes de cualquier importación.

Ver el [plan de Gestión de usuarios](../current.md#gestión-de-usuarios) para los criterios comunes de privacidad y validación.

## Historial

- 2026-12-29 · Tarea creada tras el cierre de BH-030.
