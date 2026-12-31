# Rediseño de eventos — Entrega 4

Referencia auditada: `fc39ac73` (2026-12-31), sin commits ni despliegue.
Alcance limitado a `/eventos*`, componentes exclusivos del módulo y pruebas
propias. No se han tocado la portada, el esquema, las fuentes de datos ni
`src/styles.css`.

## Auditoría de partida (`fc39ac73`)

- `/eventos/$year` agrupaba por mes y ya separaba festivos, categoría,
  verificación y estado, pero no ofrecía vista calendario ni cronología, no
  permitía filtrar por categoría y solo mostraba la fuente/verificación en el
  listado de archivo, no en cada ficha anual.
- `/eventos/$year/$slug` mostraba fecha, fuentes, análisis de actividad con
  línea base, gráfico horario, estaciones/barrios, ediciones, informe mensual y
  relacionados. Faltaban enlace de prensa con fecha y timelapse al contrato
  existente de evolución; el gráfico horario no tenía tabla alternativa y la
  jerarquía de cabecera no usaba las primitivas interiores.
- Contratos verificados en `src/lib/city-events.ts`, `city-event-analysis.ts`,
  `server-functions/events.ts`: los eventos son de la ciudad growth (Zaragoza)
  y los server functions mantienen el gate `isGrowthCity()`; el estado se deriva
  con la zona `Europe/Madrid`; los eventos futuros/en curso/cancelados devuelven
  análisis sin comparación; las ediciones y periodos de archivo no se duplican.

## Implementación

### Año: calendario y cronología

`src/app/eventos.$year.tsx` usa `InteriorHeader` y `RelatedContent`, conserva
el `head` condicional, JSON-LD, estado vacío, enlaces de años y archivo. El
explorador exclusivo vive en `src/app/eventos/_components/EventYearExplorer.tsx`
y `event-view-model.ts`:

- **Vista calendario** (por defecto): cuadrícula mensual lunes-domingo con
  cabecera de días localizada, marcadores accesibles por día (festivo con
  círculo, acontecimiento con cuadrado; leyenda textual, no solo color), y
  tarjetas del mes.
- **Vista cronología**: línea temporal ordenada con el mismo estado accesible.
- **Filtro por categoría**: botones con `aria-pressed` y recuento; todas las
  categorías presentes en el año. El filtro y la vista son estado de cliente
  para no alterar la URL canónica ni la indexabilidad del año.
- **Cada entrada** muestra rango de fechas, categoría, chip festivo laboral vs
  acontecimiento, estado temporal (`Futuro`, `En curso`, `Finalizado` o
  `Cancelado`), verificación (`Fecha verificada` / `Por verificar`), fecha de
  verificación y enlace externo rastreado a la fuente. Las fechas se formatean
  con el helper existente (`formatCityEventDateRange`/`formatCityEventDate`).

### Ficha: contexto, actividad y evolución

`src/app/eventos.$year.$slug.tsx` usa `InteriorHeader` y `RelatedContent` y
componentes exclusivos (`EventComparisonChart.tsx`, `EventSourceLink.tsx`):

- **Cabecera contextual**: título, fechas, lugar, resumen, descripción, chips de
  categoría, festivo/acontecimiento, ámbito, estado, verificación y año;
  acciones de compartir, volver al año, todos los años y prensa.
- **Actividad real y comparativa equivalente**: se mantiene el modelo
  `CityEventAnalysis` sin recalcular fórmulas en UI. Solo se muestran resultados
  cuando `analysis.kind === 'historical'` y existe comparación; se conservan
  cobertura, línea base, deltas, disponibilidad, referencia posterior y avisos
  de cobertura. Las gráficas de comparación y horaria incluyen tabla
  alternativa desplegable (`<details>`); las horas sin datos se muestran como
  `sin datos`, nunca como cero.
- **Coincidencias / entidades / ediciones**: estaciones enlazan a su ficha;
  barrios enlazan a `/estadisticas/barrios/:slug` con `slugifyDistrictName`;
  ediciones anteriores del archivo se mantienen si existen datos. Los bloques
  solo aparecen con datos.
- **Prensa e informe**: enlace a `/prensa?fecha=YYYY-MM-DD` solo cuando el
  evento está finalizado (nunca fechas futuras) o `/prensa` en el resto; enlaces
  a los informes mensuales disponibles según `reportMonths` y no futuros.
