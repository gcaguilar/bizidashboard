# Auditoría de crecimiento — DatosBizi / BiziDashboard

Fecha: 2026-12-30
Ámbito: repositorio `bizidashboard` en `main` (commit `3c9a09ad`) con cambios locales de entorno sin confirmar.
Método: lectura de código, rutas, registro SEO, pruebas y ejecución local de `bun run lint` (verde, 1 aviso preexistente) y `bun run test` (240 archivos, 1480 pruebas correctas, 1 archivo omitido).

## 1. Resumen ejecutivo

El proyecto está bastante más maduro que el punto de partida que asumía el encargo original:

- La identidad ya está parametrizada (`BRAND_NAME`, `SYSTEM_NAME`, `CITY_NAME`) y el observatorio ya tiene portada, briefing de red, estados de datos, comparador, informes mensuales con PDF/CSV/JSON, fichas de estación y barrio, SEO técnico (sitemap, robots, canonical, hreflang, JSON-LD, noindex condicional), buscador global y analítica PostHog con consentimiento.
- El trabajo de las fases 0–7 del programa de observatorio ya está integrado en `main` (commits `84c35ff7`, `cd5659a3`, `3c9a09ad`). Las ramas `phase0-*` a `phase7-*` son históricas y no deben tratarse como trabajo pendiente.
- Existen piezas reutilizables muy relevantes para el plan de crecimiento: `Analytics` con catálogo de 45 eventos, `service-calendar`, `press` y `zaragozaArchive` con eventos verificados, `temporal-comparison` con comparación de periodos parciales, caché Redis + Postgres, jobs con `defineCronJob`, generador OG en SVG/PNG y `ShareButton`.

Las carencias principales para el plan de crecimiento son:

1. **No existe motor de descubrimientos** (`/descubre`); sí hay diagnósticos y conclusiones dentro de dashboard/informes, pero no hallazgos automáticos con URL permanente.
2. **No existen páginas de destinos** (`/destinos`). Hay planificador y detalle de estación, pero no landings por destino con estaciones cercanas y horarios.
3. **No hay sección pública de acontecimientos** (`/eventos`). El calendario y archivo de prensa ya se usan dentro de los informes mensuales, pero no tienen entidad pública navegable ni análisis por evento.
4. **Las fichas de barrio son básicas** y el comparador es `noindex` sin URL permanente por comparativa de barrios.
5. **No existen widgets insertables** (`/embed`) ni imágenes OG dinámicas para barrios, informes, descubrimientos o eventos.
6. El buscador global no conoce destinos, eventos ni descubrimientos, y no resuelve calles/alias de destino.
7. La terminología y las métricas están repartidas entre varios módulos; falta un registro central de definiciones y estados de cobertura homogéneos (`insuficiente`, `provisional`, etc.).

## 2. Auditoría funcional

### 2.1 Rutas públicas

