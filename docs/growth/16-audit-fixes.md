# Plan de corrección tras auditorías independientes

Fecha: 2026-12-30. Base: auditorías de seguridad, estadística/archivo, interfaz/integración y plan/Git sobre el árbol local.

## Hallazgos prioritarios

### P0
- `routeTree.gen.ts` y `dist` no incluyen `/embed/*` ni `/api/og/growth`; `tsc` falla en sus rutas.
- Seis pruebas fallan por fixtures que aún esperan acontecimientos pendientes ya verificados (`inicio-curso-escolar`, `final-four-baloncesto`).

### P1
- Seguridad: memo de validación de runtime antes de validar; `CSP_REPORT_ONLY` elimina `X-Frame-Options` sin `frame-ancestors` efectivo; rate limit de embed fail-open/evadible por query; IP de cliente desde cabeceras si falta sello; CSP global demasiado permisiva para widgets sin JS.
- Insights: retirar un hallazgo no invalida caché de índice/portada/buscador/sitemap; meses fuera de retención horaria sin fallback a `DailySystemStat`; detalle regenera/publica meses arbitrarios; mes recién cerrado puede archivarse incompleto; `publishedAt` se reinicia; falta control de concurrencia publicación/retirada; `peak_hour_change` resta horas linealmente; línea base multi-día reutiliza días; cache key no incluye pesos/umbrales.
- Eventos: ranking por entidad sin días comunes/cobertura mínima; barrios siempre nulos; cobertura horaria DST no homogénea.
- SEO/UI: destinos ingleses no activados; OG dinámico no conectado en `head()`; analítica envía slugs en CTA y `route_key` de barrio/estación; canonical sin normalizar en destinos/eventos; alias `/barrios/...` roto/307; 404 de barrio/estación con copy de falta de datos; JSON-LD de barrio fija Zaragoza; frescura de barrio no propagada; comparador interactivo sin enlace a comparativa permanente; búsqueda de portada: Escape y ARIA/IDs; copy desactualizado.
- i18n: claves nav ausentes para ítems nuevos; nombres/distancias de destinos en estación inglesa en español; búsqueda global sin locale.
- Widgets/OG: retirada/desactivación de insights no se refleja en embed/OG; claves inválidas OG devuelven 400 con caché pública.
- Documentación: roadmap/testing/revisiones desactualizados y afirmaciones no verificables.

## Reparto

1. **Seguridad, embed y OG internals**: `src/server.ts`, `ops/start-server.mjs`, `src/lib/security/*`, `src/lib/embed*.ts`, `src/lib/growth-og*.ts`, `src/app/api/og/growth.ts`, tests de seguridad/embed/OG y `docs/growth/14-embed.md` no (docs los actualiza el orquestador).
2. **Insights catálogo/archivo/detalle**: `src/lib/insights/catalog.ts`, `archive.ts`, `src/server-functions/insights.ts`, `src/jobs/insights-generation.ts`, `src/app/descubre*`, tests de archivo/caché/publicación.
3. **Insights reglas/fuente**: `src/lib/insights/rules/**`, `source.ts`, `event-links.ts`, tests de reglas/fuente/eventos.
4. **Eventos y fixtures de calendario**: `src/lib/city-event-analysis.ts`, `src/server-functions/events.ts`, `src/app/eventos*`, tests `city-events*`, fixtures obsoletos de indexabilidad/sitemap.
5. **Destinos**: `src/lib/destinations.ts`, `src/server-functions/destinations.ts`, `src/lib/i18n/destinations*`, `src/app/destinos/**`, tests de destinos.
6. **Barrios/comparador**: `src/lib/seo-districts.ts`, `district-reliability-server.ts`, `src/server-functions/seo-details.ts` (loader barrio), `src/app/estadisticas/barrios/**`, `src/app/comparar*.tsx`, `src/app/comparar/_components/InteractiveComparePanel.tsx`, tests de barrios.
7. **Búsqueda, navegación e i18n**: `src/lib/i18n/locales.ts`, `messages/nav.ts`, `nav-labels.ts`, `messages/home.ts`, `src/lib/global-search.ts`, `src/server-functions/global-search.ts`, `src/app/_components/PublicSearchForm.tsx`, `search/useGlobalSearchSuggestions.ts`, `HomeLiveSection.tsx`, `src/app/explorar.tsx`, tests de búsqueda/i18n.
8. **Estación, SEO y alias**: `src/lib/analytics/events.ts`, `src/lib/seo-head.ts`, `src/app/index.tsx`, `src/app/barrios/$districtSlug.tsx`, `src/app/estadisticas/estaciones/$stationId.tsx`, `src/lib/i18n/messages/station.ts`, tests de estación/SEO/analítica.

