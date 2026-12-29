# BH-030 · Conciliar el censo vigente con las cuentas de la web

Estado: done

## Cierre en producción

- 2026-12-29 · Publicado en `main` y verificado en Render con el commit `46af164`. Se aplicó la migración, se simuló la carga con reversión y se contrastó el resultado tras confirmar la transacción.
- Al cierre había 120 fichas numeradas y 141 cuentas. Las 75 altas nuevas quedaron sin contraseña local y sin envío automático. La activación individual está disponible. Queda por organizar su distribución y comprobar un primer uso real con un socio.
- La importación se completó una sola vez. Para continuar, consultar [BH-031](BH-031-gestion-usuarios-ficha.md) y el [plan por módulos](../current.md#gestión-de-usuarios).

## Consolidación aprobada

- Conservar la identidad interna. La ficha privada MemberRecord separa el nombre y los apellidos del censo del nombre de perfil. El número de socio es único y puede quedar libre. Si falta el correo de contacto se usa el de acceso.
- Las bajas confirmadas pasan a AMIGO sin perder actividad. No inventar fechas de alta. Mantener las cuentas vinculadas a Google aunque cambie la dirección de acceso local.
- La carga es una operación puntual en una transacción. Comprobar antes las referencias de las cuentas duplicadas y detenerse ante cambios en los datos revisados. La simulación se revierte sin consumir la secuencia de usuarios.
- Desde Gestión de usuarios, en Cambiar contraseña, la junta puede generar un enlace individual para socios del censo sin contraseña local. Compartirlo únicamente por el correo de acceso verificado por la junta. Dura 24 horas y se invalida al generar otro o al canjearlo. No hay envío automático.
- La versión requiere la migración 20261229120000_member_records. No ejecutar semillas sobre las cuentas consolidadas. El acceso a las fichas administrativas se limita a Junta y Administración.

## Primera pasada en modo de lectura

- Usar solo la primera hoja del libro vigente. Excluir teléfonos, antiguos socios y filas vacías. Proteger la cuenta administrativa principal.
- Comparar en memoria con la base vigente. No guardar datos, extractos ni informes individuales en el repositorio. Mostrar las discrepancias durante la revisión mediante referencias de fila e ID.
- Contrastar correo, nombre y apellidos. Separar coincidencias, datos que faltan, discrepancias, posibles duplicados y fichas sin cuenta. Un nombre parecido solo sirve como pista. Un rol de amigo o la ausencia de rol no descartan que la persona figure en el censo.
- Dejar sin cambios las cuentas ajenas al censo. La ausencia de una ficha no implica una baja. Si una ficha coincide con una cuenta inactiva o con baja registrada, detener ese caso para revisión.
- Revisar las discrepancias antes de escribir. Conservar los ID internos y las relaciones, las credenciales, los permisos administrativos y los datos de perfil elegidos por el usuario. Respetar el número del libro con independencia del orden de las filas. El número de socio queda libre tras una baja.

## Decisiones para fases posteriores

La junta debe validar el cambio del proceso de invitación y la automatización del alta. El socio rellena todos los campos del formulario, incluido el correo que servirá para crear la cuenta. Se conserva el formulario como justificante en el circuito actual. Si se automatiza el alta, el número se asigna al incorporar a la persona como socia en la web.

Los estatutos y el régimen interno se envían actualmente por correo. Si se publica la documentación en la web, valorar tres enlaces obligatorios y habilitar la aceptación explícita una vez abiertos los tres.

Tesorería actualizará el estado manualmente. Quedan fuera los datos bancarios, la automatización de pagos y las sanciones automáticas por impago. La junta, habitualmente Presidencia, necesita un registro de llaves numeradas con entregas y devoluciones.
