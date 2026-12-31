# Estado actual — rediseño de interiores (Fase 0)

Fecha: 2026-12-31. Referencia local: `fc39ac73` (árbol de trabajo con `docs/redesign/` sin commit). Alcance: auditoría de solo lectura del repositorio y comprobación HTTP de lectura contra `https://datosbizi.com` el 2026-12-31. No se ha modificado código de aplicación ni se ha hecho commit.

La matriz detallada por ruta está en [`routes.md`](./routes.md).

## 1. Resumen ejecutivo

El producto tiene una superficie pública amplia y funcional: portada, dashboard operativo, comparador, informes mensuales con exportación, estado, metodología, API/OpenAPI, MCP (cuando se configura), BiciRadar, planificador, estadísticas, fichas de estación y barrio, destinos, acontecimientos, descubrimientos, embeds y páginas legales. Las URLs públicas del contrato de `docs/product/datosbizi-observatorio.md` existen y las rutas antiguas tienen redirects; las fichas dinámicas devuelven 404 real en los casos revisados.

Pero la implementación actual no coincide del todo con la identidad y el relato del producto:

1. **La marca visible en producción es `BiciDashboard`.** El dominio es `datosbizi.com`, pero el HTML de producción devuelve `BiciDashboard` en `<title>`, cabecera, `og:site_name`, JSON-LD y `__BICIDASHBOARD_INSTANCE_CONFIG__`. Coincide con el valor por defecto del código. El HTML público no permite saber si producción fija `BRAND_NAME` explícitamente.
2. **Hay fechas y cifras de octubre de 2026 hardcodeadas** en `/estadisticas`, en las FAQ y en textos legales. En producción se sirve literalmente «a 20/10/2026 la red tenía 276 estaciones operativas» y «A las 14:19 del 20 de octubre de 2026 había 1.154 bicis y 4.221 anclajes libres».
3. **La configuración de producción está en modo neutro**: `features` todas a `false` y `links` de instancia a `null` (comprobado en el HTML de `datosbizi.com`). Eso oculta BiciRadar de cabecera/sitemap, deja `/mcp` como «no configurado», hace que `/wrapped` redirija a `/`, y reduce las opciones de `/contacto`.
4. **Hay deriva entre documentación, SEO y API**: `/developers` afirma un gating de CSV que no aplica a `/api/history?format=csv` ni a alertas históricas en todos los casos; OpenAPI solo declara 16 paths y omite, entre otros, `/api/predictions`; el sitemap incluye `/dashboard` como indexable mientras `seo-policy.ts` lo clasifica como no indexable.
5. **La suite y la documentación están parcialmente desfasadas** respecto a la portada rediseñada: `tests/e2e/smoke.spec.ts` busca el H1 antiguo «Entiende cómo está Bizi Zaragoza», cuando la portada actual usa «Zaragoza en bicicleta.». La propia documentación de producto conserva textos de la línea base anterior (por ejemplo, «Bizi Zaragoza ahora mismo»).

El rediseño de interiores debe tratar estos puntos como deuda de contrato/verdad antes de cambiar solo estilos.

## 2. Qué existe y qué falta (contraste)

