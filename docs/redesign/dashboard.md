# Entrega 13 · Dashboard y diagnóstico de redistribución

Fecha: 2026-12-31. Alcance: `/dashboard` y `/dashboard/redistribucion`, sus
componentes exclusivos, validadores de búsqueda del dashboard, pruebas propias
y esta documentación. Sin commits, sin builds en `main` y sin tocar producción,
CSS global, navegación compartida, otras rutas ni otros documentos.

## 1. Validación previa (antes de editar)

Se hizo una copia temporal exclusiva (`/tmp/opencode/dashboard-before-src`) del
árbol de trabajo, con `node_modules` enlazado solo para compilar allí. Se
levantó un PGlite propio en `127.0.0.1:5434` (sin tocar el 5433/3100 de otros
procesos), se aplicaron las migraciones y `scripts/seed-qa-db.ts`, y se sirvió
la compilación temporal en `127.0.0.1:3135`. Datos sintéticos de QA, Redis no
disponible (fallback local), tráfico externo bloqueado en Chromium.

Comprobaciones before:

- `/dashboard` y `/dashboard/redistribucion` respondían 200 en la carga inicial,
  sin overflow horizontal ni errores de página en 390×844, 768×1024, 1440×900
  claro/oscuro (`/tmp/opencode/dashboard-before`). El informe de referencia de
  interiores es `/tmp/opencode/interior-before/report.json`.
- **Bug Zod confirmado:** `/dashboard?q=101`, `/dashboard?onlyWithBikes=1` y
  `/dashboard/redistribucion?search=101` devolvían **500**. TanStack Router
  parsea `101`/`1`/`true` como número/booleano antes de `validateSearch`, y los
  esquemas esperaban string/enum. Ocurría también al escribir `101` en el
  buscador del dashboard o en la tabla de redistribución.
- El mapa quedaba muy enterrado y el popup de la estación seleccionada recibía
  foco al cargar: el navegador hacía scroll automático (`scrollY` 1786 a 1440 y
  3887 a 390; mapa en documento y≈2083/4054). El buscador no tenía panel de
  resultados: solo seleccionaba la mejor coincidencia. No había acción de
  compartir estación en el dashboard ni filtro de favoritas. Los filtros de
  disponibilidad estaban como checkboxes sueltos.
- En `/dashboard/redistribucion`: los filtros de barrio/ventana vivían solo en
  estado local (se perdían al recargar/compartir URL) y la tabla reescribía la
  URL sin conservar otros parámetros; el riesgo mostrado se limitaba a 1h; las
  estimaciones solo se mencionaban de pasada en la pestaña de metodología
  (no había aviso visible en el diagnóstico); la exportación CSV de la API y
  las ventanas >30 días ya estaban condicionadas a sesión (comportamiento
  conservado).

## 2. Implementación

### Corrección de parámetros serializados por el router

- `src/lib/router-search-values.ts` (nuevo): normaliza escalares que el router
  entrega como número/booleano (`q=101`, `onlyWithBikes=1`,
  `onlyWithAnchors=true`, `search=101`, `page=2`), sin aceptar objetos/arrays;
  convierte flags falsos en ausentes y presencia (`rankingShowAll`) a `'1'`.
- `src/lib/dashboard-search.ts`: aplica los helpers a `stationId`, `q`,
  `onlyWithBikes`, `onlyWithAnchors`, `onlyFavorites`, `month`,
  `rankingSearch` y `rankingShowAll`. Mantiene el tipo de salida canónico
  (`'1'`) y añade `onlyFavorites` a la URL sin romper el estado existente.
- `src/app/dashboard/redistribucion/redistribucion-search.ts` (nuevo): mismo
  tratamiento para `search`, `sort`, `filter`, `district`, `days`, `page` y
  `pageSize`; `days` solo admite 7/15/30/60.
- `src/app/dashboard/redistribucion/index.tsx`: usa `redistribucionSearchSchema`
  (conserva el patrón de `validateSearch` tipado exigido por los tests),
  sincroniza `district`/`days` con la URL y conserva los parámetros de tabla.
  Se eliminó el prefetch duplicado del informe en cliente que provocaba una
  petición abortada; el informe se pide una sola vez al montar.

### `/dashboard`: mapa protagonista, búsqueda, filtros, favoritos, selección, ficha y compartir

Archivos exclusivos nuevos:

