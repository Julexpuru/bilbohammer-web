# Manual funcional de Bilbohammer

Este documento resume que muestra cada seccion de la web, que flujos hay implementados y como se relacionan con los roles (`PUBLICO`, `AMIGO`, `SOCIO`, `REDACTOR`, `JUNTA`, `ADMIN`). La informacion se ha extraido del codigo actual (`src/app`, `src/components`, `src/lib`).

## 1. Roles y niveles de acceso

| Rol | Acceso destacado |
| --- | ---------------- |
| Publico | Navega por inicio, novedades abiertas, eventos, galeria, sobre nosotros, login y registro. |
| Amigo | Usuario registrado sin rol de socio. Puede iniciar sesion y editar su perfil. Ademas, puede usar `juego organizado` si esta inscrito en una liga activa publicada; fuera de eso no accede a contenido privado. |
| Socio | Ve la pestana privada de novedades, el tablon de socios, la invitacion a Discord y aparece en los listados internos. |
| Redactor | Todas las capacidades de socio y ademas puede crear/editar articulos en `/novedades`. |
| Junta | Administra eventos, galeria, juegos, contacto, tablon, asignaciones de junta y todo el panel de usuarios. |
| Admin | Lo mismo que la junta mas las operaciones criticas (eliminar usuarios, resetear contrasenas, etc.). |

## 2. Paginas publicas e informacion del club

### 2.1 Inicio (`/`)
- Componentes `HeroCarousel`, `FeedTabs`, `EventsCalendar` e `InstagramFeed`.
- La pagina carga anuncios y eventos desde Prisma y muestra lineas privadas cuando hay sesion (`initialByType.NOTICIA_PRIVADA`).
- Socios, redactores, junta y admin ven la pestana privada; el resto se queda con anuncios/eventos.

### 2.2 Novedades (`/novedades`)
- `NovedadesContent` trae articulos agrupados (noticias, cronicas, solo socios), permite buscar por texto y acotar por fechas.
- El detalle (`/novedades/[category]/[slug]`) oculta las piezas de `members` a quien no sea socio ni gestor.
- Botones:
  - `Crear noticia` aparece si el rol es `ADMIN`, `JUNTA` o `REDACTOR`.
  - `/novedades/nueva` y `/novedades/[category]/[slug]/editar` renderizan `ArticleEditor`, que admite bloques de tipo parrafo, titular, cita o imagen, subida de banner, tags y enlace opcional a un evento (`linkEventId`).
- Comentarios: `ArticleDetailView` permite comentar cuando hay sesion iniciada.

### 2.3 Eventos
- `EventsExplore` (ruta `/eventos`) incluye busqueda, filtros por organizador (Bilbohammer vs otros), tipo (torneo, liga, workshop, social), juego (`useGamesCatalog`), precio, eventos pasados y orden asc/desc. La carga es paginada con un boton Ver mas.
- El boton `Crear evento` solo aparece para junta y admin (`userCanManageEvents`).
- Ficha (`/eventos/[slug]`):
  - Tabs dinamicos: descripcion, archivos/enlaces, clasificacion (rankings + destacados), cronica, galeria y ubicacion. Cada tab se puede activar/desactivar desde `EventForm`.
  - Muestra banners, estado (`EventStatusBadge`), etiquetas, organizadores (usuarios internos + organizaciones externas) y datos de ubicacion, precios y plazas.
  - Si `userCanEditEvent` devuelve true (admin, junta o persona asignada como organizer) aparece `Editar evento`.
- Formularios `/eventos/nuevo` y `/eventos/[slug]/editar` (`EventForm`):
  - Campos clave: fechas, timezone, ubicacion (texto, lat/lon, enlace de Google Maps), precios general/socios, aforo, flags `isInternal` y `isMembersOnly`, tabs visibles, resumen y recap.
  - Configura tags, organizadores, organizaciones colaboradoras, adjuntos (PDF, reglamentos), links externos, highlights (`FIRST`, `SECOND`, `THIRD`, `AWARD`), rankings, album asociado y cronica vinculada a una noticia.

### 2.4 Galeria
- `/galeria` usa `GalleryPageContent`: hero aleatorio, filtros (`GalleryFilters`) por juego/formato/ano/etiquetas, tarjetas de album y fotos sueltas con visor (`GalleryViewer`).
- Boton `Subir contenido` visible para junta/admin (`canUpload`). El modal (`GalleryContentUploader`) permite:
  - Elegir modo `album` o `standalone`.
  - Subir imagenes, establecer titulo, fecha, ubicacion, tags, juego y formato.
  - Buscar colaboradores dentro del club (`/api/members/search`) y fijar portada.