## Criterio de cierre
- Todas las pruebas Vitest y Playwright en verde; `tsc`, lint y build correctos.
- `routeTree.gen.ts` regenerado y contrato de rutas verificando `/embed/*` y `/api/og/growth`.
- Docs sincronizados y sin mezclar WIP de entorno.
- Validación con PostgreSQL/Redis sintéticos y staging explícitamente separada.


## Resultado de la corrección (2026-12-30)

Los ocho bloques se implementaron con subagentes DeepSeek Flash y se integraron:

- [x] Bloque 1: validación runtime, CSP/tema, rate limit/IP, cabeceras de error, embed y OG.
- [x] Bloque 2: retirada inmediata, detalle sin regeneración, sellado, `publishedAt`, CAS y caché configurada.
- [x] Bloque 3: fallback diario, DST, hora pico circular, noche completa y calendario público.
- [x] Bloque 4: cobertura por entidad, barrios, líneas base únicas, DST real, consulta única y canonical.
- [x] Bloque 5: canonical/308, locale inglés, enlaces localizados y OG de destinos.
- [x] Bloque 6: frescura de barrio, errores, JSON-LD configurado, OG, CTA sin slugs y comparador enlazado.
- [x] Bloque 7: `/en/destinos`, nav i18n, búsqueda localizada, ARIA/Escape y copy actualizado.
- [x] Bloque 8: analítica sin IDs/slugs, destinos localizados en estación, OG/article, raíz y alias 308.
- [x] `routeTree.gen.ts` regenerado; `/embed/*` y `/api/og/growth` registrados.
- [x] Integración: `HeaderSearch`/`explorar` con locale, `llms.txt` con destinos ingleses, OG conectado en insight/informes.
- [x] Validación local: 291 archivos de pruebas correctos, 1 omitido; 1907 correctas, 9 omitidas. TypeScript y lint limpios; build correcto.
- [x] Playwright específico `growth-`: 28 correctas, 1 omitida (aceptación PostHog requiere configuración de build).
- [x] Pruebas HTTP reales con PostgreSQL/Redis temporales: `/embed/estacion/1` 200 con CSP estricta; `/api/og/growth?...` PNG 200; 400 sin caché; 308 canónico.
- [ ] Suite Playwright completa con dataset realista de staging: en el entorno sintético las specs previas de dashboard/smoke fallan por falta de informes/distritos/datos de estación.
- [ ] Separar WIP de entorno y validar en staging antes de desplegar.
- [ ] Revisión de rendimiento con datos reales y persistencia Redis respaldada.


## Cierre de traducciones y separación de ramas (2026-12-30)

- WIP de entorno separado en `wip/env-migration` (`999106fa`); crecimiento en
  `feat/growth-observatory`.
- Inglés completado para portada, barrios, eventos, informes, descubrimientos y
  comparativa de barrios, con rutas `/en/...`, canonical/hreflang/sitemap/llms.
- Validación documental de destinos con OSM/Nominatim y GBFS oficial; pendiente visita
  física de campo.
- Límites: exportaciones API de informes y texto de tarjetas OG siguen en español;
  narrativa manual no reconocida y descubrimientos antiguos sin campos ingleses caen
  honestamente a su texto original.
