# BH-035 · Estado manual de cuotas

Estado: todo
Tipo: feature
Prioridad: P2
Área: socios
Owner: shared
Origen: revisión de Gestión de usuarios
Última actualización: 2026-12-29

## Contexto

Tesorería actualizará manualmente la situación de cada socio. La información económica detallada permanece fuera de la web.

## Alcance

Acordar los estados, el periodo de referencia, los cargos con acceso y cuánto historial conservar. Propuesta inicial de estados al corriente, pendiente, impago y sin actualizar.

## Criterios de aceptación

- [ ] El personal autorizado consulta y actualiza el indicador manualmente. Distinguir la falta de información de un impago.
- [ ] No incorporar datos bancarios, justificantes, movimientos, pasarelas ni sincronizaciones económicas.
- [ ] Un cambio de estado no impone sanciones ni modifica automáticamente roles o accesos.
- [ ] Probar que quien carece de permiso tampoco recibe el dato por API, CSV, historial general o filtros.

## Notas técnicas y dependencias

Coordinar con BH-031 el espacio de la ficha y definir los permisos con Tesorería antes de guardar datos.

Ver el [plan de Gestión de usuarios](../current.md#gestión-de-usuarios) para los criterios comunes de privacidad y validación.

## Historial

- 2026-12-29 · Tarea creada tras el cierre de BH-030.