| Área | Existe y funciona en código | Falta, está incompleto o no coincide |
|---|---|---|
| Portada `/` | Hero vivo, diagnóstico, mapa, favoritas, barrios, tendencia, último informe, datos abiertos, FAQ; datos configurables por instancia; i18n. | Marca por defecto `BiciDashboard`; mapa pesado en el primer viewport de tablet/escritorio; prueba E2E de humo con H1 antiguo. |
| Dashboard `/dashboard` y vistas | Cuatro modos, URL con estado (`mode`, `timeWindow`, `stationId`), mapa diferido, filtros, carga y error propios, alertas/ayuda/conclusiones/flujo/estaciones/redistribución. | Política SEO contradictoria para `/dashboard`; algunas subrutas no tienen error/pending propios; copy técnico y acentos pendientes en varias tarjetas; `/dashboard/views/$mode` y `/dashboard/{datos,investigacion,operaciones}` redirigen con query. |
| Comparador `/comparar` | Hub interactivo, presets, veredicto, bandas, URL compartible; inglés; comparativa permanente de barrios con canonicalización y 404. | `/comparar` y la comparativa de barrios son `noindex`; estados vacíos degradados frecuentes; enlace primario a `/dashboard/views/research` pasa por redirección. |
| Informes `/informes` y `/informes/:month` | Índice, detalle mensual, gráficos diferidos, anomalías, barrios, redistribución, eventos, exportación PDF/CSV/JSON, PDF en servidor con fallback cliente, caché/sellado. | Sin error/pending propios en el índice; copy/estructura del índice aún genérica; estados de mes sin publicar y fallo de PDF por revisar visualmente; identidad `BiciDashboard` en producción. |
| Estado `/estado` y metodología `/metodologia` | Separación pipeline vs equilibrio de red, frescura, cobertura, versiones, incidentes, registro de métricas, FAQ y JSON-LD; inglés en metodología. | `/estado` no tiene error/pending propios; JSON-LD `Dataset.url` relativo en `/estado`; dates/observación no unificadas entre footer, portada y estado; documentación de métricas aún dispersa según `docs/growth/00-audit.md`. |
| Desarrolladores y MCP | `/developers` con ejemplos, descargas, registro/login de claves, estado; `/mcp` con guía condicionada por flag. | Gating de CSV documentado no implementado igual en todas las rutas; OpenAPI incompleto; `mcp` no configurado en producción y hardcodea «BiziDashboard MCP»/`bizidashboard`; auth/desarrollo no tienen E2E completo. |
| BiciRadar, planificador, Wrapped | `/biciradar` independiente del dashboard; `/planificar` con geocodificación y predicción; `/wrapped` con CSS propio y modo fullscreen. | En producción BiciRadar está oculto por flag y sin CTAs; `/planificar` llama directamente a Nominatim público sin usar `NOMINATIM_BASE_URL`; `/wrapped` redirige a `/` con flag `false`; no hay contenido anual activo. |
| Estadísticas `/estadisticas` y landings | Hub, estaciones, barrios, horarios, viajes, redistribución, evolución con timelapse; landings SEO de adquisición; JSON-LD, canonical, hreflang donde aplica. | **Fecha/cifra fija del 20/10/2026** en el hub; FAQ con las mismas cifras; varias landings comparten plantilla y fecha «Actualizado» sin hora; la landing de evolución carga MapLibre diferido pero el estado de URL solo cubre granularidad/mes en `loaderDeps`. |
| Fichas públicas de estación y barrio | `/estadisticas/estaciones/:id` y `/estadisticas/barrios/:slug`: 404 real, SEO/OG, JSON-LD, estados parciales, predicción, histórico, comparativas, destinos cercanos. | Ficha de estación no tiene histórico visual rico según evaluación previa; barrio sin todos los indicadores de disponibilidad/franja; datos y fechas de observación con formatos dispares; duplicidad de concepto con la ficha operativa de `/dashboard/estaciones/:id`. |
| Destinos, acontecimientos, descubrimientos | Rutas completas para Zaragoza: índices, fichas, fuentes, OG dinámico, embeds, JSON-LD, estados vacío/parcial, 404, i18n. | Dependen de `isGrowthCity()` y de datos editoriales locales; `/destinos` y `/eventos` no están enlazados desde la cabecera principal (solo footer/buscador); `/descubre` no tiene enlace principal en cabecera; el enlace a BiciRadar puede quedar sin promo si el flag está apagado. |
| Buscador y explorar | `/explorar?q=` con resultados agrupados, noindex; header search. | No busca de forma homogénea todo el catálogo nuevo según la auditoría de crecimiento; enlaces internos del hub pasan por redirecciones de modo; estados sin resultados existen pero la jerarquía puede mejorar. |
| Páginas secundarias y legales | About, prensa, contacto, FAQ, privacidad, aviso legal, enlaces de footer, consentimiento. | Fechas legales fijas; FAQ con cifras obsoletas; contacto/about dependen de `links` vacíos en producción; prensa es solo Zaragoza; sin selector de idioma para estas rutas (documentado como español). |
| SEO técnico | `robots.txt`, `sitemap.xml` dinámico con meses/barrios/estaciones/destinos/eventos/insights e inglés, canonicals, OG/Twitter, JSON-LD, redirecciones 308, noindex condicional, `llms.txt`, feed RSS, manifest. | Sitemap incluye `/dashboard` aunque `seo-policy` lo excluye; `llms-full` y `/developers` dependen de un OpenAPI incompleto; manifiesto estático `public/manifest.json` aún dice `BiciDashboard`; `public/manifest.json` e icono pueden divergir; faltan pruebas de redirecciones reales detrás de proxy/CDN. |
| Embeds | Cuatro widgets HTML server-side: estación, barrio, informe, descubrimiento; CSP/frame policy, rate limit, 404/429, noindex, temas. | Sin E2E de iframe/CSP; `embed/barrio` usa `new Date()` como `updatedAt` en lugar de la fecha real del dato; `embed/descubrimiento` depende de visibilidad pública del insight. |
| API `/api/*` | 38 declaraciones de ruta: lectura pública con ETag/304, rate limit, CSV, PDF, OG, auth, claves, móvil, salud, Sentry, collects; `withPublicApiRoute` centraliza acceso y errores. | OpenAPI solo 16 paths; `/api/predictions` ausente; rutas `api/reports`, `api/og/*`, `api/auth/*`, `api/developer/*`, `api/relay` fuera del guard de métodos del proxy; `/api/version` puede ejecutar `git` por petición; `/api/health` y `/api/geo` redirigen con status de router; varios endpoints no tienen test de ruta dedicado (heatmap, patterns, developer, relay, etc.). |
| Idiomas | Inglés para portada, metodología, estaciones, destinos, barrios, comparador, informes, descubrimientos, eventos, explorar y comparativa de barrios; hreflang/sitemap. | El resto sigue en español; las pruebas de cabeceras/redirección `/en` no cubren el proxy real; algunos textos dinámicos permanecen en español por decisión documentada. |
| Analítica y errores | PostHog con consentimiento, catálogo de eventos, Sentry en cliente/servidor, túnel propio, `RouteErrorReporter`. | La portada rediseñada exige revisar que eventos nuevos sigan el catálogo y no se dupliquen; no hay verificación reciente de todos los estados de error en navegador. |
| Pruebas | 387 archivos bajo `tests/` (Vitest + Playwright); 9 specs E2E (`smoke`, `public-navigation`, `dashboard-navigation-and-filters`, `growth-destinations`, `growth-events`, `growth-insights`, `growth-privacy-analytics`, `growth-privacy-vitals`, `i18n-english-surfaces`), más pruebas de API, SEO, i18n, estados, jobs y datos. | `smoke.spec.ts` está desfasado respecto al H1 de la portada; no hay una matriz E2E exhaustiva de todas las rutas públicas ni de redirects reales; faltan pruebas de gating de API frente a `/developers`, de manifest estático, de PDF fallback y de embeds en navegador. |