| URL | Funcionalidad | Público | Fuente | Descubrimiento | Indexación | Problemas | Mejoras |
|---|---|---|---|---|---|---|---|
| `/` | Portada observatorio: estado actual, briefing, búsqueda, estaciones destacadas, FAQ | Todos | Rollups, `NetworkBriefing`, `StationStatus` | Principal | Indexable, prioridad 1 | Sin hallazgo automático destacado; sin accesos a destinos/eventos/descubrimientos | Añadir «¿Sabías que…?», destinos y eventos; mantener búsqueda y estado inmediato |
| `/dashboard` y `/dashboard/views/:mode` | Resumen operativo, análisis, datos y flujo de red | Ciudadanía, técnicos, prensa | Agregados, `MobilityBriefingCache` | Cabecera y portada | `noindex` en vistas internas; ruta raíz indexable | Lenguaje aún técnico en algunas vistas; estados de filtros/periodo poco explicados | Reutilizar glosario y métricas centrales |
| `/dashboard/alertas` | Alertas activas e histórico, exportación CSV | Operadores, prensa | `StationAlert`, historial | Enlaces dashboard/explorar | `noindex, nofollow` | Requiere login para CSV; no hay página pública resumen | Enlazar desde fichas de barrio/estación |
| `/dashboard/estaciones`, `/dashboard/estaciones/:id` | Directorio y detalle operativo de estación | Operadores | Estaciones + estado | Menú/explorar | `noindex` | No enlaza destinos/descubrimientos | Enlazar a ficha pública, barrio y destinos cercanos |
| `/dashboard/flujo`, `/dashboard/conclusiones`, `/dashboard/redistribucion`, `/dashboard/ayuda`, `/dashboard/status` | Flujo por barrios, conclusiones, redistribución, ayuda y estado | Técnicos, prensa, administración | Agregados y alertas | Explorar | `noindex` | Algunos enlaces duplicados con la navegación pública | Consolidar accesos y enlazar con nuevas secciones |
| `/estadisticas` | Hub de estadísticas | Público general, prensa | Varias fuentes | Pie/buscador | Indexable | Poco enlazado desde cabecera | Enlazar desde portada y bloques temáticos |
| `/estadisticas/estaciones` y `/estadisticas/estaciones/:stationId` | Listado y ficha pública de estación | Usuarios, turistas, prensa | `getStationSeoRows`, rankings, estado | Sitemap, buscador, footer | Indexable (fichas con datos) | Ficha sin histórico visual rico; sin destinos cercanos | Enriquecer con histórico, barrio, destinos y descubrimientos |
| `/estaciones/:stationId` | Alias histórico de ficha de estación | SEO histórico | Redirección/aliases | Enlaces antiguos | Redirección | — | Mantener |
| `/estadisticas/barrios` y `/estadisticas/barrios/:districtSlug` | Listado y ficha pública de barrio | Ciudadanía, asociaciones vecinales, quien busca dónde vivir | `getDistrictSeoRows` | Sitemap, buscador | Indexable | Ficha básica: no responde a «¿es fácil coger/devolver?», «¿en qué horarios?», «¿ha mejorado?»; no hay comparativa permanente | Añadir indicadores normalizados, evolución, hora punta, comparación con mediana y enlace a comparativa |
| `/barrios/:districtSlug` | Antigua ruta de barrio | SEO histórico | — | Enlaces antiguos | Redirección/alias | — | Mantener alias |
| `/comparar` | Comparador de estaciones, barrios, meses y horarios | Público general, prensa | `comparison-hub` | Cabecera/footer | `noindex, follow` | Sin URL permanente por comparativa de barrios; muchos estados vacíos | Añadir rutas `/comparar/barrios/:a/:b` indexables solo con datos suficientes |
| `/informes` e `/informes/:month` | Archivo mensual e informe detallado con PDF/CSV/JSON | Prensa, investigadores, administración | `MonthlyReportSnapshot`, epígrafes y PDF | Cabecera, portada, buscador | Indexable (36 meses) | Contexto de eventos ya integrado pero sin enlace a ficha de evento; sin enlace a descubrimientos | Enlazar eventos del mes y hallazgos; añadir gráfico de evolución mensual si falta |
| `/estado` | Estado del pipeline y salud de datos | Técnicos, desarrolladores | `services/shared-data` | Footer, portada | Indexable | Lenguaje técnico | Mantener separado de equilibrio de red; enlazar metodología |
| `/metodologia` | Metodología y definiciones | Prensa, investigadores | Documentación | Footer | Indexable | Definiciones repartidas con `MetricEvidence` y `product-copy` | Centralizar registro de métricas y enlazarlo |
| `/developers`, `/mcp` | API, documentación, claves y conector MCP | Desarrolladores | OpenAPI, cuentas | Footer, buscador | Indexable (`mcp` según flag) | — | Mantener contrato `/api/*`; divulgar datasets |
| `/biciradar` | Landing de la app complementaria BiciRadar | Usuarios finales | Contenido estático/config | Cabecera | Indexable segun flag | — | Mantener como handoff discreto |
| `/planificar` | Planificador de trayecto con estaciones | Usuarios, turistas | Estaciones, geocoding, modelo de viaje | Menú «Más» | Indexable | Instrumentación analítica pendiente | Reutilizar lógica para destinos; medir uso |
| `/wrapped` | Resumen narrativo anual | Público general, redes | `DailyStationStat`, etc. | Sitemap/footer según flag | Indexable según flag | — | Mantener |
| `/prensa` | Sala de prensa y datos para medios | Prensa | `press.ts`, archivo Zaragoza | Footer | Indexable | Poco enlazada desde informes | Enlazar desde informes/eventos |
| `/explorar` | Hub de herramientas y resultados de búsqueda global | Todos | `global-search`, `fetchStations`, rankings | HeaderSearch, portada | `noindex, follow` | No busca destinos, eventos ni descubrimientos; sin calles/alias | Ampliar grupos y tolerancia a tildes/abreviaturas |
| Landings SEO (`/cuantas-estaciones-tiene`, `/donde-hay-bici`, `/como-funciona`, `/que-app-usar-bici-publica`, slugs `*-zaragoza`) | Contenido de captación long-tail | Ciudadanía, turistas, nuevos usuarios | Generadores SEO | Sitemap, búsqueda | Indexable según datos | Descubrimiento limitado (solo footer/buscador); algunas antiguas redirigen | Enlazar desde portada y bloques temáticos |
| `/about`, `/contacto`, `/preguntas-frecuentes`, `/privacidad`, `/aviso-legal` | Información institucional | Todos | Estático | Footer | Mixta (`privacidad` y aviso legal `noindex`) | — | Mantener |
| `/estadisticas/horarios`, `/viajes`, `/redistribucion`, `/evolucion`, `/mapa` | Landings temáticas con herramienta | Público general | Agregados | Footer/buscador | Indexable si hay datos | «Viajes» puede confundirse con viajes oficiales | Revisar copy hacia «actividad estimada» |
| `/robots.txt`, `/sitemap.xml`, `/feed.xml`, `/llms.txt`, `/llms-full.txt`, `/manifest.json` | Recursos técnicos SEO/agentes | Buscadores, asistentes | Registro de rutas | Automático | — | Sitemap incluye rutas nuevas solo si se registran | Registrar destinos, eventos y descubrimientos con criterios de calidad |
| `/api/*` (públicos) y `/api/openapi.json`, `/api/docs` | API de lectura, exportaciones, predicciones, mobility, reports, geo, auth | Desarrolladores, app móvil | Agregados | `/developers` | `Disallow /api` | Reglas de claves y límites ya documentadas | No cambiar contratos; documentar nuevos datasets si aplica |

