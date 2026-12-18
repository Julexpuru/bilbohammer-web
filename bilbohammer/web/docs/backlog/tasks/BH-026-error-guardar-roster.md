# BH-026 - Error genérico al guardar el roster

Estado: in_progress
Tipo: bug
Prioridad: P1
Área: eventos
Owner: shared
Origen: incidencia comunicada por un usuario
Última actualización: 2026-12-19

## Contexto

- En producción un participante obtiene el mensaje genérico de Server Components al guardar. El registro facilitado posteriormente confirma un error Zod `too_big`: un texto supera 5000 caracteres (digest `1787258621`). El registro muestra la ruta como `[Array]`, por lo que no identifica qué campo es ni su longitud exacta.
- El formulario permitía introducir textos superiores al límite del servidor y puntuaciones decimales, pero el error de validación se ocultaba en producción. También ocultaba los conflictos por cambios concurrentes.

## Corrección y comprobación

- Validar antes de enviar y comunicar el campo y el límite; ampliar los textos de 5000 a 30000 caracteres y el tamaño total a 500000 bytes UTF-8. Mantener validación en servidor.
- Devolver errores esperados sin exponer información interna; registrar un código de incidencia para errores inesperados. Si la escritura se ha completado, un error de actualización de caché no debe presentarse como fallo de guardado.
- Deshabilitar la edición durante el guardado, avisar antes de abandonar con cambios pendientes y ofrecer descarga y recuperación explícita de una copia local si hay un error.
- Mantener autorización y control de revisiones; no recargar ni descartar el estado cuando falla el guardado.
- Pendiente comprobar con los datos del usuario y validar en navegador permisos, creación, modificación, concurrencia y recuperación. No solicitar ni incluir datos privados del roster en los registros de diagnóstico.

## Historial

- 2026-12-19: incidencia recibida; se implementan mejoras de validación y recuperación sin atribuir una causa concreta a la captura.
- 2026-12-19: el usuario aporta el registro de Render y confirma el límite de 5000 caracteres como causa de validación; falta probar el cambio desplegado.
