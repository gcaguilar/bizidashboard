# Entrega 3 · Barrios: directorio y ficha (fases 5–6)

Referencia auditada: `fc39ac73` (árbol de trabajo de `main`, sin commits).
Alcance: solo `/estadisticas/barrios` y `/estadisticas/barrios/:districtSlug`.
No se modificaron esquema, migraciones, APIs, rutas públicas ni el registro
común de mensajes (`src/lib/i18n/messages/index.ts`). No se ejecutó build
global.

## 1. Auditoría del original `fc39ac73`

### Directorio `/estadisticas/barrios`

- La versión española cargaba `fetchSeoLandingData('barrios-bizi-zaragoza')`
  (`src/lib/seo-landing.server.tsx`): solo pintaba los 8 primeros barrios,
  tres tarjetas agregadas y una lista de enlaces. No existía el directorio
  completo ni tabla.
- La versión inglesa cargaba `getPublicDistrictHubPageData`, con otro
  contenido (`buildDistrictHubLocalizedContent`). El resultado dependía del
  idioma: mismo contrato SEO, pero distinta capacidad funcional.
- No había búsqueda ni orden SSR. `validateSearch` no existía en la ruta.
- El snapshot de barrios (`src/lib/seo-districts.ts`) descartaba el censo de
  estaciones: conservaba solo `topStations` (máximo 6) y no exponía periodo
  del ranking ni cobertura de asignación estación → barrio.
- No había mapa, tabla accesible, comparador por fila ni enlaces
  contextuales con `RelatedContent`. Usaba cabecera y migas propias en lugar
  de `InteriorHeader`.
- Se conservaban canonical, `CollectionPage` JSON-LD, título/descripción
  localizados, `indexability` condicional (`noindex, follow` sin cobertura),
  y tokens estables de analítica (`resolveDistrictHubDestinationToken`, sin
  slugs en destinos).
- El cálculo real existente era: snapshot de estaciones, rankings de
  actividad y disponibilidad, y GeoJSON de distritos (`public/data/distritos-zaragoza.geojson`).
  La asignación excluye estaciones fuera de polígonos (no se convierte en
  error).

### Ficha `/estadisticas/barrios/:districtSlug`

- Ya existían: 404 real para barrio inexistente, error propio separado del
  404, canonical/OG dinámico, JSON-LD, `DataStateNotice` con frescura de
  10 minutos, indicadores normalizados contra mediana de ciudad, evolución
  mensual con fuente/cobertura/estado y fallback documentado, fiabilidad
  experimental, destinos del barrio y comparativas hermanas.
- Faltaban: mapa de estaciones, tabla accesible, censo completo de
  estaciones del barrio, listado de estaciones con dificultades, tabla de
  horarios por franja, selector temporal, botón de compartir y enlaces
  contextuales con `RelatedContent`.
- La ficha repetía el resumen en una tarjeta «Cómo aprovechar esta ficha»
  además del resumen principal. Usaba marcado de cabecera y migas propio.
- `buildDistrictProfile` recibía perfiles horarios agregados pero solo los
  resumía para fiabilidad/indicadores; no exponía las franjas horarias.
- La ruta no tenía `validateSearch` ni estado temporal en URL.
- El enlace al comparador permanente dependía de
  `resolveDistrictComparisonPair` y las URLs `/comparar/barrios/:a/:b` se
  mantenían `noindex` y fuera del sitemap.

### Restricciones y fuentes reales

- Sin PostgreSQL accesible en el entorno; no se inventaron observaciones ni
  se usaron fixtures como datos de producción. Toda cifra mostrada sale de
  los loaders/modelos reales (`fetchStations`, rankings, perfiles horarios,
  demanda diaria/mensual, episodios y GeoJSON).
- Las ventanas existentes se mantienen sin cambios: ranking de 14 días,
  perfiles horarios de 30 días, demanda diaria de 90 días e histórico mensual
  de hasta 12 meses. Las ausencias siguen siendo `null`/«Sin datos», nunca 0.

## 2. Implementación

### Directorio (SSR buscable y ordenable)

- `src/app/estadisticas/barrios/index.tsx` delega en
  `getPublicDistrictHubPageData` para es y en; `validateSearch` acepta
  `q`, `sort` y `dir` validados/recortados por `parseDistrictDirectorySearch`.
  El HTML inicial ya contiene el directorio filtrado y ordenado.