- `/galeria/[albumId]` renderiza `AlbumDetailView`:
  - Si `editAccess` es `admin` (junta/admin) el usuario puede editar y eliminar el album. Si es `edit` (colaborador) puede actualizar fotos y metadatos. El resto solo visualiza.

### 2.5 Sobre nosotros
- `Quienes somos`: pagina estatica con historia y valores.
- `Juegos`: `GameCard` muestra descripcion, inversion, tiempo de partida, curva de aprendizaje, contacto y numero de socios por juego. Junta/Admin pueden reordenar juegos, editar contenido (`/api/admin/game-info/:slug`) y crear nuevos desde `NewGameForm`.
- `Contacto`: muestra WhatsApp, Instagram, correo, Discord, plan de visitas y condiciones de alta basadas en `siteContent.contact-page`. Socios ven el bloque de Discord (`canSeeDiscord`). Junta/Admin ven controles de edicion (PATCH `/api/admin/contact-content`). El componente tambien muestra el contador de socios activos (consulta Prisma).
- `Tablon de socios`: acceso restringido a cuentas con `SOCIO`, `JUNTA` o `ADMIN`.
  - Estructura en piramide (`BOARD_SLOT_CONFIG`) mostrando presidencia, cargos y vocalias. Junta/Admin pueden asignar y quitar personas con los botones `Asignar`.
  - Listado completo de socios ordenado alfabeticamente (`toMemberCard`), con etiquetas de rol y fecha de alta.
- Boton `Ponme cara` permite a cada persona subir una foto facial (subida directa a R2 + POST `/api/upload/avatar` con `imageUrl`, luego PATCH `/api/me/profile` con `facePhotoUrl`). Solo el propio usuario ve el control de subida.

### 2.6 Politica de cookies y consentimiento
- Banner (`CookieConsentBanner`) aparece hasta aceptar o rechazar las cookies de analitica. Solo al aceptar se monta `GtmLoader` con `NEXT_PUBLIC_GTM_ID`.
- La pagina `/politica-de-cookies` documenta cookies tecnicas de NextAuth, almacenamiento local (`bh-cookie-consent`, `bh-theme`) y las cookies que coloca Google cuando se ha dado permiso.

## 3. Espacio personal

### 3.1 Mi perfil (`/mi-perfil`)
- Server component que carga datos del usuario (`prisma.user`) y los muestra con `Avatar`, roles, email, resumen de membresia y biografia.
- `GamesSection` lista los juegos con iconos y facciones (mapeadas con `toUiId`). `EventsTabs` ensena los eventos que el usuario ha organizado o en los que aparece en rankings/highlights.
- `ClientEditWrapper` (modal) permite editar:
  - Nombre, nick, descripción, avatar (subida directa a R2 + `/api/upload/avatar`), juegos marcados y facciones para W40K/AoS/TOW.
  - Las altas/bajas de juegos se sincronizan con `userGame` y las facciones con los enums Prisma correspondientes (`PATCH /api/me/profile`).

El número vigente y el mes y año del alta actual se consultan en Mi perfil. La junta corrige las fechas desde la ficha administrativa.

### 3.2 Login, registro e invitaciones
- `/login`: formulario credenciales + boton Google (NextAuth). Incluye enlace a `/register`.
- `/register`: cualquier persona puede crear cuenta. Entra como `AMIGO` a la espera de que la junta le asigne otro rol.
- `/register/invite/[token]`: valida invitaciones (`UserInvite`), pre rellena correo y rol, expira enlaces usados o caducados y muestra error si el email ya existe.
- Cambios de contrasena locales se gestionan desde Admin > Gestion de usuarios (boton Cambiar contrasena).

### 3.3 Juego organizado (`/juego-organizado`, `/juego-organizado/mis-partidas`)
- La portada de `juego organizado` es consultable en abierto: calendario, partidas y estado de mesas.
- El acceso operativo a `Mis partidas`, creacion de slots, horario habitual, publicacion semanal, propuestas y gestion de partidas requiere cumplir una de estas condiciones:
  - tener rol `SOCIO`, `JUNTA` o `ADMIN`;
  - o estar inscrito con estado activo en una liga activa publicada.
- Si la cuenta no cumple esa regla, la web oculta las acciones privadas y las APIs devuelven acceso denegado aunque haya sesion iniciada.