- `DashboardMapWorkspace.tsx`: composición responsive. Escritorio (`lg+`): mapa
  grande (558 px a 1440) + panel de resultados lateral sticky de 20–21 rem.
  Móvil/tablet: el panel es una hoja inferior plegable (`aria-expanded`,
  `aria-controls`, `role="region"`, Escape cierra; se abre al buscar y se
  pliega al elegir estación). Una sola instancia del panel/lista para evitar
  duplicados accesibles.
- `DashboardStationResultsList.tsx`: resultados ordenados por nombre, ID,
  barrio y favoritas, sin acentos/mayúsculas; navegación con flechas/Home/End;
  botón de favorita por fila con `aria-pressed`; estado vacío claro.
- `DashboardStationCard.tsx`: estación seleccionada con estado ciudadano,
  bicis/huecos, ocupación con `Progress`, favorita, enlace a ficha operativa
  (`/dashboard/estaciones/:id`), ficha pública
  (`/estadisticas/estaciones/:id`) y `ShareButton` con URL absoluta segura.
- `dashboard-workspace-model.ts`: ranking puro y `buildSafeStationShareUrl`,
  que valida/recorta el ID, rechaza caracteres de control y URLs base no
  `http(s)`, codifica el segmento y garantiza que el destino permanezca en el
  origen configurado (pruebas de path traversal, `javascript:`, base inválida).
- `dashboard-copy.ts`: copy es/en con paridad estructural, sin ciudad/marca
  fijas; el texto de compartir usa sistema y ciudad de la instancia
  (`useInstanceConfig`). Se mantiene el estilo de portada (superficies, tokens
  semánticos, chips, botones CTA, tema claro/oscuro).

Modificados (solo dashboard):

- `DashboardClient.tsx`: `onlyFavorites` en estado/URL/filtro, handlers de
  filtros y limpieza, `districtByStationId` para búsqueda por barrio, pasa
  búsqueda/mapa a las vistas, mueve avisos de estado y briefing debajo del mapa.
- `DashboardHeader.tsx`: cabecera compacta (título, acciones, resumen, ventana,
  buscador, filtros en una fila desplazable, geolocalización y refresco);
  conserva `FeedbackCta` y el placeholder literal esperado por tests.
- `ModeHeader.tsx`: pestañas de modo compactas en una fila (4 columnas en
  móvil), copy localizado.
- `MapPanel.tsx` / `MapEngine.tsx`: altura responsive, leyenda/título
  localizados, opción de ocultar la lista interna duplicada cuando el panel de
  resultados ya ofrece alternativa de teclado; `focusAfterOpen={false}` en el
  popup evita el scroll/foco automático al cargar (scrollY 0 tras la carga).
- `OverviewModeView.tsx`, `OperationsModeView.tsx`, `QuickOverviewView.tsx`,
  `QuickHeader.tsx`: el mapa/espacio de trabajo pasa al primer bloque; las
  tarjetas, alertas, rankings y selector existentes se conservan debajo.

Resultado funcional: mapa en documento y≈552 (1440) / 577 (390), sin scroll
automático; resultados en panel lateral en escritorio y hoja inferior plegable
en móvil; filtros `Solo con bicis`, `Solo con huecos`, `Solo favoritas` con URL
y limpieza; favoritos persistentes; selección sincronizada con mapa/URL; ficha
operativa y pública; compartir copia/abre
`<origen>/estadisticas/estaciones/<id>` (comprobado con `102`).

### `/dashboard/redistribucion`: diagnóstico avanzado

- `RedistributionEstimatesNotice.tsx` + `dashboard-redistribution-copy.ts`:
  aviso visible en el diagnóstico y versión compacta en Transferencias/KPIs;
  explica que riesgo 1h/3h, urgencia, confianza, impacto, usos perdidos y
  transferencias son estimaciones/proxies para revisión humana, no órdenes de
  servicio ni recuentos oficiales. Copy es/en con paridad y sin marca/ciudad
  fijas.
- `RedistribucionClient.tsx`: filtros barrio/ventana derivados de la URL
  (controlados) y conservados junto a los de tabla; estado local solo como
  fallback; copys de cabecera/filtros/pestañas/avisos localizados; carga,
  error, exportación CSV autenticada y aviso de inicio de sesión conservados.
