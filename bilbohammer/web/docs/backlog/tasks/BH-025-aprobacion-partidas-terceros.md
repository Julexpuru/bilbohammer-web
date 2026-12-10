# BH-025 - Aprobación de partidas de terceros por organización

Estado: in_progress
Tipo: bug
Prioridad: P2
Área: eventos
Owner: codex
Origen: solicitud del usuario
Última actualización: 2026-12-10

## Alcance

- Cuando admin, junta u organizador registra desde la web una partida entre otros dos participantes, crear y aprobar el reporte en una transacción, con autor y validador registrados y las mismas comprobaciones de puntuación y duplicados.
- Si la persona que registra participa, o no gestiona el evento, mantener revisión normal. La regla se aplica a los eventos que usan el flujo competitivo actual; una futura campaña narrativa debe integrarla en su propio flujo.
- No enviar aviso de reporte pendiente para partidas aprobadas automáticamente. Informar en la interfaz del resultado y actualizar las tablas.

## Validación

- Pasan lint, compilación y 15 pruebas automatizadas, incluidas las de permisos, aprobación transaccional y rechazo de duplicados; falta comprobar con base de datos real y navegador, incluyendo partidas propias del organizador.

## Historial

- 2026-12-10: implementada la corrección durante el análisis de Path to Glory; pendiente de validación funcional.
