# Entrega 6 · Fase 13.3 · Redistribución pública

Fecha: 2026-12-31. Alcance: página pública `/estadisticas/redistribucion`, sus componentes exclusivos, una prueba propia y esta documentación. Sin commits, sin build global y sin tocar `/dashboard/redistribucion` ni componentes del dashboard.

## Auditoría inicial

La ruta ya era una landing SEO cacheada que llamaba a `fetchSeoLandingData('redistribucion')`, pero:

- repetía a mano cabecera, migas y tarjetas en vez de usar `InteriorHeader`/`RelatedContent`;
- mostraba tres cifras agregadas y seis grupos A-F sin explicar con claridad qué es el equilibrio de red, qué diferencia una falta recurrente de una acumulación, qué ventana se estaba usando ni qué no pueden decir los datos;
- no distinguía visualmente los estados parciales/sin datos del resto del contenido y podía dejar métricas ausentes como texto suelto;
- no tenía copy inglés en el componente ni enlazaba de forma explícita y contextual al diagnóstico operativo avanzado más allá del CTA;
- dependía de textos heredados del constructor SEO compartido, sin documentar la limitación del fallback cuando no hay resumen histórico.

La fuente de datos barata se mantiene intacta: `getRebalancingAvailabilitySummary(15)` lee solo `HourlyStationStat` y devuelve estaciones, porcentaje medio de tiempo sin bicis y porcentaje medio sin huecos. No se llama al informe completo, a `StationStatus` ni a `/api/rebalancing-report`.

## Implementación

Archivos exclusivos añadidos/modificados:

- `src/app/estadisticas/redistribucion.tsx`: conserva ruta, loader, `Cache-Control`, `head` condicional (`noindex, follow` si no hay indexabilidad), `errorComponent`, tracker y JSON-LD (`BreadcrumbList` + `CollectionPage`). Usa migas de `createRootBreadcrumbs` + `navBreadcrumb('stats')` y delega el contenido en el componente exclusivo.
- `src/app/estadisticas/redistribucion/_components/redistribution-copy.ts`: copy propio es/en, vínculos relacionados y formateo de fecha localizado. No se modificó el registro global de mensajes.
- `src/app/estadisticas/redistribucion/_components/RedistributionPage.tsx`: cabecera con `InteriorHeader`, chips de periodo/observación, CTA primario al diagnóstico operativo avanzado, aviso de estado con `DataStateNotice`, métricas, guía y `RelatedContent`.
- `src/app/estadisticas/redistribucion/_components/RedistributionMetrics.tsx`: las tres cifras con etiquetas y detalles que explican la métrica; una ausencia se muestra como «Sin datos»/«No data», nunca como cero.
- `src/app/estadisticas/redistribucion/_components/RedistributionGuide.tsx`: bloques de equilibrio/faltas/acumulaciones recurrentes, periodo y limitaciones, enlace al diagnóstico avanzado, aviso de recomendaciones como estimaciones, clasificación A-F y enlaces a metodología/estado.

### Contenido explicado

La página explica ahora:

- **Equilibrio de red**: bicis para salir y huecos para volver; no es una foto puntual ni el mismo número de bicis en todas las estaciones.
- **Faltas y acumulaciones recurrentes**: diferencia entre quedarse sin bicis o sin huecos, entre un síntoma puntual y uno recurrente, y por qué el agregado no identifica una causa ni una estación concreta.
- **Periodo y datos**: ventana móvil de 15 días sobre el rollup horario; media por estación sin ponderar por tamaño; no es mes natural, no es tiempo real y no mide duraciones continuas al segundo.
- **Limitaciones reales**: sin viajes individuales, sin ID de bicis, sin movimientos de operarios ni GPS de vehículos; clima, eventos, obras e incidencias no se modelan explícitamente; sensores posiblemente anómalos; si falta el histórico se puede degradar a la última foto de estaciones y debe leerse como aproximación.
- **Diagnóstico operativo avanzado**: enlace claro y reiterado a `/dashboard/redistribucion` (`ctaId: view_full_analysis` en cabecera, enlace de sección y `RelatedContent`), indicando que incluye detalle por estación, clasificación A-F, urgencia, transferencias sugeridas y ventanas de 7/15/30/60 días.
- **Recomendaciones como estimaciones**: las transferencias, urgencias, confianza, riesgo a 1/3 h e impacto esperado son proxies y propuestas para priorizar revisión humana; no son órdenes de servicio ni recuentos oficiales de viajes o ingresos.
- **Clasificación A-F**: se explica como parte del diagnóstico avanzado, aclarando que la landing no calcula ni muestra el grupo de cada estación.

## SEO, URL, caché, i18n y multiciudad

- **URL**: se conserva `/estadisticas/redistribucion`; no se añade versión `/en` porque la ruta no está en `TRANSLATED_ROUTE_PATTERNS`. El copy del componente sí está preparado en es/en para un cambio de locale futuro.
- **SEO**: se mantiene `buildSeoHead` con título/descripción generados con `getSystemName()`, `getCityName()` y `getBrandName()`, `path: appRoutes.statsRedistribucion()` y `robots` condicionado a `loaderData?.indexability.indexable`. El JSON-LD conserva migas y `CollectionPage` con URL absoluta y `dateModified`.
- **Caché**: no se modifica `REDISTRIBUCION_CACHE_CONTROL` (`public, max-age=300, s-maxage=1800, stale-while-revalidate=3600`) ni la soft/hard TTL del server function (`300` s / `6` h). La landing sigue usando solo el resumen barato.
- **Multiciudad**: no hay «Zaragoza», «Bizi» ni marca fija en el copy nuevo. Ciudad, sistema y marca salen de la configuración; la prueba propia cubre un entorno Valencia/Valenbisi.
- **Tema y teclado**: todos los estilos usan tokens semánticos (`var(--foreground)`, `var(--muted)`, `var(--border)`, `var(--primary)`, `var(--warning)`, etc.), sin hex nuevos. No hay controles nuevos ni JS cliente; enlaces con `TrackedLink`, foco visible heredado, secciones con `aria-labelledby`, listas semánticas, un único H1 mediante `InteriorHeader` y estados anunciados con `role="status"` de `DataStateNotice`.

## Pruebas propias

Archivo: `tests/redistribucion-page.test.tsx`.

Cubre:

- copy explicativo de equilibrio, faltas/acumulaciones recurrentes, periodo, limitaciones, estimaciones y clasificación;
- enlace primario al diagnóstico avanzado y evento `ctaEvent` esperado, además de `RelatedContent`;
- estados `partial` y `empty` con valores ausentes sin convertirlos en cero;
- copy inglés y paridad básica de estructuras;
- multiciudad con configuración Valencia/Valenbisi y ausencia de ciudad fija en el copy;
- contrato de fuente barata/caché/SEO y reutilización de `InteriorHeader`/`RelatedContent`, sin importar componentes ni consultas del dashboard ni usar colores hex.

Comandos ejecutados:

```bash
bunx vitest run tests/redistribucion-page.test.tsx tests/redistribucion-seo-cache.test.ts tests/seo-landing-assembly.test.ts tests/seo-page-contract.test.ts tests/public-ux-regressions.test.ts tests/interior-layout.test.tsx
# 6 archivos, 98 pruebas superadas

bunx oxlint src/app/estadisticas/redistribucion.tsx src/app/estadisticas/redistribucion/_components tests/redistribucion-page.test.tsx
# sin errores
```

No se ejecutó build global ni la suite completa. No se modificó el dashboard ni se hicieron commits.
