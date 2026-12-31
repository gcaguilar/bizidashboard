# Entrega 5 · Prensa (`/prensa`)

Referencia de partida: `fc39ac73` con el árbol de trabajo del rediseño (sin
commits). Alcance exclusivo: ruta `/prensa`, `PressHistory`, componentes
exclusivos de prensa, helper puro de briefing y pruebas propias. No se tocaron
fórmulas, esquemas, rutas compartidas, sitemap, cabecera, pie ni CSS global.

## Auditoría inicial

Estado encontrado en `/prensa` antes de esta entrega:

- La ruta solo renderizaba `PressHistory` con React Query en cliente; no tenía
  loader SSR, `errorComponent` ni `pendingComponent` propios.
- `PressHistory` ya resolvía el archivo anual (`getPressYear`), el comparador
  de una fecha (`comparison`), los informes especiales (`specialReport`), los
  rankings (`rankings`), el calendario de acontecimientos
  (`loadPressCalendar` + `matchCityEventForPeriod`) y las descargas SVG/CSV de
  cada gráfico y del calendario. Esas fórmulas se han mantenido intactas.
- La fecha se compartía con `?fecha=YYYY-MM-DD`, validada en
  `validateSearch`, pero no había datos iniciales en el HTML, ni cita/enlace
  copiables, ni enlaces permanentes por sección.
- Faltaban descubrimientos citables, informe mensual cerrado, descargas
  consolidadas y un bloque de contacto/independencia consistente con el
  rediseño. La cita general llevaba un año fijo `2026` y un marcador `[fecha]`.
- El contacto dependía de `links.contactUrl`/`ownerUrl`, sin alternativa
  interna destacada cuando la configuración está vacía.
- `/prensa` no está en `TRANSLATED_ROUTE_PATTERNS`: es una ruta solo española,
  sin gemelo `/en`, por lo que el `head` existente no emitía `hreflang` ni
  `og:locale:alternate`. Se mantiene así explícitamente.
- La página ya usaba tokens de tema y `PressHistory` conservaba su gráfico SVG
  con colores literales (excepción documentada en `design-system.md`).

Contratos de datos reutilizados (ver `data-contracts.md`):

- `getPressYear` (`src/server-functions/press.ts`) sigue siendo la fuente del
  archivo: incidencia diaria UTC, rankings anuales y calendario de la ciudad
  activa. No se modificó su SQL, caché ni sus llamadas a `comparison`,
  `specialReport` y `rankings` (`src/lib/press.ts`).
- El informe cerrado se elige entre los meses de
  `getReportsIndexPageData` que ya han cerrado y superan la gracia de sellado
  (`isReportMonthSealable`); su resumen se obtiene con
  `getReportMonthPageData`. Solo se muestra si el payload no es `error`, tiene
  `hasReport`, `monthRow`, cobertura cerrada y muestras.
- Los descubrimientos citables salen de `getInsightsIndexData`, filtrando
  `status === 'published'` e `indexable`, con un máximo de 4. Si el catálogo
  está degradado o no responde se muestra un estado explícito, nunca una lista
  vacía como si no hubiera datos.
- El briefing se construye con un helper puro
  (`src/lib/press-briefing.ts`) que solo selecciona/recorta, formatea con las
  utilidades existentes y arma citas; no recalcula métricas.

## Implementación

Archivos propios:

- `src/app/prensa.tsx`: loader SSR con año derivado de `?fecha` (o año UTC
  actual), llamadas en paralelo a archivo, índice de informes e índice de
  descubrimientos; pide el detalle del informe cerrado si hay candidato;
  `head` con identidad de instancia, canonical `/prensa` y sin `hreflang`
  falso; `errorComponent` y `pendingComponent` propios; `InteriorHeader`,
  `PublicPageViewTracker`, JSON-LD y `RelatedContent`.
- `src/components/PressHistory.tsx`: conserva las fórmulas y descargas
  existentes y reorganiza la vista en secciones:
  - **Cifras fechadas** (`#cifras`): selector de fecha, cuatro tarjetas con
    fecha de muestra, incidencias, media de días equivalentes y diferencia en
    puntos porcentuales, más extracción, fuente, eventos del día, cita de la
    fecha y enlace permanente `?fecha=`. Recibe `initialYear` del loader para
    que el HTML inicial ya contenga las cifras.
  - **Acontecimientos** (`#acontecimientos`): calendario anual, búsqueda,
    filtro por categoría, enlaces a ficha municipal, aviso de calendario
    parcial y CSV filtrado.
  - **Archivo y comparador** (`#archivo`): comparador existente, informes
    especiales, fuentes y avisos de datos ausentes; cada gráfico mantiene su
    SVG, CSV y tabla accesible.
  - **Rankings de incidencia** (`#rankings`): rankings anuales de estaciones y
    barrios con su nota de estaciones sin barrio.
