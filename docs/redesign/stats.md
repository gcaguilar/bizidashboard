# Estadísticas `/estadisticas` — auditoría y entrega

Fecha: 2026-12-31. Referencia local: `fc39ac73` con el árbol de trabajo compartido de la Entrega 1. Sin commits, sin despliegue y sin `build` global.

Alcance de esta entrega:

- `src/app/estadisticas/index.tsx`
- `src/lib/i18n/stats.ts` (diccionario propio del hub, fuera del registro común)
- `src/lib/stats-hub.ts` (constructor puro del snapshot)
- `src/server-functions/stats-hub.ts` (loader del hub)
- `tests/stats-hub.test.tsx` y ajuste de dos aserciones de fuente en `tests/public-ux-regressions.test.ts`
- este documento

No se han tocado navegación, cabecera, portada, `src/styles.css`, `src/lib/routes.ts` ni otras páginas.

## 1. Auditoría previa de `/estadisticas`

Antes de la entrega, `/estadisticas` era una ruta estática sin loader ni estados de datos:

- Usaba `SiteBreadcrumbs` fuera de la cabecera y un `<header className="ui-page-hero">` propio con un único H1.
- Las tres secciones eran `<p>` en mayúsculas, sin jerarquía `h2`; las ocho tarjetas eran enlaces con `<p>` de título y descripciones de 11 px, sin encabezados `h3`.
- No había bloque de relacionados ni `PublicPageViewTracker`.
- El bloque «Respuesta rápida» contenía la frase fija «a 20/10/2026 la red tenía 276 estaciones operativas» y enlazaba al dato de estaciones y a las preguntas frecuentes como si fueran la fuente del número actualizado.
- No había diccionario propio: todo el copy estaba fijado en español dentro del TSX.
- La tarjeta de Redistribución estaba en «Quiero ver evolución» aunque su finalidad es analizar problemas de disponibilidad.

## 2. Procedencia de la referencia al 20 de octubre

**Conclusión: era una fotografía manual del momento de la publicación, no una observación derivada de los datos de la aplicación.**

Evidencias:

1. `git blame` de la línea antigua de `src/app/estadisticas/index.tsx` la atribuye al commit `ce4d5b24` (`feat(content): add public answer, trust and discovery pages`, 20 de octubre de 2026 a las 15:02:02 +0200). Ese mismo commit añadió en `src/lib/faq-content.ts` las respuestas «A 20 de octubre de 2026, la red tenía 276 estaciones operativas» y «A las 14:19 del 20 de octubre de 2026 había 1.154 bicis y 4.221 anclajes libres». La fecha coincide con la fecha/hora del commit, no con una muestra registrada por el código.
2. La ruta no tenía loader, consulta ni servicio que produjera esa cifra o fecha: ambos valores eran literales en el JSX. No existía en el repositorio una fuente versionada que demostrara el dato del 20/10/2026; la evaluación de producto más cercana es `docs/evaluacion-datosbizi-2026-10-18.md` (18/10/2026). La base SQLite de desarrollo contiene otro estado de ejemplo (275 estaciones y muestras de marzo de 2026), por lo que tampoco procede de ahí.
3. Presentar esa foto como «Respuesta rápida» en una web que promete datos actualizados, y remitir a unas FAQ que repetían la misma fecha, convertía una referencia histórica en una cifra engañosa. El 31/12/2026 la frase ya tenía más de dos meses.

Decisión: eliminar la fecha y la cifra fijas del hub y derivar la respuesta del **último dato real disponible** desde el mismo snapshot compartido que usan `/estado` y la portada. No se altera ninguna fórmula: el constructor solo lee `lastUpdated.lastSampleAt`, `coverage.lastRecordedAt` y `quality.freshness.lastUpdated` para elegir la observación válida más reciente, y `quality.volume.recentStationCount` con `stats.totalStations` como respaldo para el número de estaciones. Si no hay observación válida se muestra un estado explícito de ausencia (nunca `0` ni una fecha inventada).

Queda fuera de este alcance el resto de superficies; la FAQ fue corregida por otro agente en la misma Entrega 1.

## 3. Cambios realizados

### Datos y fecha de observación

- `src/server-functions/stats-hub.ts`: `getStatsHubData` consulta `fetchSharedDatasetSnapshot()` (cacheado) y degrada a `buildFallbackDatasetSnapshot` si falla; no lanza error de página.
- `src/lib/stats-hub.ts`: `buildStatsHubSnapshot` devuelve `{ observedAt, stationCount, dataState, isFresh }`. Valida fechas, elige la más reciente, usa el recuento de la última muestra o el total como respaldo y mantiene `null` cuando falta el dato.
- El hub muestra «Última observación: …» en la cabecera y una «Respuesta rápida» con la fecha real y, si existe, el número de estaciones con datos. El texto contextual explica que la red cambia con el mantenimiento y las ampliaciones y enlaza al recuento actualizado y al estado de los datos. Si el snapshot es parcial, caducado o falla, aparece `DataStateNotice` con acción a `/estado`; si no hay observación, se muestra el mensaje de ausencia y los mismos enlaces de consulta.