## 4. Panel de administracion

### 4.1 Resumen (`/admin`)
- Simple tarjeta que valida la sesion y recuerda los modulos activos. Se puede ampliar con accesos directos.

### 4.2 Gestión de usuarios (`/admin/gestion-usuarios`)

- Junta y Administración pueden consultar el directorio. El censo cuenta fichas numeradas y excluye cuentas del sistema. El ID de cuenta es permanente y el número de socio puede reutilizarse tras una baja.
- Buscar por nombre, apellidos, nick, correo, número o ID. Para precisar, usar `#42` o `id:42`. Se puede combinar el filtro rápido con filtros de censo, rol, estado, acceso, contacto y actividad.
- Pulsar el nombre abre la ficha. Al volver en la misma pestaña se recupera la consulta. En Datos administrativos se corrigen nombre, apellidos y contacto. En Perfil público se editan nombre de perfil, nick y descripción.
- El correo de contacto se usa para comunicaciones y el de acceso identifica la cuenta. Si falta el primero se usa el segundo. Cada dirección permite copiar y redactar un mensaje desde la web. Revisar la dirección y confirmar el envío individual. Se necesita el servicio de correo del club configurado.
- En Acceso y permisos se gestionan correo de acceso, contraseña, permisos adicionales, etiquetas y activación o desactivación de la cuenta. Desactivarla conserva el número, la actividad y las relaciones. Tener Google vinculado permite acceder sin contraseña local si la cuenta está activa.
- Para socios activos del censo sin contraseña local, verificar el correo de acceso antes de generar el enlace individual. Es de un solo uso, caduca en 24 horas y sustituye al anterior. Compartir únicamente por el correo de acceso verificado. La generación no envía mensajes.
- Edición masiva admite hasta 100 cuentas por lote. Permite revisar y deshacer los cambios de nombre de perfil, nick, etiquetas y permiso de redacción antes de guardar. La ficha y el directorio ofrecen historial individual y general.
- El CSV permite exportar todas las cuentas o el resultado filtrado. Incluye correo de acceso y excluye número, fechas de membresía, nombre censal, apellidos y correo de contacto específico.
- Último inicio de sesión registra accesos correctos con Google o contraseña. «Sin registrar» indica que falta el dato. Mantener una sesión abierta no actualiza la fecha.

#### Operaciones de membresía

1. Junta o Administración abre «Alta de socio» y comprueba las coincidencias. Si existe una cuenta, abrir su ficha y elegir Membresía. «Nuevo usuario» crea una cuenta de amigo independiente del censo.
2. Revisar nombre, apellidos, contacto y fecha. El alta manual de una cuenta nueva permite generar después un enlace individual desde Acceso y permisos. Una cuenta existente conserva su perfil, credenciales, actividad y estado de acceso.
3. Revisar y confirmar el menor número positivo libre. Un cambio concurrente del número exige revisarlo de nuevo. El reingreso sigue la misma regla aunque esté libre el número anterior.
4. «Tramitar baja» exige fecha. Motivo y observaciones son opcionales y privados. Evitar datos sensibles. Al confirmar se libera el número y se invalidan los enlaces de activación. La persona pasa a AMIGO, pierde JUNTA, conserva ADMIN y solo mantiene REDACTOR si se elige expresamente. La ficha y los periodos se conservan.
5. En Membresía se revisan los periodos y movimientos. Se admiten fechas pasadas compatibles. Las fechas heredadas pueden ser imprecisas o desconocidas. Administración puede rectificar el número vigente y anular el último movimiento compatible. Anular una baja exige que el número siga disponible y no restituye permisos adicionales.
6. Los cambios propios requieren a otro gestor. «Requiere revisión» señala discrepancias entre número, rol, baja y periodo. Una invitación antigua puede dar SOCIO sin número. Tras verificar la identidad, completar la incorporación desde la ficha. Ante datos contradictorios o posibles duplicados, revisar antes de registrar cambios.
  - En «Invitar», «Amigo» permite copiar el enlace público reutilizable a `/register`. No genera una invitación ni requiere correo previo. «Socio» conserva el enlace de un solo uso vinculado al correo. Se comparte en privado y la junta completa la ficha censal tras el registro.

#### Llaves del club

En Gestión de usuarios, abre **Llaves** para consultar el inventario o entra en la pestaña **Llaves** de una ficha. Junta gestiona las operaciones, habitualmente a través de Presidencia. Administración puede prestar asistencia con las mismas acciones. Se permite tramitar las propias custodias. La solicitud se hace personalmente a Presidencia.