### 2.2 Clasificación funcional

- **Existentes y correctamente expuestas:** portada, briefing de red, fichas de estación, informes mensuales, estado, metodología, API/OpenAPI, comparador, archivo de prensa, BiciRadar, planificador, búsqueda global, analítica con consentimiento.
- **Existentes pero difíciles de descubrir:** landings SEO (solo footer/buscador), contexto de eventos dentro de informes, archivo de prensa, hub `/estadisticas`, `wrapped`, comparador de barrios, ayuda del dashboard.
- **Existentes pero incompletas:** ficha de barrio (sin indicadores de disponibilidad por franja, evolución ni comparativa compartible), buscador (sin destinos/eventos/descubrimientos), estados de cobertura (faltan `insuficiente` y `provisional` con umbrales explícitos), definiciones de métricas (dispersas), informe mensual (eventos sin enlace a ficha), OG dinámico (solo estación y red).
- **Inexistentes:** motor de descubrimientos `/descubre`, páginas de destinos `/destinos`, páginas de acontecimientos `/eventos`, widgets `/embed`, OG dinámico de barrio/informe/descubrimiento/evento, analítica específica de estas superficies.
- **Duplicadas:** no hay funcionalidades duplicadas de producto; sí enlaces repetidos entre dashboard/portada/footer y páginas SEO solapadas que conviene conectar mejor en lugar de crear nuevas.

## 3. Auditoría técnica