### Jerarquía y recorridos por finalidad

- Cabecera con `InteriorHeader` (migas incluidas, `meta` con datos públicos y fecha de observación, acciones primaria y secundaria) y un único H1.
- Secciones con `h2` e introducción; tarjetas con `h3`, descripción legible y superficie interactiva canónica.
- Recorridos reorganizados por finalidad:
  - **Necesito una bici ahora**: Mapa avanzado y Estaciones con más bicis.
  - **Quiero analizar uso y problemas**: Ranking de estaciones, Barrios de `{city}` (condicional a la capacidad `instance.districts`), Horarios y patrones y Redistribución (movida desde evolución; se conservan `ctaId` y `destination`, y la fuente analítica pasa a `stats_hub_analyze`).
  - **Quiero ver evolución**: Timelapse de la red y Viajes e informes.
- `RelatedContent` al final con cuatro destinos: recuento de estaciones, estado de los datos, metodología y preguntas frecuentes. `RelatedContent` aplica deduplicación, exclusión de ruta actual, límite de cuatro y seguimiento propios.

### i18n propio, sin registro común

- `src/lib/i18n/stats.ts` define `statsMessages` con español e inglés completos y `createStatsTranslator`. No se ha importado ni añadido nada en `src/lib/i18n/messages/index.ts`; el área es independiente y los parámetros `{system}`, `{city}` y `{brand}` salen de la configuración de instancia.
- `/estadisticas` no está en `TRANSLATED_ROUTE_PATTERNS`, así que su URL, su `head()` en español, su canonical y la ausencia de hreflang se conservan intactos. El contenido admite `locale="en"` para cuando la ruta se traduzca, manteniendo las rutas internas españolas.

### Multiciudad, tema y capacidades

- Se usan `getSystemName()`, `getCityName()`, `getBrandName()` y la configuración de instancia; no hay literales de ciudad ni de marca.
- La tarjeta de barrios se muestra solo si la instancia tiene `districts`, igual que la visibilidad de navegación. El resto de capacidades del hub siguen disponibles.
- Todo el marcado usa tokens semánticos y utilidades existentes (`ui-page-hero`, `ui-section-card`, `ui-surface-block`, `ui-inline-action`, `ui-chip`, `text-[var(--foreground)]`, `text-[var(--muted)]`). No se añaden hex, CSS global ni tokens nuevos; claro y oscuro se heredan de `src/styles.css`.
- SEO: se mantienen título, descripción, canonical, breadcrumbs y JSON-LD `CollectionPage`; el JSON-LD pasa por `localizeStructuredData` (sin cambios en español).
- Analítica: se preservan `ctaEvent` existentes (incluidos `ctaId` y `destination`), se añaden eventos de navegación estables para los enlaces de respuesta rápida y se incorpora `PublicPageViewTracker` con `routeKey="stats_hub"`.
- Accesibilidad: H1 único, jerarquía H2/H3, migas con `aria-current`, foco visible de `TrackedLink`, botones con altura táctil existente y estados anunciados con el `role="status"` de `DataStateNotice`.

## 4. Pruebas ejecutadas

Sin `build` global:

- `bunx vitest run tests/stats-hub.test.tsx tests/public-ux-regressions.test.ts tests/interior-layout.test.tsx` — **61 pruebas superadas** (10 del hub, incluidas snapshot, diccionario es/en, render es/en, capacidades de barrios, estado sin observación, estado caducado, SEO y regresión de literales antiguos).
- `bunx oxlint src/app/estadisticas/index.tsx src/lib/i18n/stats.ts src/lib/stats-hub.ts src/server-functions/stats-hub.ts tests/stats-hub.test.tsx` — sin avisos.
- `tests/seo-page-contract.test.ts` se ejecutó también: el contrato del hub (`CollectionPage` + `buildBreadcrumbStructuredData(breadcrumbs)`) pasa; el fallo restante de ese archivo corresponde a `src/app/informes/index.tsx`, fuera del alcance de esta entrega y en edición concurrente.

## 5. Limitaciones y pendientes fuera de alcance

- No se han capturado pantallas de navegador ni ejecutado Playwright en esta entrega; la comprobación visual de 390/768/1440 y tema oscuro queda para la validación conjunta.
- La fecha usa el formato de `/estado` (`formatStatusDateTime`); si se unifica el formato de observación en un componente compartido, el hub debería adoptarlo sin cambiar el loader ni los textos de estado.
- Si en el futuro se añade `/estadisticas` a `TRANSLATED_ROUTE_PATTERNS`, bastará con resolver el `locale` en `head()` y pasar `locale` a `buildSeoHead`; el diccionario inglés ya está preparado.
