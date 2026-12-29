# BH-031 · Gestión de usuarios y ficha individual

Estado: done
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

- [x] El recuento de socios distingue el censo vigente de las cuentas de la web. Usar la cuenta del sistema como prueba de que el rol SOCIO por sí solo no basta.
- [x] Buscar por número de socio, ID, nombre, apellidos, nick y correo. Al volver de la ficha se mantienen la búsqueda, los filtros y el orden.
- [x] Mostrar los dos correos con su finalidad y distinguir el número reutilizable del ID permanente. Acordar qué campos se pueden editar y cómo se confirman los cambios.
- [x] Conservar edición por lotes, historial, gestión de acceso, activación individual y exportación con los límites de privacidad existentes. Comprobar la autorización en el servidor y probar el acceso denegado.
- [x] Validar con casos ficticios de socio sin contraseña, cuenta con Google, socio con dos correos, amigo sin ficha y cuenta del sistema. Comprobar vistas sin resultados y errores de guardado.

## Notas técnicas y dependencias

Partir de [BH-030](BH-030-conciliacion-socios.md). Revisar `src/app/admin/gestion-usuarios/`, `src/app/api/admin/users/` y `prisma/schema.prisma` desde la raíz web. Comparar con el código desplegado antes de trabajar en UserManagementView, donde quedan cambios locales de invitaciones de [BH-037](BH-037-incorporaciones.md). Mantenerlos separados. La fusión de cuentas se trata en [BH-020](BH-020-fusion-segura-de-usuarios-duplicados.md).

Ver el [plan de Gestión de usuarios](../current.md#gestión-de-usuarios) para los criterios comunes de privacidad y validación.

## Validación

- El directorio cuenta fichas numeradas y excluye las cuentas del sistema. Ambos correos permiten consulta, copia y redacción desde la web, con revisión individual y comprobación del destinatario en servidor. Si coinciden se muestran una vez.
- La ficha permite corregir nombre, apellidos y contacto, editar el perfil y gestionar acceso, permisos adicionales y etiquetas. Los cambios de membresía y numeración quedan en BH-032. Los módulos futuros se incorporarán cuando estén disponibles.
- Edición masiva de nombre de perfil, nick, etiquetas y permiso de redacción. Los lotes se confirman juntos, con un máximo de 100 cuentas. Los datos censales quedan fuera del CSV y sus valores no se copian al historial.
- Pruebas con datos ficticios en Chrome a 375 y 1280 píxeles y pruebas automatizadas con servicios simulados. La primera versión se revisó en producción. La opción «Todos» muestra los resultados filtrados en una página, manteniendo el límite de escritura por lote.
- Cada gestor puede retirar sus propios roles de Junta y Administración sin concederse otros nuevos. Si retira el último, se le advierte de la pérdida de acceso y se vuelve a Mi perfil tras guardar.
- La redacción desde la web requiere SMTP. La configuración y la prueba de entrega quedan en [BH-038](BH-038-correo-smtp.md). Mientras tanto se ofrece abrir la aplicación de correo o copiar la dirección.

## Historial

- 2026-12-29 · Primera publicación en Render verificada en `4f90163`. Cerrado el alcance inicial tras la revisión del usuario y las correcciones. Las integraciones pendientes se validarán en BH-032 a BH-037 según el [plan por módulos](../current.md#gestión-de-usuarios).

- 2026-12-29 · Propuesta validada e implementada localmente. Sin migraciones propias ni publicación.

- 2026-12-29 · Tarea creada tras el cierre de BH-030.