## 3. Identidad: `DatosBizi` frente a `BiciDashboard`

### Evidencia comprobada

- **Contrato de producto**: `docs/product/datosbizi-observatorio.md` llama al producto **DatosBizi** (observatorio público) y separa **BiciRadar** como producto de consulta individual. El dominio configurado en `.env` es `APP_URL=https://datosbizi.com`.
- **Código**: `src/lib/instance-config.ts` define `DEFAULT_BRAND_NAME = 'BiciDashboard'` y `brandName = readString(env, 'BRAND_NAME') ?? DEFAULT_BRAND_NAME`. `.env.example` también propone `BRAND_NAME=BiciDashboard`. El `.env` revisado no define `BRAND_NAME`.
- **Producción (HTML obtenido el 2026-12-31)**:
  - `<title>bici pública Zaragoza en tiempo real: estaciones y bicis | BiciDashboard</title>`
  - Cabecera: `BiciDashboard`; `og:site_name`: `BiciDashboard`; JSON-LD `Organization`/`WebSite`: `BiciDashboard`.
  - `window.__BICIDASHBOARD_INSTANCE_CONFIG__` embebido: `"brandName":"BiciDashboard"`, `"features":{"biciradarPromo":false,"wrapped":false,"mcp":false,"feedback":false,"social":false}`, `"links":{"ownerName":null,"ownerUrl":null,"contactUrl":null,"repositoryUrl":null,"instagramUrl":null,"feedbackUrl":null,"mcpServerUrl":null}`.
  - `/estadisticas`: `<title>Estadísticas bici pública Zaragoza - BiciDashboard</title>`.
  - `/preguntas-frecuentes`: respuestas con `BiciDashboard`.