- `src/app/estadisticas/barrios/_components/DistrictDirectory.tsx` es exclusivo
  de barrios: formulario GET accesible (`role="search"`, labels, envío),
  cabeceras ordenables con enlaces (`TrackedLink`) y `aria-sort`, `<caption>`
  de tabla, estado vacío con acción y contador `role="status"`.
- Columnas reales: barrio/clave, estaciones, bicis disponibles, huecos
  libres, problemas (horas sin servicio por estación del ranking), actividad
  por estación, actividad total (`media × estaciones`), actividad por 100
  anclajes, ocupación y acciones (ficha y comparador interactivo con
  `dimension=districts`).
- `src/lib/district-directory.ts` concentra filtro sin acentos, orden
  numérico con nulos al final, enlaces de orden, construcción de estaciones
  reales para el mapa y detección de dificultades.
- Snapshot ampliado en `src/lib/seo-districts.ts`: censo completo
  (`stations`) con coordenadas, flag de disponibilidad de rankings, periodo
  del ranking y cobertura asignada/total. No añade consultas: reutiliza las
  mismas fuentes del snapshot.
- Metadatos visibles: actualización, último dato, periodo del ranking y
  cobertura de estaciones asignadas a barrios. `DataStateNotice` cubre
  estados caducados/parciales.
- `DistrictMapSection` muestra el mapa real (`MapEngine` diferido, escala
  ciudadana) cuando hay coordenadas y siempre ofrece una tabla accesible con
  estación, barrio, bicis, huecos y estado ciudadano; si no hay coordenadas lo
  indica sin inventar puntos.
- `RelatedContent` aporta comparador, directorio de estaciones, mapa
  avanzado y metodología (máximo 4, deduplicado/localizado).

### Ficha de barrio

- `src/app/estadisticas/barrios/$districtSlug.tsx` usa `InteriorHeader` con
  migas, chips de snapshot/generación/eyebrow y acciones de compartir
  (`ShareButton` con URL absoluta localizada), comparador y mapa avanzado.
- Un único bloque de resumen (se retiró la tarjeta duplicada «Cómo aprovechar
  esta ficha») con comparación con la media de la ciudad.
- `DistrictMapSection` muestra estaciones reales del barrio y tabla accesible.
- `DistrictDifficultiesSection` lista estaciones con dificultades usando
  datos reales: riesgo del ranking, pocas bicis o pocos huecos; si no hay
  datos lo explica sin rellenar ceros.
- `DistrictHoursSection` pinta la tabla horaria agregada por franja
  (muestras, vacía, llena, problemas, bicis/huecos y ocupación medias,
  marca de hora punta) con cobertura de estaciones y nota de fuente. El
  modelo `buildDistrictHourlyProfile` usa solo estaciones del barrio y
  pondera por muestras; sin muestras devuelve estado vacío.
- Evolución mensual existente: se conserva fuente (`DailyStationStat` o
  fallback diario), periodo, estado, cobertura, mediana de ciudad y aviso de
  provisionalidad. `?month=YYYY-MM` (validado) selecciona un mes en URL y
  destaca su fila/detalle en SSR mediante `DistrictMonthSelector`; volver a
  «Ver todos los meses» limpia el parámetro.
- Se conservan destinos del barrio, estaciones destacadas, comparativas
  hermanas canónicas y `RelatedContent` final (comparador ciudad, comparativa
  hermana, mapa y metodología).
- `RelatedContent` admite renderizado aislado sin `RouterProvider` (tests y
  previsualizaciones) manteniendo el comportamiento con router real.

### SEO, URLs, i18n y estilo

- URLs intactas: `/estadisticas/barrios`, `/estadisticas/barrios/:slug`,
  `/en/...` con `localizePath`/`localizePathname`, canonical sin query,
  OG dinámico `growthOgPath('district', ...)`, JSON-LD y 404 real.
- Se conserva `noindex, follow` cuando la cobertura no permite indexar el
  hub; el detalle sigue indexable cuando existe el barrio.
- Todos los textos nuevos viven en el módulo propio
  `src/lib/i18n/districts.ts` (es/en con las mismas claves y marcadores), sin
  tocar el registro común de mensajes.
- Se usan solo utilidades y tokens existentes (`.ui-*`, `--*`) compatibles con
  el tema oscuro de portada; sin CSS global nuevo. Ciudad y sistema salen de
  la configuración de instancia, no de literales.
