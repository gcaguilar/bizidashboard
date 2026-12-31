# Contrato de fechas y horas — Entrega 6 (horarios y evolución)

Referencia auditada: `fc39ac73` (2026-12-31), sin commits ni despliegue.
Alcance limitado a `/estadisticas/horarios`, `/estadisticas/evolucion`,
componentes exclusivos de ambas rutas, sus pruebas propias y este documento.
No se han tocado dashboard, comparador, eventos, esquema ni `src/styles.css`.

## 1. Reglas comunes

- Los instantes persistidos (`bucketStart`, `generatedAt`) son ISO/UTC; la
  presentación usa la zona de la instancia (`getInstanceTimezone()`), nunca la
  del navegador, para evitar diferencias de hidratación.
- Un hueco de muestra **no** es cero. Se conserva como `null`/`reliable: false` y la
  UI lo marca como «sin datos suficientes» o lo omite.
- Las fechas de calendario de eventos (`from`/`to`) son días locales
  `YYYY-MM-DD` en `Europe/Madrid`, inclusivos. No se convierten a UTC.
- `generatedAt` es el momento de generación de la respuesta, no la fecha del
  último dato. La fecha de observación se muestra aparte con la ventana real.

## 2. `/estadisticas/horarios`

### Contrato de datos

- Fuente: `HourlyStationStat` (rollup horario). Bucket UTC convertido a hora y
  día de la semana locales con `localHour()` / `localDow()`.
- `periodo` en URL: `7`, `14` o `30` (por defecto `14`). Es una **ventana móvil**
  de días hasta la última muestra (`NOW() - INTERVAL '1 day' * days`), no un mes
  natural ni un periodo cerrado.
- Tipos de día: `weekday` = lunes a viernes (DOW 1–5), `weekend` = sábado y
  domingo (DOW 0 y 6), ambos en hora local.
- Cobertura real (`coverage`):
  - `observedDays`: días locales distintos con al menos una fila en la ventana;
  - `periodDays`: días solicitados (7/14/30);
  - `ratio = min(1, observedDays / periodDays)`; `isPartial` si faltan días;
  - `heatmapCellsReliable / 168`: celdas día×hora con muestras suficientes.
- Muestras mínimas por hora/celda/estación: `MIN_HOURLY_SAMPLES = 3`. Por
  debajo, el valor no se pinta ni se usa en máximos.
- **Disponibilidad**: `bikesAvg`, `anchorsAvg`, `occupancyAvg` (ocupación
  0..1 respecto a capacidad).
- **Actividad**: `AVG((bikesMax - bikesMin) + (anchorsMax - anchorsMin))` por
  fila horaria (`demandPerRow` / `demandPerRow('h')`), reutilizando la fórmula
  única de `src/analytics/queries/demand-sql.ts`. Es una estimación de
  rotación, no un recuento de viajes.
- Heatmap semanal: 7 días (lunes→domingo) × 24 horas locales = 168 celdas.
  Las celdas sin datos o con menos de 3 muestras quedan vacías con borde
  discontinuo y etiqueta accesible; no se interpolan.
- `coverage.firstAt`/`lastAt` son los extremos ISO de las muestras; la UI los
  formatea en la zona de la instancia.
- Caché: `hourly-patterns:v1:days=<days>:rollup=<version>` (TTL 300 s). Si la
  consulta falla, se devuelve un modelo vacío con la ventana solicitada, sin
  inventar cobertura.

### Presentación

- Preguntas y respuestas se calculan del modelo (`buildHourlyQuestions`):
  hora pico de actividad, máxima media de bicis, máxima media de huecos,
  comparación laborables/fin de semana y diferencia actividad/disponibilidad.
  Si falta un dato, la respuesta lo declara.
- Filtros de tipo de día (todos/laborables/fin de semana) y métrica
  (disponibilidad/actividad) son estado de cliente; `periodo` vive en la URL
  (`?periodo=7|14|30`) y se conserva al cambiar de periodo.
- Enlaces a estaciones: las listas de actividad y riesgo enlazan a
  `/estadisticas/estaciones/:stationId`; las métricas mostradas salen de la
  misma ventana.

## 3. `/estadisticas/evolucion`

### Contrato de fechas

- Fuente: `DailyStationStat` (día UTC `YYYY-MM-DD`); si no hay filas diarias se
  usa `HourlyStationStat` agregado por día UTC y se cierra el último día con el
  snapshot en vivo (también día UTC). Los días son UTC, como documenta
  `src/lib/evolution-model.ts`.
- `granularity`:
  - `day`: clave `YYYY-MM-DD` (día UTC).
  - `week`: clave del lunes UTC de la semana (`YYYY-MM-DD`).
  - `month`: clave `YYYY-MM-01` (primer día del mes UTC).