- **Fallbacks y textos hardcodeados**:
  - `BiciDashboard` como fallback si falla la configuración en `src/lib/i18n/messages/index.ts`, `destinations.ts`, `events.ts`, `compare.ts`, `districts.ts`, `explore.ts`, `home-faq.ts`.
  - `BiciDashboard` en `src/lib/social/media.ts`, `scripts/generate-og-image.mjs`, `public/manifest.json` y `tests/social-*`.
  - `src/app/mcp.tsx` usa el literal «BiziDashboard MCP» y `McpInstallGuide.tsx` menciona `bizidashboard` en el comando/instrucciones.
  - `src/lib/openapi-document.ts` titula la API «Bizi Dashboard API».
- **Claves internas**: `bizidashboard-*` en `localStorage`, `window.__BICIDASHBOARD_INSTANCE_CONFIG__`, `datosbizi:analytics-consent-change` y `http://datosbizi.local` en analítica son identificadores técnicos. No deben confundirse con marca visible; cambiarlos sin migración rompería preferencias existentes. Si se renombran, hacerlo con lectura de claves antiguas y no como parte de un cambio cosmético.

### Consecuencia y decisión necesaria

La documentación de crecimiento (`docs/growth/00-audit.md`, sección 5) afirma que la marca está «resuelta y configurable» y que «el despliegue de Zaragoza debe configurar `BRAND_NAME=DatosBizi`». La comprobación de producción muestra que **esa configuración no está aplicada** (o el despliegue no la recibe). Para el rediseño:

- Decidir si el valor por defecto del código debe seguir siendo neutro (`BiciDashboard`) o pasar a `DatosBizi`; en cualquier caso, el despliegue de Zaragoza debe declarar explícitamente `BRAND_NAME=DatosBizi`, `SYSTEM_NAME`, `CITY_NAME`, `LINKS` y flags en su entorno/secretos, no depender de defaults.
- Corregir los textos visibles hardcodeados (`/mcp`, `McpInstallGuide`, `public/manifest.json`, script de OG, OpenAPI).
- Revisar las pruebas que hoy esperan `BiciDashboard` por defecto: tendrán que fijar explícitamente el entorno de prueba o actualizar la expectativa; no deben convertirse en una barrera para configurar la marca real.
- No tocar la marca ni la lógica de **BiciRadar** (producto separado según contrato).

## 4. Fecha antigua de estadísticas y cifras fijas

### Evidencia comprobada

- `src/app/estadisticas/index.tsx:54`:
  - «**Respuesta rápida:** a 20/10/2026 la red tenía 276 estaciones operativas.»
  - En producción se sirve exactamente esa frase (comprobado por HTTP).
- `src/lib/faq-content.ts:37` y `:44`:
  - «A 20 de octubre de 2026, la red tenía 276 estaciones operativas…»
  - «A las 14:19 del 20 de octubre de 2026 había 1.154 bicis y 4.221 anclajes libres…»
  - En producción `/preguntas-frecuentes` incluye ambas respuestas también en JSON-LD `FAQPage`.
- Fechas legales fijas: `src/app/privacidad.tsx` («20 de noviembre de 2026») y `src/app/aviso-legal.tsx` («20 de octubre de 2026»). Son textos legales, no datos de red, pero muestran el mismo patrón de fecha manual.
- Otras cifras de red pueden aparecer en documentación/social (`docs/social/instagram-story-patterns.md`, validaciones de crecimiento), pero no son rutas públicas; el problema visible está en `/estadisticas` y FAQ.

### Consecuencia y decisión necesaria

La fecha de hoy es 2026-12-31 y la propia web presume de «datos actualizados». Una respuesta rápida con una foto de hace más de dos meses contradice esa promesa y puede quedar desactualizada también en datos (276 estaciones era la cifra de octubre; no debe asumirse como la actual). Además, el `FAQPage` JSON-LD replica esas cifras, amplificando el problema en buscadores y asistentes.

