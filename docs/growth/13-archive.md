# Archivo persistente de descubrimientos

Fecha: 2026-12-30 · Estado: implementación local, pendiente de validación en staging.

## 1. Problema y alcance

El catálogo de `/descubre` es determinista, pero su caché Redis caduca (24 h para meses
cerrados y 30 min para el mes en curso) y cada regeneración vuelve a aplicar límites,
deduplicación y supresión de repeticiones. Un slug publicado podía desaparecer del
catálogo y devolver 404 aunque su URL ya se hubiera compartido o indexado.

Este cambio añade un **archivo de instantáneas versionadas** sobre el Redis compartido
existente, sin TTL, aislado por instancia, mes y slug. No añade tablas, migraciones,
dependencias ni rutas/API públicas.

## 2. Almacenamiento y formato

- Clave de registro:
  `CITY:insights:archive:v1:1:<cityId>:<AAAA-MM>:<slug>`.
- Clave de índice mensual:
  `CITY:insights:archive:index:v1:1:<cityId>:<AAAA-MM>`.
- `CITY` mantiene el espacio de nombres del proceso (igual que la caché existente) y
  `cityId` se valida también dentro del payload, de modo que otra instancia o ciudad no
  puede leer ni sobrescribir el registro aunque conozca el slug.
- Escritura con `SET` sin opciones `EX/PX`: **sin caducidad por TTL**. La última
  comprobación de integración verifica que la llamada de archivo no lleva `options`.
- Versionado de esquema (`v1`/`1`) en clave y payload; validación estricta con Zod al
  escribir y al leer.
- Cada registro guarda estado (`active` o `retired`), motivo/fecha de retirada y hasta
  `INSIGHT_ARCHIVE_MAX_VERSIONS = 5` instantáneas `{ version, contentHash, archivedAt,
  insight }`. `latestVersion` es monótono y las versiones antiguas se recortan al añadir
  otra.
- El índice mensual guarda como máximo `INSIGHT_ARCHIVE_MAX_ENTRIES_PER_MONTH = 128`
  slugs (incluidos los retirados). Si se llena, se siguen actualizando los slugs ya
  archivados, pero los slugs nuevos se omiten y se contabilizan como `skippedCapped`; una
  retirada de un slug nuevo sin hueco devuelve `capped`. La cota evita crecimiento
  ilimitado por regeneraciones y se documenta como política explícita.
- `insightContentHash` excluye metadatos volátiles (`generatedAt`, `updatedAt`,
  `publishedAt`, `dataVersion` y scores dependientes de la fecha). Reejecutar la
  regeneración con el mismo contenido no crea versión ni reescribe el registro
  (idempotencia); solo un cambio visible crea una versión nueva.

## 3. Publicación, degradación y tipos desactivados

- `regenerateInsightsCatalog` y el recálculo de `getInsightsCatalog` llaman a
  `publishInsightsToArchive` **solo si el catálogo no está degradado**. Un catálogo
  degradado no se cachea como bueno ni se escribe en el archivo; las instantáneas
  anteriores quedan intactas.
- El job diario `insights-generation` regenera el último mes cerrado (que ya archiva) y
  hace una segunda sincronización idempotente para registrar en el log si el archivo no
  está disponible (`insights.archive_sync_failed`). El lock del job sigue evitando
  ejecuciones concurrentes.
- Los hallazgos retirados explícitamente que aparezcan en un catálogo nuevo se excluyen
  del catálogo publicado antes de cachearlo y se devuelven en `retiredSlugs`.
- `INSIGHTS_DISABLED_TYPES` se aplica ahora en la configuración por defecto de lectura y
  regeneración (`parseInsightsConfig`), y la clave de caché del catálogo incluye un
  sufijo `disabled=...` cuando hay tipos desactivados. En el archivo, un tipo
  desactivado no se escribe y su lectura devuelve `disabled` (404 público); al volver a
  activarlo reaparece sin perder versiones. La desactivación es operativa y reversible;
  no equivale a una retirada editorial.

## 4. Lectura de detalle y estados de error

`getInsightDetailData` (y `getInsightBySlug` como utilidad de catálogo) consulta el
catálogo vivo y el archivo:

1. Si el hallazgo vivo está publicado, su tipo está activo y el archivo no lo marca como
   retirado, se sirve el catálogo vivo (permite ver la versión actualizada).
2. Si el catálogo no lo contiene —por regeneración, supresión de repeticiones, límite o
   incluso catálogo degradado—, se sirve la última instantánea archivada activa.
3. Una retirada explícita, un tipo desactivado, un registro inválido o un slug inexistente
   producen 404 (`notFound`).
4. Si el archivo está configurado pero falla la lectura/Redis (`unavailable`) y no hay
   hallazgo vivo, se devuelve **503 temporal**, nunca 404. Si hay hallazgo vivo, se sirve
   el catálogo actual aunque el archivo no responda.