- `RebalancingTable.tsx`: conserva filtros rápidos, clasificación, acción,
  urgencia, búsqueda, orden, columnas, paginación, selección, copiar y exportar
  CSV; la URL de tabla ahora preserva `district` y `days`; la búsqueda incluye
  nombre, ID, barrio y tipo (p. ej. `101` encuentra la estación); la fila
  expandida muestra riesgo vacío/lleno a **1h y 3h**, confianza, autocorrección,
  recuperación estimada y red cercana. Las razones de clasificación/acción se
  mantienen.
- `TransferTable.tsx`: vacío localizado; se conservan las tarjetas de
  recomendaciones, ventanas horarias, impacto y motivos.
- `index.tsx`: `loaderDeps` eliminado para no duplicar peticiones; schema de
  búsqueda ampliado; `district`/`days` preservados al cambiar filtros o tabla.
- `KpiCards.tsx`, `RebalancingSummaryCards.tsx`, `ClassificationLegend.tsx`,
  `rebalancing-report-query.ts`: sin cambios de contrato; se conservan KPIs,
  clasificaciones A–F, escenarios y permisos.

Permisos comprobados: sin sesión, la cabecera muestra «Inicia sesión para
descargar CSV» y la opción 60 días queda deshabilitada; la API responde
`401` a `days=60` y `200` a `days=30`; la exportación local de la tabla sigue
disponible para lo filtrado.

## 3. Pruebas y evidencia

### Automáticas

```bash
bunx vitest run tests/dashboard tests/dashboard-search.test.ts \
  tests/dashboard-redesign.test.tsx tests/dashboard-route-links.test.tsx \
  tests/public-ux-regressions.test.ts tests/redistribucion-page.test.tsx
# 19 archivos, 134 pruebas superadas

./node_modules/.bin/tsc --noEmit
# sin errores

./node_modules/.bin/oxlint src/lib/router-search-values.ts \
  src/lib/dashboard-search.ts src/app/dashboard src/app/dashboard/redistribucion \
  tests/dashboard-search.test.ts tests/dashboard-redesign.test.tsx
# sin errores
```

Pruebas nuevas/ampliadas: `tests/dashboard-search.test.ts` (números/booleanos
del router, flags falsos, rechazo de no escalares) y
`tests/dashboard-redesign.test.tsx` (paridad es/en, multicutiy, ranking,
URL segura de compartir, tarjeta con ficha/enlace/compartir, aviso de
estimaciones, schema de redistribución con `search=101`/barrio/ventana).

### Chromium antes/después

- **Antes:** `/tmp/opencode/dashboard-before/results.json` y capturas 390/768/
  1440 claro-oscuro. Confirmado 500 en `q=101`, `onlyWithBikes=1` y
  `search=101` (también por `curl` en la copia temporal).
- **Después (interacción):** `/tmp/opencode/dashboard-after/results.json`.
  0 overflow, 0 errores de consola de app, 0 errores de página. Favoritos
  persisten en escritorio y móvil; compartir copia
  `http://127.0.0.1:3136/estadisticas/estaciones/102` (URL segura); filtros
  bicis/huecos actualizan `onlyWithBikes=1`/`onlyWithAnchors=1`; panel lateral
  visible a 1440 y hoja móvil con `aria-expanded=true` al buscar, pliegue al
  pulsar y cierre; redistribución conserva barrio/ventana/búsqueda en URL y
  tras recarga, riesgo 3h visible, aviso de estimaciones visible, API 60→401 y
  30→200 (únicos 401 esperados).
- **Bug Zod tras corrección:** `/tmp/opencode/dashboard-after/bugfix-checks.json`:
  `q=101` 200 con estación 101 seleccionada; `onlyWithBikes=1` 200 con checkbox
  marcado; `onlyWithAnchors=true` redirige canónicamente a `=1` y 200; búsqueda
  numérica interactiva 200; `/dashboard/redistribucion?search=101` 200 y 1 fila
  (Plaza de Espana); URL con `district=Centro&days=7&search=Plaza` conservada.

### Capturas finales (5 anchos × 2 temas)

Directorio separado: `/tmp/opencode/interior-after-dashboard` (20 PNG +
`report.json`), generado con `/tmp/opencode/audit-interiors.mjs` sobre la copia
temporal compilada en `/tmp/opencode/dashboard-after-src` (servidor 3136,
PGlite 5434). **20/20 respuestas 200, 0 errores de consola/página/red, 0
overflow horizontal**, CLS máximo 0.00074 (dashboard 768 claro) y 0 en
redistribución.