1. **Revisión inicial.** Copia la referencia del reverso como texto, incluidos ceros y separadores. Una inscripción compuesta identifica una sola unidad. Busca también sus fragmentos antes de registrarla. Si no está clara, deja la llave en revisión y contrasta el dato con Presidencia. No deduzcas disponibilidad por un hueco en la numeración ni por una celda vacía.
2. **Registro.** Usa «Registrar custodia existente» si ya se entregó, con la fecha original si se conoce. En «Sin verificar», abre la ficha para confirmar que no tiene llave si lo has comprobado. Carecer de llave es normal. Para mantenimiento usa la custodia externa, indicando el servicio y el motivo sin crear una cuenta.
3. **Consulta.** Busca por referencia, nombre, `#42` para el número vigente, `id:42` para la cuenta permanente o `llave:004/0123456789` para una referencia exacta. «Entregadas» incluye las pendientes de devolución. Consulta los movimientos por llave o por ficha.
4. **Entrega.** Comprueba referencia y titular, revisa y confirma. Una llave adicional exige autorización expresa y motivo. El acceso a la web es independiente de la custodia. En Mi perfil cada persona ve sus propias custodias e incidencias abiertas.
5. **Baja y devolución.** La baja libera el número y deja las custodias pendientes. También puedes solicitar la devolución sin tramitar una baja. Confirma la recepción física antes de devolver la llave al inventario. Si la persona reingresa conservándola, usa «Confirmar continuidad». Al anular una baja revisa también las llaves.
6. **Pérdida.** Registra el extravío, avisa al edificio por el canal habitual y confirma la notificación. La web no envía mensajes ni desactiva accesos. Al entregar la reposición indica la nueva referencia. Si aparece la extraviada, registra su recuperación y verifica su disponibilidad antes de volver a entregarla.
7. **Rectificación.** Revisa el historial y registra el estado correcto con motivo. Los movimientos anteriores se conservan. Si otra persona ha modificado la ficha o la llave, recarga y comprueba la situación antes de confirmar de nuevo.

El historial privado registra fecha efectiva, momento de registro y responsable. Evita datos sensibles en el motivo. Las referencias quedan fuera del CSV, del historial general y de los perfiles públicos.

**Revisar el libro de socios.** En Llaves, pulsa «Revisar anotaciones» o abre la ficha correspondiente. Una anotación pendiente solo es visible para los gestores y no cuenta como entrega. Contrasta el reverso con el titular, corrige el texto si contiene dudas y usa «Validar custodia». Si consta en dos fichas, comprueba ambas. Usa «Archivar con motivo» cuando la anotación sea errónea o ya esté registrada. La fila original se conserva y el archivo no acredita una devolución física.

### 4.3 Gestion documental (`/admin/gestion-documental`)
- Vista protegida para junta/admin que por ahora solo muestra un mensaje informando que los flujos de actas y archivos internos se definiran mas adelante.

### 4.4 APIs administrativas complementarias
- `/api/admin/games` y `/api/admin/game-info/:slug`: altas/bajas de juegos y edicion de fichas.
- `/api/admin/contact-content`: guardado de la pagina de contacto.
- `/api/admin/board-assignments`: asignacion de cargos del tablon.
- `/api/members/search`: buscador de miembros activo por nombre, nick o email (usado en tablon y galeria).
- `/api/uploads/presign` y `/api/uploads/*`: generan URLs prefirmadas para subir a R2 (banners, adjuntos, imagenes).
- `/api/upload/avatar`: valida `imageUrl` (subida directa previa) y se persiste en `/api/me/profile`.

## 5. Notas finales
- Los ficheros subidos viven en R2 y `/uploads/*` redirige al CDN (ver `src/app/uploads/[...path]/route.ts`). Configura `STORAGE_PUBLIC_BASE`/`NEXT_PUBLIC_UPLOAD_BASE`.
- `middleware.ts` aplica HTTPS, cabeceras de seguridad y CORS dinamico. Si despliegas detras de un proxy, asegurate de reenviar `x-forwarded-proto`.
- Antes de habilitar nuevos servicios de terceros revisa el banner de cookies y actualiza `/politica-de-cookies` y `CookieConsentBanner` para respetar el consentimiento.

Con este manual puedes localizar que datos vive en cada seccion y que rol debe ejecutar cada accion operativa dentro de la web.
