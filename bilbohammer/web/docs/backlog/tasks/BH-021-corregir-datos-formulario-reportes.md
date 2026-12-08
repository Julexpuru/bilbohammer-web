# BH-021 - Corregir datos iniciales del formulario de reportes

Estado: in_progress
Tipo: bug
Prioridad: P1
Area: eventos
Owner: shared
Origen: incidencia comunicada por el usuario
Ultima actualizacion: 2026-12-08

## Contexto

Al corregir un reporte competitivo se han mostrado en el formulario datos de una corrección anterior, en lugar de los datos del reporte seleccionado. Esto puede provocar que se guarden jugadores, facciones o puntuaciones incorrectos.

## Criterios de aceptación

- El formulario parte de los datos guardados del reporte correspondiente y no recupera entradas anteriores del navegador.
- Tras guardar cambios, el formulario refleja los datos actualizados del mismo reporte.

## Resolución

- Se desactiva el autocompletado del formulario y se reinicializan sus campos cuando cambian los datos guardados del reporte.
- Pendiente de comprobación manual en el navegador y entorno donde se observó la incidencia.

## Historial

- 2026-12-08: incidencia registrada y corrección aplicada.
