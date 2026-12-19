# BH-027 - Descripciones de archivos y enlaces de eventos

Estado: in_progress
Tipo: bug
Prioridad: P2
Área: eventos
Última actualización: 2026-12-19

## Alcance y validación

- Mostrar el texto guardado bajo el título de cada archivo visible en todos los eventos, respetando saltos de línea y palabras largas.
- Permitir también una descripción opcional en los enlaces, tanto al crear como al editar. Conservar enlaces anteriores sin descripción y los controles de visibilidad.
- Antes de activar la versión, aplicar la migración aditiva `20261219120000_event_link_description` mediante `npx prisma migrate deploy` desde la carpeta web con el código nuevo. Solo incorpora una columna nullable a EventLink.
- Probados el análisis de ambos recursos y la persistencia en PostgreSQL temporal. Pendiente comprobar la edición, la vista de visitante y el ocultado en un evento real.