- `month` (`YYYY-MM`) **solo** se aplica con `granularity=day`; en `week`/`month`
  se ignora y la ventana es todo el histórico. El servidor ignora `month` si
  `granularity !== 'day'`.
- `date` (`YYYY-MM-DD`) identifica el fotograma por **clave**, no por índice.
  Si la fecha no existe en la serie, se selecciona el fotograma anterior más
  cercano; si no hay anterior, el primero. No se crean valores para fechas sin
  datos.
- `metric`: `availability` (disponibilidad) o `activity` (rotación estimada).
- `station`: id opcional de estación seleccionada (string ≤ 40); no es el
  `stationId` del dashboard.
- Huecos: los fotogramas heredados por hueco de muestreo llevan `stale: true`,
  opacidad reducida y `demand = 0` solo como marca de «sin señal de actividad»,
  nunca como observación real.

### Enlace desde eventos y contrato de hidratación

`src/app/eventos/_components/event-view-model.ts` (`buildEventEvolutionHref`)
genera, solo para días de eventos históricos finalizados:

```text
/estadisticas/evolucion?granularity=day&month=YYYY-MM&metric=activity&date=YYYY-MM-DD
```

Comprobado en `tests/evolution-redesign.test.tsx`:

1. El enlace exacto del 2026-04-16 se parsea a `granularity=day`,
   `month=2026-04`, `metric=activity`, `date=2026-04-16`.
2. El render inicial (SSR) muestra la fecha `16 abr 2026`, el contador
   `3 de 4 fotogramas` y el evento real superpuesto, no el último fotograma.
3. Tras `hydrateRoot`, la fecha sigue siendo `16 abr 2026`, no se llama a
   `navigate` durante la hidratación y no hay errores de hidratación.
4. Al pulsar «Fotograma siguiente» se actualiza la fecha y la URL con el mismo
   contrato.

La URL es la fuente de verdad para cambios externos de `date`; el estado
interno se sincroniza en un efecto cuando el parámetro cambia y arranca con
`search.date` en el primer render para no perderlo al hidratar.

### Marcas de eventos y reproducción

- Los eventos se cargan en el servidor solo si `isGrowthCity()`; se excluyen
  cancelados y se envían como `EvolutionEventMarker` (id, año, slug, título,
  `from`/`to` locales). En otras ciudades la lista es vacía: no se inventan
  eventos.
- Cada evento se asigna a los fotogramas cuyo rango de fechas solapa
  (`day`: el día; `week`: lunes→domingo; `month`: mes natural). Las marcas del
  timeline usan la primera coincidencia; el panel muestra los eventos activos
  del fotograma y la lista completa con enlace a `/eventos/:year/:slug`.
- Son contexto de calendario: no implican causalidad ni se usan para afirmar
  impacto.
- Durante la reproducción cada fotograma actualiza la fecha prominente, los
  marcadores del mapa, los KPIs y los deltas respecto al fotograma anterior
  (`buildFrameDelta`); la URL se mantiene sincronizada con la fecha mostrada
  para que «Compartir» corresponda al instante visible.
- «Compartir instante» usa `buildEvolutionShareUrl` con los parámetros
  actuales (`granularity`, `month` solo en `day`, `metric`, `date`, `station`).

### Regla de ventanas y DST

- No se mezclan días UTC de evolución con horas locales de horarios: son
  superficies distintas y cada una documenta su convención.
- Las fechas de eventos son locales de Madrid; al cruzarlas con fotogramas se
  comparan claves de día (`YYYY-MM-DD`) sin convertirlas a instantes.
- Cualquier cambio futuro de corte de día/mes debe probar los límites UTC/Madrid
  y DST antes de alterar esta convención.

## 4. Validación de esta entrega

Sin `vite build` global ni acceso a PostgreSQL en este entorno. Se ejecutaron:

```bash
bunx vitest run \
  tests/hourly-redesign.test.tsx \
  tests/evolution-redesign.test.tsx \
  tests/seo-page-contract.test.ts \
  tests/seo-landing-assembly.test.ts \
  tests/public-ux-regressions.test.ts \
  tests/events-redesign.test.tsx \
  tests/evolution-model.test.ts \
  tests/public-navigation-coherence.test.ts
# 8 archivos, 110 pruebas superadas

bunx tsc --noEmit
bunx oxlint src/app/estadisticas/horarios.tsx src/app/estadisticas/horarios \
  src/app/estadisticas/evolucion.tsx src/app/estadisticas/evolucion \
  src/server-functions/hourly-patterns.ts src/server-functions/evolution.ts \
  tests/hourly-redesign.test.tsx tests/evolution-redesign.test.tsx
# sin errores en los archivos de esta entrega
```

Las pruebas de datos usan modelos puros con fixtures; no se han validado
consultas contra la base PostgreSQL de producción ni capturas E2E de navegador.
Las pruebas de eventos confirman el contrato de enlace sin modificar el módulo
de eventos.