Cambio recomendado para el rediseño:

- Eliminar las cifras fijas de la FAQ y de `/estadisticas`; usar enlaces a `/cuantas-estaciones-tiene`, `/estadisticas/estaciones` o `/donde-hay-bici`, o generar la respuesta desde el mismo loader vivo con una fecha de observación explícita.
- Si se mantiene una cifra histórica como contexto, etiquetarla como «dato de ejemplo/fecha histórica» y no como «respuesta rápida» del estado actual; actualizar también el texto de citación para no fijar un año si no procede.
- Unificar el formato de fecha/hora de observación entre portada, footer, `/estado`, `/estadisticas` y landings. El usuario debe poder distinguir «fecha de la muestra» de «fecha de publicación/actualización de la página».
- Añadir una prueba que falle si reaparecen cadenas como `20/10/2026`, `276 estaciones`, `1.154 bicis` o `4.221` en las rutas/FAQ.

## 5. Estados de carga, error y vacío: cobertura real

### Lo que existe

- **Carga global**: `PublicPageLoading` como `defaultPendingComponent` en `router.tsx`; `DashboardPageLoading` en el layout de dashboard; `StationsSkeleton` y `StationDetailSkeleton` en fichas de estación; `PublicPageLoading` en el resto que no define `pendingComponent`.
- **Error global**: `PublicErrorPage` para rutas sin `errorComponent`; `RouteErrorReporter` enlaza con Sentry; errores propios en dashboard y subrutas, fichas de estación/barrio, comparador y comparativa de barrios, informes mensuales, destinos, eventos, descubrimientos y redistribución.
- **No encontrado**: `NotFoundPage` global; 404 real (`throw notFound()`) en estaciones públicas, barrios, destinos, eventos y descubrimientos; fichas operativas de dashboard también lanzan `notFound()`. La ficha pública de estación inexistente ya no devuelve 200 con esqueleto (corrige el hallazgo de la evaluación de octubre).
- **Vacío/parcial**: `DataStateNotice` con estados `loading/empty/no_coverage/insufficient/partial/provisional/stale/error/ok` en `src/lib/data-state.ts`; `EmptyStateCard`; `WidgetEmptyState`; estados de cobertura y frescura en destinos/barrios/eventos/descubrimientos; `fallbackContent` en landings SEO; estados de `DataState` en dashboard y comparador.
- **Degradación de datos**: las server functions y los lectores de API tienen fallbacks por fuente; los informes cachean/ sellan; el estado de datos se propaga a las cabeceras `robots` en fichas y landings condicionadas.

### Brechas observadas

- No todas las rutas con loader tienen `errorComponent` ni `pendingComponent` propios; el usuario ve el componente global aunque el contexto sea una tabla/panel concreto. Conviene una auditoría de estados por entrega (no necesariamente crear un componente por ruta, sí definir el estado mínimo).
- Los estados de error de fuentes en API y páginas no están cubiertos por E2E de navegador; la evaluación de octubre ya señaló que no se observó error de red visible en el panel. Las pruebas unitarias cubren muchos casos, pero no la experiencia completa.
- El estado «sin datos» de `/estadisticas` y FAQ está contradicho por cifras fijas; hay que separar estado real (loader) de copy estático.
- Varias páginas usan fechas con formatos distintos (`formatDateLabel`, `formatDateLabel` sin hora, ISO crudo en slugs/URLs, fechas legales manuales). Unificar en el sistema de formato existente (`src/lib/format.ts`).
- `/prensa` y `/dashboard/redistribucion` tienen estados de carga/consulta propios que no están cubiertos por pruebas E2E específicas en el inventario actual.

## 6. Componentes reutilizables y deuda de diseño

### Inventario prioritario

