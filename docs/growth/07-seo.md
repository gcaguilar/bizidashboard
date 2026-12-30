# SEO técnico y enlazado interno

## 1. Situación inicial

El SEO técnico ya estaba maduro: sitemap dinámico con meses, barrios y estaciones
filtradas por indexabilidad; `robots.txt` con `Content-Signal` y sitemap; canonical y
`hreflang` en páginas principales; JSON-LD (`WebPage`, `FAQPage`, `BreadcrumbList`,
`ItemList`, `Article`); redirecciones 308; `noindex` condicional en fichas sin datos;
páginas SEO de captación existentes.

Problemas detectados: landings SEO poco enlazadas, estaciones sin enlaces a destinos o
descubrimientos, informes sin enlace a ficha de evento, y ninguna sección de destinos,
descubrimientos o acontecimientos.

## 2. Cambios realizados

### Registro y sitemap

- `src/lib/routes.ts`: helpers `destinations`, `destination`, `insights`, `insight`,
  `events`, `eventYear`, `event` y registro de `/destinos`, `/descubre`, `/eventos` en
  `getIndexablePublicRouteRegistry`.
- `src/app/sitemap[.]xml.ts`: entradas de destinos publicados; descubrimientos y eventos
  solo cuando tienen cobertura/verificación suficiente (evitando páginas vacías).

### Enlazado interno

- Portada → Destinos, Acontecimientos, Descubrimientos.
- Ficha de estación → destinos cercanos (distancia aproximada) y barrio.
- Ficha de barrio → destinos del barrio.
- Detalle de destino → estaciones cercanas, ficha de estación, BiciRadar, mapa.
- Detalle de descubrimiento → entidad relacionada (estación/barrio/red), informe del mes.
- Detalle de evento → informe mensual del mes, eventos relacionados, fuentes.
- Navegación de pie/buscador → nuevas secciones.

### Metadatos y datos estructurados

- Todas las páginas nuevas usan `buildSeoHead` (title/description únicos, canonical, OG,
  Twitter) y `SiteBreadcrumbs` + `BreadcrumbList`.
- Destinos: `CollectionPage`/`ItemList` en índice y `Place` + `FAQPage` en detalle.
- Descubrimientos: `Article`/`WebPage` + `BreadcrumbList`.
- Acontecimientos: `Event`/`Place` solo cuando los datos son verificados; `noindex` en
  futuros sin análisis o sin verificación.
- `noindex` en fichas sin datos suficientes y en hallazgos triviales o con cobertura
  insuficiente; nunca se crean páginas masivas por combinaciones de filtros.

### Indexación responsable

- No se indexan resultados de búsqueda (`/explorar` sigue `noindex`).
- Los índices de descubrimientos/eventos incluyen solo hallazgos publicables o eventos
  verificados; el detalle devuelve 404 real si el slug no existe.
- `/embed/*` se sirve con `noindex, nofollow` y fuera del sitemap; los orígenes de incrustación son explícitos (ver `14-embed.md`).

## 3. Archivos modificados

- `src/lib/routes.ts`, `src/app/sitemap[.]xml.ts`
- `src/lib/global-search.ts`, `src/lib/public-navigation.ts`
- `src/app/_components/HomeExploreSection.tsx`
- `src/app/estadisticas/estaciones/$stationId.tsx`
- `src/app/estadisticas/barrios/$districtSlug.tsx`
- Páginas nuevas en `src/app/destinos`, `src/app/descubre`, `src/app/eventos`
- `src/lib/analytics/events.ts` (`route_key` de nuevas rutas)

## 4. Pruebas

- Suites de contrato de sitemap, registro de rutas, navegación pública, i18n y
  `no-hardcoded-routes` ejecutadas y en verde.
- Pruebas nuevas de destinos, descubrimientos y acontecimientos (metadatos, estados
  vacíos, indexabilidad en tests unitarios/fixtures).

## 5. Limitaciones y pendiente

- No se han validado en vivo con Search Console (requiere despliegue).
- El buscador de portada sugiere estaciones/barrios y entidades globales; cabecera y `/explorar` comparten los mismos grupos localizados.
- OG dinámico y widgets implementados y conectados; canonical normalizado y alias 308 corregidos.