### Rendimiento local comparado (laboratorio, no producción)

Referencia before: `/tmp/opencode/interior-before/report.json` (snapshot
`fc39ac73`, 4 estaciones QA incluida 270). After: reporte anterior (árbol de
trabajo actual, 3 estaciones QA). PGlite en memoria, Redis caído, teselas y
terceros bloqueados; before con 4 workers y after con 2. Las cifras son
orientativas y no comparables con campo/producción.

| Ruta | Métrica (10 capturas) | Antes | Después |
|---|---|---:|---:|
| `/dashboard` | HTTP 200 / errores / overflow | 10 / 0 / 0 | 10 / 0 / 0 |
| | LCP mediana (ms) | 424 | 716 |
| | LCP p90 (ms) | 3416 | 1932 |
| | TTFB mediana (ms) | 78,75 | 88,65 |
| | CLS máximo | 0 | 0,00074 |
| | Transferencia mediana | 2.345.657 B | 2.617.229 B |
| | Recursos mediana | 103 | 117 |
| | Alto documento mediano / nodos | 1919 / 285 | 2388 / 337 |
| `/dashboard/redistribucion` | HTTP 200 / errores / overflow | 10 / 0 / 0 | 10 / 0 / 0 |
| | LCP mediana (ms) | 836 | 448 |
| | LCP p90 (ms) | 1792 | 804 |
| | TTFB mediana (ms) | 30,8 | 19,35 |
| | CLS máximo | 0 | 0 |
| | Transferencia mediana | 2.374.995 B | 2.650.588 B |
| | Recursos mediana | 97 | 112 |
| | Alto documento mediano / nodos | 1671 / 245 | 2155 / 317 |

Lectura: redistribución mejora LCP mediana/p90 en este entorno; dashboard
mejora p90 pero sube la mediana en una pasada con poca muestra y más carga de
trabajo concurrente. En ambas rutas sube ~272–275 KB la transferencia y crecen
nodos/documento por el nuevo panel, la tarjeta de estación, la copia bilingüe y
el aviso/metodología de estimaciones; parte del delta de recursos compartidos
procede del resto de cambios del árbol de trabajo frente a `fc39ac73`. El mapa
sigue siendo el chunk diferido pesado de siempre; no se añadió ningún motor ni
gráfico nuevo.

## 4. Archivos tocados

- Dashboard: `DashboardClient`, `DashboardHeader`, `ModeHeader`, `MapPanel`,
  `MapEngine`, `OverviewModeView`, `OperationsModeView`, `QuickOverviewView`,
  `QuickHeader` y los nuevos `DashboardMapWorkspace`,
  `DashboardStationResultsList`, `DashboardStationCard`, `dashboard-copy`,
  `dashboard-workspace-model`.
- Redistribución operativa: `redistribucion/index.tsx`,
  `redistribucion-search.ts`, `RedistribucionClient`, `RebalancingTable`,
  `TransferTable`, `RedistributionEstimatesNotice`,
  `dashboard-redistribution-copy`.
- Búsqueda: `src/lib/router-search-values.ts`, `src/lib/dashboard-search.ts`.
- Pruebas: `tests/dashboard-search.test.ts`, `tests/dashboard-redesign.test.tsx`.
- Documentación: solo este `docs/redesign/dashboard.md`.

## 5. Límites

- Sin build en `main`, sin commits y sin tocar producción; la compilación y el
  servidor fueron exclusivamente temporales (`/tmp/opencode`).
- Datos sintéticos del seed QA (3 estaciones) y sin sesión autenticada real; no
  se validó el clic de descarga CSV autenticada, sí el aviso/gating y las
  respuestas 401/200 de la API.
- El enrutado `/en/...` del dashboard no está en `TRANSLATED_ROUTE_PATTERNS`
  (registro compartido que no se debía tocar); el copy es/en del dashboard y de
  redistribución queda listo y probado estructuralmente.
- Las teselas externas se bloquearon; el mapa muestra su fallback de la app y
  no se evalúa el render real de teselas.
- No se tocaron otras rutas (el fallo del comparador con IDs numéricos queda
  fuera de esta entrega) ni CSS global, navegación compartida o componentes
  compartidos.