- **Layout/navegación**: `PageShell`, `SiteBreadcrumbs`, `PageHeaderCard`, `Header`, `Footer`, `HeaderSearch`, `HeaderSession`, `LanguageSwitcher`, `PublicSearchForm`, `NavigationProgress`, `ConsentBanner`, `FeedbackCta`/`FeedbackDialog` (cuando feedback está activo).
- **Estados**: `PublicPageLoading`, `PublicErrorPage`, `NotFoundPage`, `DataStateNotice`, `EmptyStateCard`, `Skeleton`, `WidgetEmptyState`, `DashboardPageLoading`, `StationDetailSkeleton`, `StationsSkeleton`.
- **UI base**: `Button`, `Card`, `Badge`, `Input`, `Select`, `Checkbox`, `Tabs`, `Table`, `MetricCard`/`MetricGrid`, `Alert`, `Dialog`, `Popover`, `Tooltip`, `Accordion`, `Progress`, `ScrollArea`, `StationStatusBadge`/`StationStatusLabel`.
- **Datos y SEO**: `buildSeoHead`, `buildBreadcrumbStructuredData`, `toJsonLdScript`, `buildItemListStructuredData`, `SiteBreadcrumbs`, `ActivityIndexHint`, `MetricEvidence`, `ShareButton`, `WhatsAppShareLink`, `TrackedLink`, `TrackedAnchor`, `PublicPageViewTracker`, `ObservatoryEventTracker`, `NetworkBriefingViewTracker`.
- **Formato/i18n**: `formatInteger`, `formatPercent`, `formatRatioDelta`, `formatDateLabel`, `formatHourRange`, `formatDateTimeLabel`, `useLocale`/`useT`, `translate`, diccionarios `src/lib/i18n/messages/*`, helpers por área (`reports`, `compare`, `districts`, `events`, `destinations`, `explore`, `insights`).
- **Mapas/gráficos**: `MapEngine` (lazy, MapLibre/react-map-gl), `MapPanel`, `EvolutionMap` (lazy), `ChartWrapper`, `MeasuredResponsiveContainer`, `ReportCharts` (lazy, Recharts), `EvolutionClient`.
- **Datos/dominio**: `data-state.ts`, `format.ts`, `months.ts`, `product-copy.ts`, `metric-registry.ts`, `system-status.ts`, `filters/search` (`dashboard-search`, `compare-search`, `global-search`), `monthly-report*`, `comparison-hub*`, `rebalancing-*`, `destinations`, `city-events`, `insights/*`.
- **Embeds**: `embed.ts`, `embed-data.ts`, `embed-http.ts`, `embed-policy.ts`.

### Deuda de diseño que el rediseño debe resolver sin romper contratos

- Lenguaje visual y jerarquía distintos entre el bloque «observatorio» (portada/dashboard/informes) y las plantillas SEO/estadísticas (muchas tarjetas y textos repetidos). Reutilizar patrones en lugar de crear variantes por ruta.
- Diferencia poco visible entre **ficha operativa** (`/dashboard/estaciones/:id`) y **ficha pública** (`/estadisticas/estaciones/:id`); el usuario necesita señalización clara, no solo distinta URL/estilo.
- Terminología: «viajes», «actividad», «demanda», «ocupación», «índice de actividad» y «predicción» deben remitir al registro de métricas y a la metodología; no presentar estimaciones como viajes oficiales.
- Fechas de observación: convertirlas en un patrón compartido (chip + `title`/texto accesible) y no en literales dispersos.
- Accesibilidad: revisar contraste, foco, controles táctiles <44 px, tablas semánticas y ARIA; la evaluación de octubre detectó problemas en contraste, cabecera móvil y semántica de tablas, y algunos ya se corrigieron (por ejemplo `role="tab"` con `aria-selected` en cabecera de dashboard), pero no hay una validación global reciente.
- i18n: nuevas superficies deben seguir el patrón de diccionarios y no introducir español fijo en rutas con gemelo inglés; las rutas sin inglés deben mantener `hreflang` coherente.

## 7. Dependencias JavaScript y rendimiento

