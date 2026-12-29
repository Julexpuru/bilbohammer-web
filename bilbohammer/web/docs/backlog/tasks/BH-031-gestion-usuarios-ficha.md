# BH-031 · Gestión de usuarios y ficha individual

Estado: todo
Tipo: feature
Prioridad: P1
Área: admin
Owner: shared
Origen: revisión de Gestión de usuarios
Última actualización: 2026-12-29

## Contexto

El censo ya está en producción. La junta necesita encontrar a una persona, entender su situación y realizar gestiones frecuentes sin recorrer una tabla extensa. Empezar por una propuesta funcional y visual con datos ficticios. Validarla con el usuario antes de implementar.

## Alcance

Diseñar juntos el listado y la ficha en escritorio y móvil. Proponer indicadores, filtros, acciones por fila y una vista de edición masiva. En la ficha, distinguir datos administrativos, perfil público, acceso y permisos. Reservar la integración de los demás módulos para sus tareas respectivas.

## Criterios de aceptación

- [ ] El recuento de socios distingue el censo vigente de las cuentas de la web. Usar la cuenta del sistema como prueba de que el rol SOCIO por sí solo no basta.
- [ ] Buscar por número de socio, ID, nombre, apellidos, nick y correo. Al volver de la ficha se mantienen la búsqueda, los filtros y el orden.
- [ ] Mostrar los dos correos con su finalidad y distinguir el número reutilizable del ID permanente. Acordar qué campos se pueden editar y cómo se confirman los cambios.
- [ ] Conservar edición por lotes, historial, gestión de acceso, activación individual y exportación con los límites de privacidad existentes. Comprobar la autorización en el servidor y probar el acceso denegado.
- [ ] Validar con casos ficticios de socio sin contraseña, cuenta con Google, socio con dos correos, amigo sin ficha y cuenta del sistema. Comprobar vistas sin resultados y errores de guardado.

## Notas técnicas y dependencias

Partir de [BH-030](BH-030-conciliacion-socios.md). Revisar `src/app/admin/gestion-usuarios/`, `src/app/api/admin/users/` y `prisma/schema.prisma` desde la raíz web. Comparar con el código desplegado antes de trabajar en UserManagementView, donde quedan cambios locales de invitaciones de [BH-037](BH-037-incorporaciones.md). Mantenerlos separados. La fusión de cuentas se trata en [BH-020](BH-020-fusion-segura-de-usuarios-duplicados.md).

Ver el [plan de Gestión de usuarios](../current.md#gestión-de-usuarios) para los criterios comunes de privacidad y validación.

## Historial

- 2026-12-29 · Tarea creada tras el cierre de BH-030.
