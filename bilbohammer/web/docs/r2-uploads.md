# R2 uploads (presigned)

## BattleScrolls en un bucket privado

- Crear un bucket R2 privado, distinto del público, sin dominio público ni acceso r2.dev. Configurar en Render `STORAGE_PTG_PRIVATE_BUCKET` con su nombre. El cliente R2 del servidor debe tener permiso de lectura y escritura sobre ese bucket además de los permisos actuales.
- Habilitar CORS en el bucket privado para PUT desde los orígenes HTTPS de la web que se utilicen, incluido `https://www.bilbohammer.es`, con la cabecera Content-Type. Los GET pasan por la aplicación con autorización por inscripción y sin caché pública.
- El navegador sube mediante una URL de escritura firmada por 90 segundos. Se aceptan JPEG, PNG y WebP de hasta 8 MB, con un máximo de doce imágenes por apartado. Las copias del roster guardan las referencias vinculadas a la inscripción original.
- Sin bucket privado se puede utilizar el resto del roster. No se utiliza la galería pública como alternativa. Quitar una referencia del roster no borra el objeto de R2. Pendiente definir limpieza de imágenes huérfanas y retención de copias.
- El autor y la organización pueden subir y previsualizar imágenes. El resto de quienes ven la campaña pueden consultar las imágenes vinculadas al roster guardado. Se comprueban el evento, la inscripción y la referencia de la imagen en cada lectura.
- Probar con dos jugadores, un organizador y una sesión anónima. Antes de guardar la incorporación de una imagen y después de guardar su retirada, la URL directa debe dejar la imagen fuera del alcance de terceros. La URL de subida sigue reservada a los editores.

## Required environment variables
- `STORAGE_BUCKET`
- `STORAGE_REGION` (use `auto` for R2)
- `STORAGE_ENDPOINT` (R2 S3 endpoint, not the custom CDN domain)
- `STORAGE_ACCESS_KEY`
- `STORAGE_SECRET_KEY`
- `STORAGE_PUBLIC_BASE` (CDN base, e.g. `https://cdn.bilbohammer.es` or `https://cdn.bilbohammer.es/uploads`)
- `NEXT_PUBLIC_UPLOAD_BASE` (same CDN base for client rendering, e.g. `https://cdn.bilbohammer.es/uploads`)
- `NEXT_PUBLIC_ASSETS_BASE` (optional CDN base for static assets in `/public/assets`, e.g. `https://cdn.bilbohammer.es` or `https://cdn.bilbohammer.es/assets`)

## Test presign + PUT with curl
1) Request a presigned URL:
```bash
curl -X POST "http://localhost:3000/api/uploads/presign" \
  -H "Content-Type: application/json" \
  -d '{"filename":"test.jpg","contentType":"image/jpeg"}'
```
Note: Ensure your R2 CORS allows `Content-Type` and `Cache-Control` headers for PUT uploads.
2) Upload the file directly to R2:
```bash
curl -X PUT \
  -H "Content-Type: image/jpeg" \
  --data-binary @"./test.jpg" \
  "<uploadUrl>"
```
3) Open `publicUrl` in a browser (should load via the CDN domain).

## Migrate legacy uploads to R2
Dry-run:
```bash
npm run migrate:uploads-r2 -- --source /opt/render/project/src/storage/uploads --dry-run
```
Upload (skip existing objects by default):
```bash
npm run migrate:uploads-r2 -- --source /opt/render/project/src/storage/uploads
```
Overwrite existing objects:
```bash
npm run migrate:uploads-r2 -- --source /opt/render/project/src/storage/uploads --overwrite
```

## Normalize DB upload URLs to CDN
Dry-run (no writes, prints counts):
```bash
npm run normalize:upload-urls
```
Apply changes:
```bash
npm run normalize:upload-urls -- --apply
```

## Static assets on R2 (optional)
Static images in `public/assets` can be mirrored to R2 under the `assets/` prefix. If you set `NEXT_PUBLIC_ASSETS_BASE`,
the UI will render those images from the CDN instead of the app container.

Dry-run:
```bash
npm run sync:public-assets -- --dry-run
```
Upload:
```bash
npm run sync:public-assets
```
Overwrite:
```bash
npm run sync:public-assets -- --overwrite
```

Notes:
- `public/uploads` and `storage/uploads` are legacy locations used only for migration.
- The app now redirects `/uploads/*` to the CDN when `STORAGE_PUBLIC_BASE` is set.

## What changed vs base64 uploads
- Game admin images now use `/api/uploads/presign` + direct PUT to R2.
- The backend only receives/stores the final `publicUrl` (no base64, no disk writes).
- Gallery uploads now send URLs (`imageUrl`) to `/api/gallery/upload` after direct PUT to R2.
- Avatars now upload directly to R2 and only send the final URL to `/api/me/profile`.
- Events banners/attachments use `/api/uploads/event-banner` and `/api/uploads/event-attachment` for presign + PUT.
