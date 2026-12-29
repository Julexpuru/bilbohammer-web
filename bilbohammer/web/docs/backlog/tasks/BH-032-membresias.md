# BH-032 · Altas, bajas, reingresos y numeración

Estado: done
Tipo: feature
Prioridad: P1
Área: socios
Owner: shared
Origen: revisión de Gestión de usuarios
Última actualización: 2026-12-30

## Contexto

La cuenta web conserva su identidad al cambiar la condición de socio. El número de socio queda libre tras una baja.

## Alcance

Junta y Administración confirman movimientos de otras personas desde el directorio y la ficha. Las altas y reingresos reciben el menor número positivo libre. La invitación de socio del futuro formulario de BH-037 servirá como autorización previa para completar la incorporación automáticamente. El alta manual seguirá disponible.

## Criterios de aceptación

- [x] Al confirmar el alta, aprovechar la cuenta existente si la hay y asignar un número único. Dos altas simultáneas no pueden ocupar el mismo número.
- [x] La baja libera el número y conserva ID, actividad y credenciales. Tratar por separado los permisos adicionales y la desactivación de la cuenta.
- [x] El reingreso reutiliza la cuenta sin reclamar un número ya ocupado. Respetar fechas desconocidas y excluir la cuenta del sistema.
- [x] Comprobar el recuento del censo y la coherencia entre ficha, roles y fechas después de cada operación. Revisar pendientes de llaves y vitrinas cuando estén disponibles.

## Notas técnicas y dependencias

Partir de BH-030 y coordinar las acciones de ficha con BH-031. Usar una transacción para cada cambio de estado. La invitación y el formulario corresponden a BH-037.

Ver el [plan de Gestión de usuarios](../current.md#gestión-de-usuarios) para los criterios comunes de privacidad y validación.

## Validación y publicación

- La migración `20261230010000_memberships` abre periodos solo para fichas numeradas coherentes. Las fechas heredadas conservan su valor o quedan desconocidas. El sistema no reconstruye bajas históricas. Antes de publicar, comprobar que las cuentas del sistema, incluida cualquier dirección configurada, no están numeradas. Revisar discrepancias de roles, fechas y censo antes y después. No ejecutar semillas.
- El historial privado guarda periodos, actor, fecha de registro, operación y correcciones. Motivo y nota de baja son opcionales. La junta debe concretar los plazos de conservación. El historial común muestra únicamente que se modificó la membresía.
- JUNTA requiere un periodo vigente. ADMIN es independiente. En la baja se elige si mantener REDACTOR. Las rectificaciones de número y anulaciones compatibles se reservan a Administración. Las operaciones de acceso permanecen separadas. El último inicio de sesión se registra en la autenticación satisfactoria.
- Aplicada la migración en PostgreSQL temporal con esquema de BH-031 y datos ficticios. Sin diferencias con el esquema Prisma final. Al intentar reconstruir toda la cadena en una base vacía, la migración histórica `20251126100000_juego_organizado_base` falla al recrear `Rol`. No se ha modificado esa migración.
- Chrome a 375 y 1280 px, temas claro y oscuro. Probadas alta nueva, amigo existente, baja con Junta y redacción, reingreso, rectificaciones, recuperación de número libre y rechazo si está ocupado. Confirmados recuentos, conservación de alta desconocida, acceso denegado, protección de fechas y privacidad del historial. Dos altas y dos bajas concurrentes produjeron un único movimiento en cada caso. Comprobado el inicio por contraseña, pendiente probar Google real.
- Lint, compilación, tipos, guardias existentes y 114 pruebas superadas en entorno aislado. BH-037 permanece aparte. Las invitaciones actuales siguen pudiendo crear cuentas SOCIO sin número que requieren revisión desde la ficha.

## Historial

- 2026-12-30 · Cierre autorizado. «Invitar» permite copiar el registro público de amigos sin generar un token ni solicitar correo. Se conserva la invitación nominal para socios. Probadas la copia y la selección manual en Chrome con datos ficticios. El futuro formulario de BH-037 queda fuera de este cierre.

- 2026-12-30 · Publicada en `main` y verificada en Render con `8ff4847`. Migración aplicada una vez. Se conservaron las 141 cuentas, las 120 parejas de ID y número y las 110 fechas desconocidas. Los 120 periodos vigentes coinciden con el censo. La ficha y la API restringen las consultas sin sesión.

- 2026-12-30 · Implementación y validación local en la rama `bh-032` desde `24c25cf`.

- 2026-12-29 · Tarea creada tras el cierre de BH-030.