5. Si `REDIS_URL` no está configurado, el archivo se considera no disponible y la
   lectura mantiene el comportamiento anterior: catálogo actual o 404. En producción con
   Redis configurado, una caída de lectura se distingue del 404.

La portada, el buscador y el sitemap siguen leyendo **solo la caché pública**
(`getCachedPublicInsights`); no recalculan ni consultan el archivo por visita. El detalle
es la superficie que recupera instantáneas. Si se pierde la caché del catálogo del mes
anterior, la supresión de repeticiones puede reconstruir el catálogo previo desde el
índice/registros del archivo.

## 5. Retirada explícita

`retireArchivedInsight({ cityId?, monthKey, slug, reason?, nowIso? })` crea o actualiza
un registro `retired` (también si el slug aún no existía, como lápida preventiva),
conserva las versiones para auditoría y actualiza el índice. Es idempotente: repetir la
retirada devuelve `already_retired` sin escribir. Mientras exista la marca, la
regeneración no vuelve a publicar ese slug en el archivo ni en el catálogo cacheado.

La operación es explícita y no se expone una ruta administrativa para no cambiar la API
pública; queda exportada para herramientas operativas. Para revertir una retirada habría
que borrar/editar manualmente el registro y el índice con una revisión editorial
deliberada. No se borran instantáneas en la retirada.

## 6. Límites de persistencia, evicción y recuperación

- **No hay durabilidad garantizada.** “Sin TTL” solo evita que la entrada caduque por
  tiempo. Redis compartido puede perder claves por `maxmemory`/política de evicción
  (`allkeys-*`), `FLUSHDB`, reinicio sin persistencia, fallo de nodo, migración o borrado
  del espacio de nombres. No se debe prometer permanencia histórica sin copias de
  seguridad: harían falta RDB/AOF, réplica y backups verificados de Redis, y un plan de
  restauración.
- Cotas: máximo 5 versiones por slug y 128 slugs por mes/instancia; las versiones
  antiguas se recortan y un mes lleno rechaza slugs nuevos. Los meses ya escritos no se
  borran automáticamente, así que el tamaño total depende del número de meses
  regenerados y no es infinito en versiones pero sí puede crecer con el tiempo.
- Si se corrompe un registro, se rechaza (`invalid`) y no se sirve; un registro corrupto
  puede sustituirse por una instantánea válida en la siguiente publicación activa. Si se
  pierde el índice mensual, la lectura directa por slug sigue funcionando si el registro
  existe, pero el listado/reconstrucción del mes queda vacío hasta reescribir el índice
  (no se hace `SCAN` de Redis).
- **Recuperación**: (1) restaurar copia RDB/AOF o backup de Redis si existe; (2) volver a
  ejecutar la regeneración/archivo de los meses que aún estén en la ventana de datos
  activa para reconstruir sus slugs actuales; (3) si se restauró un backup anterior a una
  retirada, **reaplicar las retiradas** antes de republicar para no resucitar slugs
  retirados. Los meses antiguos cuyos datos ya no estén en la ventana no se reconstruyen
  desde el motor y dependen de la copia o de volver a cargar sus agregados.
- El archivo no guarda datos crudos ni degradados, no crea tablas ni requiere migración.

## 7. Integración y pruebas

Archivos de la entrega:

- `src/lib/insights/archive.ts` (nuevo): claves, validación Zod, hash, publicación,
  lectura/listado y retirada.
- `src/lib/insights/catalog.ts`: publicación al regenerar/calcular, exclusión de
  retirados, recuperación del catálogo previo desde archivo, configuración y caché con
  tipos desactivados.
- `src/server-functions/insights.ts`: detalle con catálogo vivo + archivo y distinción
  404/503.
- `src/jobs/insights-generation.ts`: sincronización idempotente y log de fallos de
  archivo.
- `tests/insights-archive.test.ts` y
  `tests/insights-archive-retrieval.test.ts`: aislamiento por instancia/mes/slug, sin
  TTL, degradados, validación, idempotencia, versiones y cotas, retirada, tipos
  desactivados, lectura tras regeneración, degradación con archivo, 503 frente a 404 y
  fallo de archivo con catálogo vivo.

Comandos ejecutados y resultado:

```text
bunx vitest run tests/insights-archive.test.ts tests/insights-archive-retrieval.test.ts \
  tests/insights-job.test.ts tests/insights-source.test.ts tests/insights-catalog.test.ts \
  tests/insights-cached-public.test.ts tests/insights-publication.test.ts
# 7 archivos, 45 pruebas correctas

bunx vitest run tests/insights-*.test.ts
# 9 archivos, 76 pruebas correctas (incluye reglas y el resto del motor)
```

Sin migraciones, dependencias nuevas, cambios de API pública, commit ni build en esta
intervención. La validación con Redis real (frío/caliente, evicción y restauración) y el
resto de la suite quedan para la integración/staging.
