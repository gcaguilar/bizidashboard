# Entrega 7 · Metodología (`/metodologia`)

Fecha: 2026-12-31. Ámbito: ruta `/metodologia`, componentes exclusivos de
`src/app/metodologia/_components/`, prueba propia y esta documentación. Sin
commits ni despliegue. Las rutas `es`/`en`, el `head` SEO, el `loader` SSR y el
JSON-LD no cambian de contrato.

## 1. Auditoría previa

### Página `/metodologia`

- La cabecera estaba construida a mano con las clases del H1 duplicadas de
  otras interiores y no usaba `InteriorHeader`; las migas sí pasaban por
  `SiteBreadcrumbs` dentro del hero.
- No había navegación interna por secciones ni enlaces permanentes por métrica:
  las tarjetas solo exponían `data-metric-id`, por lo que no se podía enlazar
  una definición concreta con `#ancla`.
- El bloque de métricas (`MetricRegistrySection`) mostraba las 17 fichas del
  registro central como tarjetas planas con todo el detalle técnico siempre
  abierto. Faltaba una explicación en lenguaje llano y un desplegable para el
  detalle técnico, sin perder definiciones oficiales, fórmula, fuente, ventana,
  cobertura ni límites.
- No existía buscador de métricas: `PublicSearchForm` busca estaciones, barrios
  y contenido público, no fichas de método.
- No se usaba `RelatedContent` al final de la página; solo había CTAs a API y
  estado en el hero.
- El copy de la página vivía en el diccionario global `methodology.*` y el copy
  del registro en una constante local del componente. La versión inglesa y los
  datos multi-ciudad ya estaban soportados por `useT()`, `getCityName()` y los
  textos con `{city}`.

### Fichas del registro (17 métricas)

- Fuente única: `src/lib/metric-registry.ts` (`METRIC_IDS` y
  `getMetricRegistry(locale)`), reutilizada por rankings, informes,
  comparativas y descubrimientos.
- Cada ficha ya ofrecía `id`, `name`, `category`, `evidenceLabel`, `unit`,
  `formula`, `source`, `window`, `coverage.formattedThresholds`,
  `coverage.notes` y `limitations` en `es` y `en`.
- Los estados de cobertura (`complete`, `partial`, `insufficient`,
  `provisional`, `no_data`) y el vocabulario de producto se mostraban en
  secciones separadas sin anclas propias.
- La terminología oficial se mantiene: índice de actividad ≠ viajes, estimación
  ≠ recuento oficial, y ausencia de muestras ≠ cero.

## 2. Cambios realizados

### Módulo propio de contenido y copy

`src/app/metodologia/_components/methodology-copy.ts` concentra:

- `METHODOLOGY_ANCHORS`, `metricAnchorId()` y `coverageStateAnchorId()` para
  anclas permanentes e independientes del idioma.
- `SIMPLE_METRIC_EXPLANATIONS`: explicación sencilla `es`/`en` para las 17
  métricas, tipada como `Record<MetricId, ...>`.
- `getMethodologyCopy(locale)`: navegación, buscador, detalle técnico y texto
  de relacionados en ambos idiomas.
- `getMethodologyRelatedLinks(locale)`: cuatro enlaces relacionados construidos
  con `appRoutes` (`/estadisticas/estaciones`, `/estadisticas/barrios`,
  `/informes`, `/estado`).

No se modifican las definiciones oficiales ni `metric-registry.ts`.

### Página

- `src/app/metodologia.tsx` usa `InteriorHeader` (un único H1, migas, meta,
  acciones y descripción) y `RelatedContent` al final.
- Se añade `MethodologySectionNav` con enlaces internos a las secciones de la
  página y `scroll-mt-28` para compensar la cabecera sticky.
- Se conservan el `loader` SSR, `head` con canonical/hreflang, JSON-LD
  localizado, `PublicPageViewTracker`, CTAs rastreados, FAQ y `PublicSearchForm`.

### Buscador de métricas y detalle desplegable