- `src/app/prensa/_components/`:
  - `PressInsightsSection.tsx`: descubrimientos citables con enlace, cita y
    enlace permanente, estados degradado/vacío/no disponible.
  - `PressClosedReportSection.tsx`: último informe cerrado con cifras
    existentes del modelo, cobertura/estado, cita y enlace; estados vacío y
    error si no hay informe disponible.
  - `PressDownloadsSection.tsx`: exportaciones PDF/CSV/JSON del informe
    cerrado (API existente), imagen social, CSV de estaciones/histórico y
    enlace a desarrolladores; recuerda las descargas de gráficos/calendario.
  - `PressCitationSection.tsx` (`#cita`): cita general dinámica con fecha de
    consulta, copia de cita/enlace y anclas permanentes por sección.
  - `PressContactSection.tsx` (`#contacto`): canales configurados, enlaces a
    contacto/metodología, imagen social e independencia.
  - `PressCopyButton.tsx`: copia con `navigator.clipboard` y fallback de
    selección, anuncio `role="status"`/`aria-live="polite"` y evento
    `copy_action` permitido (sin texto ni URL en analítica).
- `src/lib/press-briefing.ts`: selección del mes cerrado sellado, briefing de
  descubrimientos/informe, estados y cita reproducible.
- `tests/press-briefing.test.ts`, `tests/press-workspace.test.tsx`,
  `tests/press-sections.test.tsx`, `tests/press-route.test.ts`.

Decisiones de interfaz y contrato:

- **Estilo actual y oscuro**: se usan `ui-page-hero`, `ui-section-card`,
  `ui-metric-card`, `ui-surface-block`, `ui-chip`, `ui-inline-action`,
  `ui-primary-button` y tokens semánticos (`var(--...)`). No se añadieron hex
  nuevos; el SVG de `PressHistory` mantiene los colores literales existentes
  para que la exportación SVG sea autocontenida.
- **Teclado y accesibilidad**: un único H1 mediante `InteriorHeader`; controles
  nativos con `label`/`aria-label`, `type="button"` en todos los botones,
  región desplazable del gráfico enfocable, tablas con `caption` oculto y
  cabeceras `scope="col"`, detalles nativos y estados `role="status"`/`alert`.
- **Multi-ciudad**: la página y los componentes toman marca, sistema, ciudad,
  URLs y canales de `getInstanceConfig`; el loader usa los agregados de la
  instancia activa. No se añadió ningún literal de ciudad/marca en la página.
  `PressHistory` conserva la comprobación previa de `instance.id === 'zaragoza'`
  solo para el aviso de ausencia de fechas del Pilar.
- **SEO es/en según soporte**: `/prensa` sigue siendo ruta española no traducida.
  El `head` emite title/description dinámicos, canonical `/prensa`, `og:locale`
  `es_ES` y no emite `hreflang` ni `og:locale:alternate`; no se enlaza
  `/en/prensa` ni se modificó el sitemap.
- **Estados**: carga (`Consultando año…`), error con reintento, archivo
  temporalmente inaccesible, fecha sin datos, calendario parcial, briefing de
  descubrimientos degradado/no disponible/vacío e informe cerrado disponible/
  vacío/error. Ningún estado convierte ausencia de datos en cero.

## Pruebas ejecutadas

Comando dirigido (sin build global):

```bash
bunx vitest run \
  tests/press-briefing.test.ts \
  tests/press-workspace.test.tsx \
  tests/press-sections.test.tsx \
  tests/press-route.test.ts \
  tests/growth-press-ui.test.tsx \
  tests/growth-press-server.test.ts \
  tests/lib/press.test.ts
```

Resultado: **7 archivos, 37 pruebas superadas**. Incluyen las pruebas previas de
`/prensa` (enlaces a fichas de acontecimientos y servidor) y las nuevas:

- selección de mes cerrado/sellado y estados del briefing;
- filtrado de descubrimientos publicados/indexables y citas;
- render SSR inicial de `PressHistory` con datos del loader;
- cifras fechadas, `?fecha=`, copia de enlace permanente, estados de carga/error
  y controles etiquetados/teclado;
- secciones de descubrimientos, informe cerrado, descargas, cita y contacto;
- `head` sin hreflang falso, validación de fechas y loader con fuentes
  opcionales caídas.

También se ejecutó `bunx oxlint` sobre los archivos nuevos/modificados de prensa
y pruebas propias: sin avisos. `bunx tsc --noEmit` global sigue mostrando
errores ajenos a esta entrega en otros archivos/tests del árbol de trabajo; no
se reportó ningún error en `src/app/prensa*`, `src/components/PressHistory.tsx`,
`src/lib/press-briefing.ts` ni `tests/press-*`.

## Límites y pendientes

- No hubo acceso a PostgreSQL/Redis en este entorno ni se levantó navegador:
  no hay capturas ni comprobación visual con datos reales. La verificación es
  de modelos puros, componentes y loader con fixtures; no se confunden con
  observaciones reales.
- El informe cerrado solo aparece si el índice de informes devuelve un mes
  anterior, sellable y con informe real; si no, se muestra el estado vacío o de
  error correspondiente.
- `/prensa` permanece en español por contrato de rutas traducidas; añadir una
  versión inglesa exigiría una entrega específica en `locales.ts`, sitemap y
  navegación compartida.
- No se ejecutó `vite build` ni ningún build global, y no se creó ningún commit.