- **Framework:** TanStack Start + TanStack Router + React 19 + Vite 8; rutas por archivos en `src/app`; server functions en `src/server-functions`; Prisma 7 sobre PostgreSQL con esquema por ciudad; Redis para caché y rate limiting.
- **Datos:** `Station`, `StationStatus`, `HourlyStationStat`, `DailyStationStat`, `DailySystemStat`, `StationRanking`, `StationPattern`, `StationHeatmapCell`, `StationAlert`, `StationCriticalEpisode`, `MonthlyReportSnapshot`, `MonthlyReportPdf`, `MobilityBriefingCache`, `CollectionRun`, etc. Rollups existentes permiten evitar escanear `StationStatus` en peticiones normales.
- **Jobs:** `defineCronJob` + `acquireJobLock` + Sentry cron monitors en `src/jobs/*`; `standalone.ts` registra recogida, agregación, sellado de informes y precalentamiento de redistribución. Hay patrón claro para añadir un job de descubrimientos.
- **Caché:** Redis con degradación a sin caché; sellado sin expiración para meses cerrados y snapshot Postgres L2 en `MonthlyReportSnapshot`; `rebalancing-prewarm`; patrón reutilizable para hallazgos.
- **Informes:** `monthly-report.ts` + fuentes con degradación por fuente; exportación CSV/JSON/PDF; últimos commits incorporan archivo de prensa y contexto de eventos.
- **Traducciones:** sistema propio en `src/lib/i18n` con diccionarios `es`/`en` y reescritura de rutas; muchas páginas nuevas deberán ser localizables o al menos declarar `inLanguage` correctamente. El contenido no traducido debe mantener `hreflang` coherente.
- **Analítica:** PostHog EU opcional, consentimiento explícito, catálogo central de 45 eventos y saneado final. Cualquier evento nuevo debe añadirse al catálogo y a la documentación.
- **Componentes reutilizables:** `PageShell`, `SiteBreadcrumbs`, `PublicPageViewTracker`, `TrackedLink`, `ShareButton`, `PublicSearchForm`, `buildSeoHead`, `structured-data`, `seo-head`, `format`, `ActivityIndexHint`, `MetricEvidence`.
- **SEO:** sitemap dinámico con meses, barrios y estaciones filtradas por indexabilidad; `robots.txt`; canonical; hreflang; JSON-LD (WebPage, FAQPage, BreadcrumbList, ItemList, Article, Organization…); redirecciones 308; `noindex` condicional. Falta registrar las nuevas rutas y decidir indexabilidad por calidad/cobertura.
- **Pruebas:** Vitest (240 archivos / 1480 pruebas) y Playwright (3 specs). Convención clara de tests puros + inyección de fuentes; hay tests de contrato SEO, sitemap, rutas, analítica, formatos y páginas.
- **Rendimiento:** objetivos ya cubiertos con lazy map, caché HTTP y rollups; nuevas consultas históricas deben leer agregados, cachear en Redis y nunca escanear `StationStatus` por visita.
- **Coste de consultas históricas:** los informes mensuales sellados ya están en Postgres/Redis; para descubrimientos y eventos reutilizar `MonthlyReportSnapshot`, `DailySystemStat`, `HourlyStationStat`, `StationCriticalEpisode` y `StationRanking` antes que crudo.

## 4. Auditoría SEO

| Aspecto | Estado | Observación / acción |
|---|---|---|
| Sitemap | Bien | Dinámico, filtra features y páginas vacías; hay que añadir nuevas secciones con criterios de calidad |
| Robots.txt | Bien | Allow general, Disallow `/api/`, Content-Signal y sitemap; revisar si `/embed` debe permitirse o no indexar |
| Canonical | Bien | Presente en páginas principales; verificar nuevas rutas y parámetros |
| Metadatos | Bien | Títulos/descripciones únicos en fichas; nuevas páginas deben usar `buildSeoHead` |
| Open Graph | Parcial | Imagen por defecto o dinámica solo en estación/red; ampliar a barrio/informe/descubrimiento/evento |
| Datos estructurados | Bien | WebPage, FAQ, Breadcrumb, ItemList, Article; añadir `Place` en destinos y `Event` en eventos, `Dataset` donde aplique |
| Enlazado interno | Mejorable | Landings SEO poco enlazadas; estaciones no enlazan destinos/descubrimientos; informes no enlazan eventos |
| Páginas huérfanas | Riesgo bajo | Algunas landings solo en footer; enlazar desde portada y fichas |
| Contenido duplicado | Bajo | Redirecciones y alias bien resueltos; evitar combinaciones masivas de filtros indexables |
| Indexación de filtros | Correcta | `/comparar` y `/explorar` son `noindex`; nuevas comparativas deben indexarse solo si tienen datos suficientes |
| Contenido sin JS | Correcto en carga | SSR/data-only en páginas públicas; comprobar nuevas landings |
| Core Web Vitals | Bueno | LCP ~0,5 s medido previamente; no cargar mapas/gráficos pesados en nuevas páginas sin lazy |
| Idiomas | Bien | hreflang y reescritura; nuevas páginas deben integrarse o declarar idioma |
| Páginas con contenido insuficiente | Controlado | `noindex` condicional en fichas; aplicar mismo criterio a descubrimientos, destinos y eventos |