- **Base**: React 19, TanStack Start/Router, React Query, Zod, Tailwind/Base UI, PostHog (lazy tras consentimiento), Sentry (cliente/servidor + túnel `/api/relay`).
- **Pesos cargados bajo demanda**:
  - `MapEngine`/`EvolutionMap`: `maplibre-gl` (~1,1 MB según informe de portada) + `react-map-gl` + worker (~525 KB) + CSS de MapLibre; se usa en `/`, `/dashboard` y `/estadisticas/evolucion`. En `/` el mapa carga en el primer viewport a 768/1440 y dispara el +79 % de bytes del informe; en 390 queda bajo el fold.
  - `ReportCharts`: `recharts` (+ `d3-*`, ~120 KB gz) diferido en `/informes/$month`; se precarga en cliente al evaluar el chunk de la ruta. `recharts` también aparece en tarjetas de dashboard/portada.
  - `html2pdf.js` + `jsPDF`/`html2canvas` solo en el fallback cliente de exportación de informe (`ReportExportBar` → `downloadReportPagePdf`).
  - `@resvg/resvg-js` solo en servidor para PNG de OG (con fallback SVG).
  - `playwright` en servidor para PDF renderizado de informes; tiene cola y fallback a PDF de tablas.
- **Riesgos a vigilar en el rediseño**: no añadir mapas/gráficos pesados a páginas estáticas; no romper `lazy`/`Suspense`; mantener la hidratación y evitar `ssr: 'data-only'` fuera del dashboard/comparador/explorar salvo necesidad; cuidar CLS en portada (ya corregido en el ajuste de `HomeLiveSection`), y no hacer que el mapa de portada compita con el hero en tablet.
- **Dependencias externas**: teselas OpenStreetMap por defecto (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`, según `src/lib/map-style.ts`); Nominatim para planificador; Auth0 para login; PostHog/Sentry; Buffer/social fuera de rutas públicas. La evaluación de octubre señaló el riesgo de política de uso de teselas OSM y la falta de tema oscuro real; comprobar si el estilo configurado en producción lo cambia.

## 8. Pruebas: qué hay y qué falta

### Existentes (inventario)

- 387 archivos bajo `tests/`; Vitest para lógica, server functions, SEO, i18n, estados, API y componentes; Playwright con 9 specs E2E:
  - `tests/e2e/smoke.spec.ts` (portada, estado, estaciones, ficha 101, informes).
  - `tests/e2e/public-navigation.spec.ts` (hub de búsqueda, comparador, redirecciones canónicas, rutas principales, BiciRadar independiente).
  - `tests/e2e/dashboard-navigation-and-filters.spec.ts`.
  - `tests/e2e/growth-destinations.spec.ts`.
  - `tests/e2e/growth-events.spec.ts`.
  - `tests/e2e/growth-insights.spec.ts`.
  - `tests/e2e/growth-privacy-analytics.spec.ts`.
  - `tests/e2e/growth-privacy-vitals.spec.ts`.
  - `tests/e2e/i18n-english-surfaces.spec.ts`.
- Pruebas relevantes de contrato: `routes-registry.test.ts`, `catchall-redirects.test.ts`, `proxy-api-methods.test.ts`, `seo-page-contract.test.ts`, `sitemap-contract.test.ts`, `robots-txt.test.ts`, `llms-routes.test.ts`, `feed-route.test.ts`, `growth-route-integration-contract.test.ts`, `growth-route-privacy.test.ts`, `growth-embed-*`, `growth-og-*`, pruebas `api/*`, `i18n-*`, `district-*`, `informes-*`, `home-*`, `analytics-*`, `jobs/*`.
- Documentación previa de validación (`docs/product/datosbizi-observatorio-validacion.md`) reporta smoke HTTP contra producción y suite Vitest verde, pero también que Playwright contra producción falló por `SIGTRAP` del Chromium disponible en ese entorno; no debe asumirse que la validación de navegador esté repetida tras el rediseño de portada.

### Huecos y obsolescencia comprobada

1. **`tests/e2e/smoke.spec.ts` desactualizado**: espera `heading level 1 /Entiende cómo está Bizi Zaragoza/`, pero `src/app/index.tsx` usa `home.intro.title` = «Zaragoza en bicicleta.» (el antiguo `home.hero.title` queda como fallback). El test de humo fallará o requerirá actualización en la próxima ejecución con navegador.
2. **Documentación de producto desactualizada** en la descripción de portada/«Bizi Zaragoza ahora mismo», «Resumen operativo» y navegación: contrastar con el código actual antes de usarla como especificación visual.
3. **Cobertura E2E desigual**: los specs de crecimiento cubren destinos/eventos/descubrimientos y privacidad; no hay E2E dedicado para `/estadisticas` (hub), `/estadisticas/barrios`, `/estadisticas/horarios`, `/estadisticas/viajes`, `/estadisticas/redistribucion`, `/estadisticas/evolucion`, `/developers`, `/mcp`, `/wrapped`, `/planificar`, `/prensa`, legales, informes mensuales con exportación o embeds.
4. **No hay E2E de redirecciones reales con proxy/CDN**: existen unit tests de `proxy.ts` y loaders, pero `docs/i18n/english-version.md` reconoce que el 308 real a través de `ops/start-server.mjs`/CDN no está verificado.
5. **No hay pruebas de gating de API contra el texto de `/developers`**: falta test que pruebe que las rutas anunciadas como «elevated public» exigen credenciales, y que `/api/predictions` aparece en OpenAPI/Developers si es pública.
6. **No hay pruebas de estado vacío/error de navegador en todas las rutas ni de PDF fallback/embeds en iframe**; sí hay muchas pruebas unitarias de datos y de componentes.
7. **No hay prueba de identidad de producción/configuración**: con el entorno actual se sirve `BiciDashboard`; conviene un test de configuración/CI que falle si la instancia Zaragoza no declara `BRAND_NAME=DatosBizi` o si aparecen literales `BiciDashboard` en superficies visibles.

## 9. Prioridades para el rediseño de interiores

### P0 — verdad de producto y contratos

1. Resolver la identidad de instancia (`DatosBizi` vs `BiciDashboard`), defaults, fallbacks, `/mcp`, manifest/OG/OpenAPI y entorno de producción; no renombrar BiciRadar ni claves internas sin migración.
2. Eliminar fechas/cifras fijas de `/estadisticas`, FAQ y cualquier copy de red; unificar formato y origen de fechas de observación.
3. Alinear política SEO de `/dashboard` (sitemap vs `seo-policy` vs `head`) y revisar `robots` de subrutas.
4. Corregir la deriva `/developers` ↔ API (gating de CSV, OpenAPI incompleto, `/api/predictions`, documentación de auth/móvil) sin cambiar contratos de respuesta.
5. Actualizar `tests/e2e/smoke.spec.ts` y la documentación de línea base para que la rediseño no se valide contra textos muertos.

### P1 — fichas y superficies de contenido

6. Directorio y ficha pública de estación: jerarquía, histórico visual, estados vacío/parcial, relación con ficha operativa.
7. Barrios y destinos: comparativas equivalentes, localización, acciones llegar/salir, fechas/cobertura.
8. Descubrimientos y acontecimientos: diversidad, cronología, fuentes, eventos futuros/pendientes, estado degradado.
9. Informes y prensa: mes cerrado/provisional, anclas, exportaciones y fallback PDF.

### P2/P3 — herramientas y secundarias

10. Comparador, horarios, evolución, mapa, planificador y redistribución: preservar filtros en URL, estados de carga, privacidad y teclado; comprobar mapa/comparador antes de tocar.
11. API, metodología, contenido secundario, legales y errores: definiciones enlazables, ejemplos actualizados, navegación, `noindex` legales y copy legal revisado.
12. Cerrar con validación transversal: lint, tipos/build, unitarias, E2E en navegador real, i18n, claro/oscuro, 390/768/1440/1920, teclado, contraste, canonical/JSON-LD, rendimiento y estados de error. No publicar sin comprobar que las URLs públicas y `/api/*` no cambian de contrato.

## 10. Restricciones y notas de método

- No se ha modificado código ni se han creado commits; solo se han creado `docs/redesign/routes.md` y `docs/redesign/current-state.md`.
- No se ejecutó la suite completa de pruebas ni Playwright en esta fase; la evidencia de producción es de comprobaciones HTTP de lectura realizadas el 2026-12-31 y puede variar con el despliegue. Las conclusiones sobre estados de código se basan en la revisión estática de los archivos citados.
- Las referencias a auditorías anteriores (`docs/evaluacion-datosbizi-2026-10-18.md`, `docs/growth/*`) se usan como contexto; cuando un hallazgo antiguo no se ha podido confirmar en el código actual se ha marcado como antecedente o no se ha incluido como «comprobado». En particular, varios arreglos de ARIA, carga de ventana y 404 de estación ya están implementados y no deben presentarse como fallos vigentes.