- `MetricRegistrySection` es un componente cliente que renderiza las 17 fichas
  en el HTML inicial (SSR) y solo filtra en cliente; no añade cargas ni
  peticiones.
- Búsqueda sin distinguir mayúsculas ni acentos, por varios términos, sobre
  nombre, id, tipo de dato, categoría, unidad, fórmula, fuente, ventana,
  cobertura, límites y explicación sencilla.
- Contador accesible `role="status"` (`aria-live="polite"`), estado sin
  resultados con copy localizado y botón para limpiar que devuelve el foco al
  campo.
- Teclado: `/` enfoca el buscador (salvo que se esté escribiendo en un control
  editable), `Esc` limpia la consulta, botón de limpiar con foco gestionado y
  `aria-keyshortcuts`, `aria-describedby` y `aria-controls`.
- Cada ficha muestra la explicación sencilla y un `<details>` nativo con
  `Detalle técnico`: tipo de dato/categoría visibles, unidad, fórmula, fuente,
  ventana, cobertura explícita (umbrales + notas) y límites de interpretación.
- Enlace permanente `#` por métrica con etiqueta accesible y `title`.
- Sin colores literales nuevos: se usan tokens semánticos (`--foreground`,
  `--muted`, `--border`, `--card`, `--secondary`, `--primary`) y utilidades
  `.ui-*` existentes, por lo que el tema oscuro y el claro se heredan.

### Anclas permanentes

| Ancla | Contenido |
|---|---|
| `#tipos-datos` | Tarjetas de fuente, cobertura, cadencia y versiones |
| `#fuente-datos` | Bloque de origen de los datos |
| `#registro-metricas` | Contenedor del registro de métricas |
| `#estados-cobertura` | Leyenda de estados de cobertura |
| `#estado-complete`, `#estado-partial`, `#estado-insufficient`, `#estado-provisional`, `#estado-no_data` | Cada estado de cobertura |
| `#vocabulario` | Vocabulario de producto y unidades |
| `#fichas-metricas` | Buscador y fichas de método |
| `#metrica-<MetricId>` | Cada una de las 17 fichas (p. ej. `#metrica-activity_index_total`) |
| `#preguntas-frecuentes` | FAQ visible |

Ejemplo: `/metodologia#metrica-network_balance_index` y
`/en/metodologia#metrica-network_balance_index` apuntan a la misma ficha con
los ids estables del registro.

## 3. Pruebas

Comandos ejecutados (sin build global):

```bash
bunx vitest run tests/methodology-redesign.test.tsx \
  tests/metric-registry-methodology.test.tsx \
  tests/i18n-methodology.test.ts \
  tests/i18n-methodology-data.test.ts
bunx vitest run tests/interior-layout.test.tsx \
  tests/metric-registry.test.ts tests/tracked-link.test.tsx
bunx oxlint src/app/metodologia.tsx \
  src/app/metodologia/_components/MetricRegistrySection.tsx \
  src/app/metodologia/_components/MethodologySectionNav.tsx \
  src/app/metodologia/_components/methodology-copy.ts \
  tests/methodology-redesign.test.tsx
```

Resultados:

- 22 pruebas propias y de metodología superadas (10 nuevas en
  `tests/methodology-redesign.test.tsx` + 12 existentes de contrato/i18n).
- 26 pruebas de interior/registro/enlaces superadas.
- `oxlint` sin avisos en los archivos tocados.
- `tsc --noEmit`: sin errores en `src/app/metodologia*` ni en
  `tests/methodology-redesign.test.tsx`; el repositorio mantiene errores
  previos ajenos en `src/app/estadisticas/estaciones/**` (no tocados).
- No se ha ejecutado build global ni capturas de navegador en esta entrega.

La prueba propia cubre: cobertura de explicaciones para los 17 ids, paridad
`es`/`en` y cuatro enlaces relacionados; anclas de sección, cobertura y
métricas en el HTML SSR; presencia de `<details>` con fórmula, fuente y
cobertura oficiales; búsqueda sin acentos por varios términos, contador, estado
vacío, atajo `/`, `Esc`, botón de limpiar y foco; y localización inglesa.