- Analítica: solo tokens estables (`stats_barrios`, `district_detail`,
  `district_comparison`, `station_detail`, `compare`, `stats_map`), nunca
  slugs ni IDs.

## 3. Pruebas y validación

Pruebas propias añadidas:

- `tests/district-redesign.test.tsx` (12 casos): modelo de directorio
  (búsqueda sin acentos, orden por bicis/huecos/problemas/actividad total,
  normalizada y por 100 anclajes, nulos al final, enlaces de orden),
  coords reales/dificultades, censo completo > 6 estaciones, SSR de directorio,
  estado vacío, hub con mapa/tabla/periodo/cobertura, ficha con resumen único,
  estaciones con dificultades, horarios, selector temporal SSR, compartir,
  `RelatedContent`, inglés sin textos españoles, estados vacíos sin ceros y
  builder horario ponderado.
- `tests/district-redesign-server.test.ts` (2 casos): payload del hub con
  censo, coordenadas, periodo, cobertura y fechas reales; payload de ficha
  con censo y analytics localizado.

Comandos ejecutados (sin build global ni commits):

- `bunx vitest run` sobre 18 archivos de barrios, i18n, interior, privacidad y
  contrato de rutas: **18 archivos, 132 pruebas correctas** (incluye
  `tests/district-redesign.test.tsx`, `tests/district-redesign-server.test.ts`,
  `tests/i18n-districts.test.ts`, `tests/i18n-districts-server.test.ts`,
  `tests/district-page-contract.test.ts`, `tests/district-reliability*.test.ts`,
  `tests/interior-layout.test.tsx`).
- `bunx oxlint` sobre los archivos nuevos/modificados de la entrega: sin
  errores.
- `bunx tsc --noEmit`: sin errores en los archivos de la entrega. El chequeo
  global mantiene errores previos fuera de alcance en `src/app/descubre/**`
  (claves de mensajes y tipos de migas).
- Se observaron además fallos previos de tests de contrato en
  `tests/seo-page-contract.test.ts` y `tests/public-ux-regressions.test.ts`
  sobre páginas ajenas a esta entrega (`/estadisticas` e `/informes`); no se
  tocaron.

## 4. Límites y pendientes

- No se ejecutó build global ni pruebas de navegador/E2E por indicación de la
  entrega; tampoco había PostgreSQL de producción accesible para capturas con
  observaciones reales.
- El mapa usa las mismas teselas y `MapEngine` existentes; si no hay
  coordenadas válidas se muestra el aviso y la tabla accesible correspondiente.
- La evolución sigue limitada al histórico disponible (hasta 12 meses) y la
  ficha no añade métricas mensuales de problemas que no existan en las
  fuentes actuales.
- Queda fuera de alcance modificar otras páginas, el comparador permanente o
  el registro común de i18n.

## 5. QA posterior: coste de `/estadisticas/barrios` y `/barrios`

### Evidencia revisada (`docs/redesign/browser-after.md`)

- El informe AFTER muestra `+~2 MB` y `+~23 recursos` en las tres URLs de
  barrios: `/estadisticas/barrios` 4.254 KB, `/estadisticas/barrios/centro`
  4.274 KB y `/barrios/centro` 4.017 KB. El resto de interiores sube solo
  ~344–386 KB por CSS/JS común.
- Aunque el entorno QA bloqueaba teselas externas, el informe registró
  peticiones bloqueadas a `tile.openstreetmap.org` y `tiles.openfreemap.org`
  (p. ej. 15 en `/estadisticas/barrios` a 360 px). Es decir, el chunk de
  `MapLibre`/`MapEngine` se descargaba al hidratar aunque el mapa estuviera
  muy por debajo del viewport a 360/390/768 px.
- Causa: `DistrictMapSection` renderizaba inmediatamente `<MapEngineLazy>`
  dentro de `Suspense`. Aunque el import era dinámico, React lo ejecutaba al
  montar la sección; se descargaban `maplibre-gl`, react-map-gl, worker y CSS
  (~2 MB) antes de que el usuario llegara al mapa. No había gráficos nuevos
  (las barras mensuales son CSS) ni consultas adicionales; el coste era JS de
  mapa + payload serializado redundante.