## 5. Auditoría de calidad estadística

| Observación original | ¿Sigue vigente? | Evidencia y valoración |
|---|---|---|
| Estaciones totales vs asignadas a barrios | Parcialmente | `buildStationDistrictMap` solo asigna estaciones dentro de polígonos; puede haber estaciones sin barrio (fuera de límites o sin GeoJSON). No es un error si se muestra «sin barrio asignado», pero hoy no se explica |
| Porcentajes de variación mensual incoherentes | Corregido en gran parte | `temporal-comparison.ts` normaliza periodos parciales y `report-balance.ts` redacta el balance; conviene mantener tests y revisar que otras métricas no mezclen bases |
| Escalas distintas del índice de actividad diario/mensual | Vigente como riesgo de copy | `activityIndexUnits` documenta unidades y `ActivityIndexHint`/`MetricEvidence` existen, pero el registro central de métricas no está unificado |
| Datos incompletos interpretados como descenso | Parcialmente corregido | La comparación parcial ya se bloquea/normaliza; faltan estados explícitos `insuficiente`/`provisional` y umbrales configurables en todos los consumidores |
| Días sin muestras representados como cero | Mitigado | `filteredMonthRows` excluye `sampleCount <= 0` en comparación mensual; revisar dashboards y futuros cálculos de descubrimientos/eventos |
| Festivos autonómicos y locales sin identificar | Parcialmente | Hay `SERVICE_CALENDAR_JSON` y `zaragozaArchive`, pero el calendario por defecto solo incluye festivos nacionales fijos; el calendario 2026/2027 por evento público no existe |
| Confusión ocupación/disponibilidad/actividad/demanda | Mitigada pero dispersa | `product-copy.ts`, `MetricEvidence`, `ActivityIndexHint` y diccionario i18n; falta fuente única de definiciones y revisión de textos residuales |
| Marca DatosBizi vs BiziDashboard | Resuelto y configurable | `BRAND_NAME`, `SYSTEM_NAME`, `CITY_NAME`; cero usos hardcodeados de «DatosBizi» en `src`; el despliegue de Zaragoza debe configurar `BRAND_NAME=DatosBizi` en entorno |

## 6. Oportunidades priorizadas

1. **Motor de descubrimientos determinista** con hallazgos verificables, relevancia, cobertura y URLs permanentes (`/descubre`), reutilizando agregados existentes y caché.
2. **Calendario público de acontecimientos** (`/eventos`) a partir de `service-calendar`, `press` y `zaragozaArchive`, con análisis comparativo prudente y sin causalidad.
3. **Páginas de destinos** (`/destinos`) con cinco pilotos, estaciones cercanas, disponibilidad y horarios, enlazadas desde buscador y estaciones.
4. **Fichas de barrio y comparativas compartibles** con indicadores de disponibilidad/fiabilidad y URL permanente.
5. **SEO y descubrimiento**: registro de rutas, sitemap, JSON-LD, metadatos, enlaces internos y buscador ampliado.
6. **Distribución**: completo de compartir, OG dinámico, widgets `/embed`.
7. **Analítica y medición**: eventos y dashboards para nuevas superficies y medición de crecimiento con línea base.

## 7. Decisiones y restricciones para esta iteración

- No se modifica el sistema de recogida GBFS ni los contratos `/api/*`.
- No se renombran ni eliminan URLs públicas existentes.
- No se añaden servicios de pago ni dependencias nuevas.
- Para evitar migraciones en esta fase, los descubrimientos y análisis se calculan de forma determinista desde agregados existentes, se cachean en Redis y pueden regenerarse; si más adelante se necesita histórico editorial se valorará una tabla aditiva.
- Las nuevas páginas se integran con el sistema i18n, SEO, analítica y estilos existentes.
- Los cambios locales de entorno sin confirmar no se pisan.

## 8. Propuesta de implementación

Ver `docs/growth/PLAN.md` y el seguimiento en `docs/growth/ROADMAP.md`. Orden de esta entrega:

1. Destinos (5 pilotos) + páginas y tests.
2. Motor de descubrimientos + páginas y job de precalentamiento.
3. Calendario de acontecimientos + páginas y análisis.
4. Integración transversal: rutas, sitemap, buscador, portada, analítica, documentación.
5. Validación: lint, tipos (build), tests y revisión responsive/accesibilidad básica.
