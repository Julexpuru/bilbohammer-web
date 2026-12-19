# BH-028 - Khazalite Holds en Age of Sigmar

Estado: in_progress
Tipo: mantenimiento
Prioridad: P2
Área: perfiles y eventos
Última actualización: 2026-12-19

## Alcance

- Nombre oficial confirmado por el usuario según [Warhammer Community](https://www.warhammer-community.com/en-gb/articles/orcmlbnz/more-khazalite-holds-army-rules-revealed/). El icono original conserva su contenido y pasa a llamarse `khazalite_holds.png`.
- PostgreSQL renombra el valor de FaccionesAoS a KHAZALITE_HOLDS conservando las selecciones de los socios. La migración actualiza etiquetas completas de inscripciones, generales, partidas, reportes, rosters y sesiones de Telegram. Conserva textos personalizados, notas y auditorías. Los rosters afectados incrementan su revisión para proteger ediciones concurrentes.
- Formularios, CSV, bot y copias de roster aceptan los nombres anteriores. El selector muestra una única facción. Se actualizan las referencias de [Path to Glory](https://wahapedia.ru/aos4/factions/khazalite-holds/#PATH-TO-GLORY).

## Despliegue y validación

- Coordinar la migración con la nueva versión de Prisma. La versión anterior desconoce el enum renombrado. Desde la carpeta web de la nueva versión ejecutar `npx prisma migrate deploy` antes de abrir tráfico. Se incluyen las migraciones de BH-027 y BH-028.
- Si se usa CDN de recursos estáticos, sincronizar con `npm run sync:public-assets -- --source public/assets/icons/factions/aos --prefix assets/icons/factions/aos`. El comando omite objetos existentes. También se puede copiar el objeto original en R2 a la nueva clave y mantener el antiguo para clientes en caché.
- En PostgreSQL temporal se han comprobado perfiles con varias facciones, inscripciones, rosters, generales, partidas, reportes, sesiones y conservación de puntuaciones y textos libres. Prisma no detecta diferencias con el esquema previsto.
- Pendiente comprobar la imagen y la selección en un perfil real tras desplegar.