- En datos/SSR, el hub serializaba el censo completo dentro de cada fila de
  `districts` (además de `topStations` duplicado) y la ficha serializaba el
  censo completo de **todos** los barrios dentro de `districts` (solo se
  necesitaban agregados para medianas y enlaces hermanos).

### Cambios aplicados

- **Mapa diferido de verdad** (`DistrictMapSection.tsx`): `MapEngine` ya no se
  renderiza en SSR ni al hidratar. Se monta con `IntersectionObserver`
  (`threshold: 0.25`, `rootMargin: 0px`) cuando la sección entra en pantalla, o
  al pulsar «Cargar mapa» / «Load map». El hueco mantiene la altura reservada
  para no introducir CLS y la tabla accesible de estaciones sigue siendo SSR.
  `maplibre-gl`, worker, CSS y teselas solo se piden cuando corresponde.
- **Payload compacto de hub**: `getPublicDistrictHubPageData` devuelve
  `districts` sin `stations` ni `topStations` (solo escalares para el
  directorio) y un `mapStations` compacto con las coordenadas reales y los
  campos mínimos de `StationSnapshot` + barrio. El componente conserva el
  fallback para datos ya construidos con `stations`.
- **Payload compacto de ficha**: `districts` devuelve solo filas agregadas
  (`compactDistrictRows`), sin censos anidados; el barrio actual conserva su
  censo completo para mapa, tabla, dificultades y destacadas. Se usa la misma
  copia compacta en los caminos con snapshot y en el fallback de
  compatibilidad.
- No se añadieron consultas, cachés, rutas ni dependencias; las URLs, SEO,
  enlaces SSR, tablas accesibles, búsqueda/orden y selector temporal no
  cambian.

### Medición reproducible

- **Payload serializado** (fixture sintético de 15 barrios × 18 estaciones =
  270 estaciones, sin BD ni build):

  ```bash
  bunx tsx scripts/measure-district-payload.ts
  ```

  Resultado actual (bytes de `JSON.stringify`, antes → después):
  - hub: `99.604 → 64.191` bytes (−35.413 B, −35,5 %);
  - ficha: `106.093 → 9.126` bytes (−96.967 B, −91,4 %);
  - el `mapStations` del hub mantiene las 270 estaciones reales del fixture.

- **Carga diferida del mapa** (jsdom, sin descargar el chunk):

  ```bash
  bunx vitest run tests/district-map-lazy.test.tsx tests/district-redesign.test.tsx tests/district-redesign-server.test.ts
  ```

  Comprueba que `MapEngine` no se renderiza/importa antes de la intersección o
  del clic en «Cargar mapa», y que sí lo hace después; también verifica que el
  hub devuelve `districts` compacto + `mapStations` real y que la ficha
  conserva su censo pero no los de los barrios hermanos.

- **Validación de navegador pendiente**: por instrucción de esta fase no se
  ejecutó build global ni una nueva tanda Playwright. Para confirmar el ahorro
  de bytes en el entorno QA habitual, repetir el subconjunto con el build
  temporal y los scripts ya documentados en `browser-after.md`:

  ```bash
  /tmp/opencode/rerun-interior-after-subset.sh http://127.0.0.1:3100 \
    /estadisticas/barrios,/estadisticas/barrios/centro,/barrios/centro \
    /tmp/opencode/interior-after-barrios 360,390,768,1440,1920 light,dark
  ```

  Criterio esperado: a 360/390/768 px (y en el hub a todos los anchos) no debe
  aparecer el chunk de `maplibre-gl`/worker ni peticiones a teselas antes de
  hacer scroll o pulsar «Cargar mapa»; la tabla y todos los enlaces deben
  seguir en el HTML inicial.

### Limitaciones de la medición

- Los bytes de payload son de un fixture sintético reproducible, no de la
  red de producción; sirven para comparar antes/después de la forma del
  payload, no como cifra de campo.
- El informe `browser-after.md` se hizo con 4 estaciones QA y teselas
  bloqueadas; la reducción de red del mapa es una consecuencia directa del
  grafo de carga (no se renderiza el componente lazy), pero falta repetir la
  captura AFTER con build temporal para cuantificarla en KB reales.
- El mapa sigue cargando `MapLibre` cuando entra en viewport o se pulsa el
  botón (coste legítimo bajo demanda); si se quiere evitar también en desktop
  habría que convertir la carga en solo clic, a costa de un paso extra.