- **Timelapse**: ver contrato siguiente.
- **Futuro / en curso / cancelado**: no se calculan comparaciones, gráficos ni
  resultados simulados. El timelapse muestra solo el enlace general a evolución
  y un aviso explícito; el enlace con fecha solo existe para eventos históricos
  finalizados.
- **Relacionados**: `RelatedContent` reutiliza el bloque común con
  deduplicación, exclusión de ruta actual, límite 4 y tracking.

## Contrato del parámetro de fecha

El enlace de timelapse usa el contrato ya existente de
`/estadisticas/evolucion` (`src/app/estadisticas/evolucion.tsx`):

```text
/estadisticas/evolucion?granularity=day&month=YYYY-MM&metric=activity&date=YYYY-MM-DD
```

- `date` es una fecha local `YYYY-MM-DD` (regex `^\d{4}-\d{2}-\d{2}$`).
- `month` solo se aplica con `granularity=day`; se envía el mes del día del
  evento para cargar la serie diaria correspondiente.
- `metric=activity` selecciona la métrica de actividad; `EvolutionClient` fija
  el fotograma por clave de fecha y actualiza `date` en la URL al navegar.
- Si la fecha no está en los fotogramas disponibles, el contrato actual de
  `EvolutionClient` selecciona el fotograma anterior más cercano; no se
  inventan valores.
- Solo se generan enlaces con `date` para días de eventos históricos ya
  finalizados (`buildEventEvolutionHref`). Un evento futuro, en curso o
  cancelado no recibe enlaces con fecha.
- El parámetro de prensa `?fecha=YYYY-MM-DD` de `/prensa` solo se usa para
  eventos finalizados; `buildEventPressHref` devuelve `/prensa` en caso
  contrario.

## Accesibilidad, tema, URL e idioma

- Tokens semánticos (`--foreground`, `--muted`, `--primary`, `--border`,
  `--secondary`, `--card`) y utilidades `.ui-*`; sin hex nuevos.
- Controles de vista/categoría son `<button type="button">` con `aria-pressed`
  y foco visible; tablas con `caption`, `th scope`, texto alternativo y
  `<details>`; gráficos con `role="img"` y `aria-label`.
- Se conservan las URLs `/eventos`, `/eventos/:year`,
  `/eventos/:year/:slug`, redirecciones 308, canonical, JSON-LD y la lógica de
  indexabilidad; no se añadieron parámetros que ensucien la URL canónica.
- Textos nuevos añadidos al diccionario propio `src/lib/i18n/events.ts` en
  español e inglés; nombres de ciudad/sistema salen de `site.ts`. El gate
  multi-ciudad de eventos (`isGrowthCity`) sigue en servidor y el componente no
  hardcodea datos de ciudad.

## Archivos

- `src/app/eventos.$year.tsx`
- `src/app/eventos.$year.$slug.tsx`
- `src/app/eventos/_components/EventYearExplorer.tsx`
- `src/app/eventos/_components/event-view-model.ts`
- `src/app/eventos/_components/EventComparisonChart.tsx`
- `src/app/eventos/_components/EventSourceLink.tsx`
- `src/lib/i18n/events.ts` (claves nuevas es/en)
- `tests/events-redesign.test.tsx`
- `docs/redesign/events.md`

## Validación

Comandos ejecutados (sin build global):

```bash
bunx vitest run \
  tests/events-redesign.test.tsx \
  tests/i18n-events-render.test.tsx \
  tests/i18n-events-routes.test.ts \
  tests/i18n-events.test.ts \
  tests/i18n-events-server.test.ts \
  tests/city-events.test.ts \
  tests/city-events-analysis.test.ts \
  tests/city-events-integration.test.ts
# 8 archivos, 76 pruebas superadas

bunx oxlint src/app/eventos src/app/eventos.\$year.tsx \
  src/app/eventos.\$year.\$slug.tsx tests/events-redesign.test.tsx \
  src/lib/i18n/events.ts
# sin avisos
```

`tsc --noEmit` se ejecutó para comprobar el módulo: no hay errores en los
archivos de eventos; el repositorio compartido tiene errores ajenos en otros
módulos en curso de rediseño. No se ejecutaron E2E de navegador ni consultas a
PostgreSQL (no accesible en este entorno); las pruebas usan modelos puros y
fixtures de render, sin simular resultados futuros.
