# BH-036 · Avisos y régimen disciplinario

Estado: todo
Tipo: feature
Prioridad: P2
Área: socios
Owner: shared
Origen: revisión de Gestión de usuarios
Última actualización: 2026-12-29

## Contexto

La junta necesita distinguir un aviso verbal de una sanción vigente y consultar únicamente la información necesaria.

## Alcance

Definir con la junta qué se registra, quién consulta y decide, cómo se rectifica o cierra una medida y cuándo se elimina la información. Evaluar primero con ejemplos ficticios.

## Criterios de aceptación

- [ ] Distinguir avisos, medidas vigentes e historial cerrado. Validar el flujo de revisión humana y su trazabilidad.
- [ ] No crear sanciones automáticas a raíz de impagos ni almacenar expedientes detallados sin una decisión expresa.
- [ ] Verificar que el perfil público, los listados generales, las exportaciones y el historial común no revelan información disciplinaria.
- [ ] Probar permisos de lectura y escritura por cargo en interfaz y servidor.

## Notas técnicas y dependencias

La ficha de BH-031 es el punto de entrada. La aprobación del alcance y de la conservación precede al tratamiento de datos reales. BH-035 permanece independiente.

Ver el [plan de Gestión de usuarios](../current.md#gestión-de-usuarios) para los criterios comunes de privacidad y validación.

## Historial

- 2026-12-29 · Tarea creada tras el cierre de BH-030.