## Seguimiento · Hidratación en `/prensa`

Ver [`hydration-about-prensa.md`](./hydration-about-prensa.md): el React #418
local/PGlite provenía de `getSiteUrl()` (origen del navegador frente al sitio
configurado) en la cita y enlaces visibles; `/prensa` y `PressHistory` usan
ahora `instance.siteUrl` serializado. Prueba propia en
`tests/secondary-hydration.test.tsx`.

## Optimización de rendimiento (QA LCP/TTFB)

QA detectó en la primera versión de la sala rediseñada `LCP 748 → 1408 ms`
y `TTFB 27 → 769 ms`. Causas identificadas:

- El **loader SSR** esperaba en serie y en paralelo a `getPressYear`,
  `getReportsIndexPageData` (que a su vez construye los informes cerrado y
  provisional completos), `getInsightsIndexData` (capaz de cargar el dataset
  completo y regenerar/publicar el catálogo) y, después, de forma secuencial,
  `getReportMonthPageData` para el mismo mes cerrado. En cada petición se
  ensamblaban informes completos y se hacían consultas redundantes; el payload
  HTML inicial además incluía todos los datos del archivo (~208 KB).
- La fecha cambiaba `loaderDeps`, por lo que cambiar de día podía volver a
  ejecutar el loader completo.

Cambios aplicados sin alterar secciones, acciones ni fórmulas:

- **Loader mínimo**: `src/app/prensa.tsx` solo devuelve `{ loadedAt }` de forma
  síncrona (sin BD, caché, fuentes externas ni `loaderDeps`). El HTML SSR baja
  a ~50 KB y el año/extracción de cabecera comparten la misma query de React
  Query que `PressHistory` (misma clave y `staleTime`, una sola petición).
- **Archivo en cliente**: `PressHistory` vuelve a pedir `getPressYear` tras
  hidratar como en el diseño original, con su estado de carga existente.
- **Briefing compacto y cacheado**: nuevo `getPressBriefing`
  (`src/server-functions/press-briefing.ts` +
  `src/lib/press-briefing.server.ts`) y `PressBriefingSections` en cliente.
  - Descubrimientos: solo `getCachedPublicInsights()` (catálogo público ya
    cacheado; no se genera catálogo ni se consultan agregados). Si no hay caché
    se muestra el estado vacío existente.
  - Informe cerrado: lectura directa de la caché Redis de informes sellados
    (`reports:monthly:v2:sealed:*`) o del snapshot L2
    (`MonthlyReportSnapshot`) por mes, en paralelo con los descubrimientos.
    Solo se envía al cliente el resumen compacto. Si no hay caché/snapshot se
    conserva la funcionalidad con un único ensamblado de servidor del último mes
    cerrado, nunca a través del índice de informes ni con una segunda llamada
    secuencial de detalle.
  - El resultado compacto se cachea con `withCache` 5 min por ciudad/mes; los
    estados de error no se cachean (`uncached`).
- **Estados de carga**: descubrimientos, informe cerrado y exportaciones
  muestran `role="status"`/`aria-busy` mientras llega el briefing; el resto de
  la página no espera para pintar.

### Medición local (copia temporal, solo `/prensa`)

Se construyó una copia temporal del árbol en `/tmp/opencode/press-perf-opt-src`
sin tocar `dist` del repositorio, con build de producción y servidor temporal
en `127.0.0.1:3142`. Se usó una PGlite en memoria propia con migraciones y
`scripts/seed-qa-db.ts` (datos QA sintéticos, 3 estaciones, sin Redis y sin
informes/insights sembrados) y la misma auditoría de Chromium
(`/tmp/opencode/audit-interiors.mjs --routes /prensa --widths
360,390,768,1440,1920 --themes light,dark --workers 1`), bloqueando tráfico
externo.

Resultados de la copia optimizada (10 capturas, mediana):

| Métrica | Antes (QA) | Copia local optimizada |
| --- | ---: | ---: |
| TTFB | 769 ms | **12,8 ms** (rango 7,6–58,1 ms) |
| LCP | 1408 ms | **442 ms** (rango 168–1208 ms) |
| HTML SSR (`/prensa`) | ~208 KB | **~50 KB** |
| Errores de página/consola/HTTP | 0 | **0** |

Comprobación funcional en la misma copia: tras hidratar, las secciones de
cifras, acontecimientos, rankings, descubrimientos, informe y descargas
aparecen sin dejar estados de carga; la petición de briefing compacto respondió
en ~0,64 s y el archivo en ~1,15 s en la PGlite fresca con red externa del
calendario. No se realizó build en el repositorio principal ni commit.

Límites: la medición es de laboratorio local con PGlite en memoria y datos
sintéticos, no de producción ni de campo; la primera petición tras arrancar el
servidor temporal tuvo un pico de arranque/lazy chunk (TTFB ~2,5 s) fuera de
la mediana; no se levantó Redis. El informe cerrado en un entorno sin caché ni
snapshot recurre al ensamblado único de servidor descrito; en producción la
ruta normal es la caché/snapshot sellado. Los servidores y la PGlite temporales
de la medición se detuvieron al terminar.
