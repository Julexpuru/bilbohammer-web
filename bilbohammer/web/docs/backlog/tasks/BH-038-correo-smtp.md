# BH-038 · Configurar y validar el correo saliente del club en Render

Estado: todo
Tipo: chore
Prioridad: P2
Área: infraestructura
Owner: shared
Origen: validación de BH-031
Última actualización: 2026-12-29

## Contexto

El servicio de correo ya existe. Al revisar Render se comprobó que solo estaba definido el puerto SMTP. Gestión de usuarios permite copiar la dirección y abrir la aplicación de correo mientras el envío desde la web está deshabilitado.

## Alcance

Acordar proveedor y remitente del club, configurar el servicio en Render y comprobar la entrega con destinatarios de prueba autorizados. Revisar antes de habilitarlo qué otros flujos utilizan el mismo servicio, incluidas las notificaciones opcionales de BH-004. Las incorporaciones de BH-037 y el envío automático de activaciones quedan fuera.

## Criterios de aceptación

- [ ] Configurar y verificar `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` y `MAIL_FROM` sin guardar credenciales en el repositorio ni en registros.
- [ ] Comprobar la entrega efectiva desde el directorio y la ficha con dos direcciones de prueba distintas. Solo recibe el mensaje la dirección elegida tras confirmar el envío.
- [ ] Comprobar permisos, errores de envío y la alternativa de copia y apertura de correo cuando falta configuración.
- [ ] Verificar que se respetan las preferencias de notificación y que no se envían mensajes históricos ni campañas al censo.

## Referencias

Consultar `src/lib/mailer.ts`, [BH-031](BH-031-gestion-usuarios-ficha.md) y [BH-004](BH-004-notificaciones-juego-organizado.md).
