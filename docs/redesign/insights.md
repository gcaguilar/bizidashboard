# Entrega 4 · Fase 8 · Descubrimientos

Fecha: 2026-12-31. Referencia: `fc39ac73` + estado de interiores de la entrega
1. Alcance: `/descubre` y `/descubre/:year/:month/:slug`, componentes exclusivos
de esas páginas, diccionario propio de insights y pruebas propias. Sin commits,
sin compilación global y sin tocar portada, rutas públicas, `src/lib/insights/catalog.ts`
ni reglas del catálogo compartido.

## Auditoría de partida

- **Índice** (`src/app/descubre/index.tsx`): solo filtraba por `?tipo=`, el
  destacado también aparecía en el listado agrupado por tipo (duplicado),
  `featured` se repetía y no había filtro por categoría ni por periodo. El copy
  explicaba la página con términos internos («deterministas», «agregados»,
  «no se indexan», «puerta de calidad»).
- **Ficha** (`src/app/descubre.$year.$month.$slug.tsx`): `<header>` propio,
  resumen repetido en cabecera e interpretación, cobertura repetida en tarjetas
  y metodología, gráfico SVG sin tabla alternativa y sin explicar qué periodo y
  qué denominador corresponden a cada cifra (especialmente meses de 31 vs 30
  días). Los enlaces relacionados estaban repartidos en secciones propias.
- **Datos** (`docs/redesign/data-contracts.md`): cada `Insight` ya trae
  `periodStart/periodEnd`, `comparisonStart/comparisonEnd`, `coverage`
  (`coveredDays`, `expectedDays`, `sampleCount`), `variation`, `baselineValue`,
  `chart` y `related[]`. No se cambió ninguna fórmula ni el catálogo; la UI
  solo muestra y explica esos campos. El motor de descubrimientos ya normaliza
  periodos equivalentes y los meses en curso; el problema de 31 vs 30 estaba en
  cómo se presentaba la cifra, no en el cálculo de insights.
- **Diseño** (`docs/redesign/design-system.md`): se adoptan `InteriorHeader`,
  `RelatedContent`, `DataStateNotice`, tokens semánticos (`--foreground`,
  `--muted`, `--primary`, `--border`, `--secondary`), foco visible y
  alternativas textuales para gráficos.

## Cambios realizados

### Índice `/descubre`

- `InteriorHeader` con migas, título, introducción ciudadana, periodo,
  actualización y acciones (informes, metodología, estado). Se conserva el
  único H1 y el JSON-LD `CollectionPage`/`ItemList`.
- **Destacado sin duplicar**: se elige un destacado (preferentemente el
  `featured` del catálogo si sigue visible) y se excluye del listado por `id` y
  `slug`. El listado se ordena con `orderDiverseInsightList` para alternar
  tipos y entidades cuando hay alternativa, además de deduplicar por `id`/`slug`.
- **Filtros** en URL, compartibles y sin perder el filtro heredado `tipo`:
  - `tipo` (`?tipo=`) se conserva con los mismos enlaces y `aria-current`.
  - `categoria` (`?categoria=estaciones|barrios|red|calendario`) agrupa los
    tipos en categorías ciudadanas con recuento.
  - `periodo` (`?periodo=YYYY-MM`) filtra por el mes de `periodStart` y se
    alimenta de los periodos presentes en el catálogo público.
  - Los enlaces combinan filtros activos, `Todos` vuelve a `/descubre` y las
    vistas filtradas siguen siendo `noindex, follow` con canonical `/descubre`.
- **Estados**: se mantienen los estados degradado, vacío y filtro sin
  resultados con sus textos localizados, `role="status"` y enlaces de
  recuperación. Los textos evitan «indexar», «determinista», «agregado» y
  «puerta de calidad».
- **Gráficos**: cada tarjeta y el destacado muestran un SVG solo cuando
  `sanitizeInsightChart` encuentra al menos dos puntos reales con etiqueta y
  valor finito. El SVG usa variables del tema e incluye tabla de valores en un
  `<details>`; con 0 o 1 puntos no se pinta nada.
- `RelatedContent` al pie con enlaces reales a estadísticas, metodología,
  informes y estado.

### Ficha `/descubre/:year/:month/:slug`

- `InteriorHeader` con migas, título, resumen una sola vez, chips de tipo,
  entidad, periodo y cobertura, y acciones para compartir y volver al índice.
- **Sin repeticiones editoriales**: el resumen queda en la cabecera; la
  interpretación solo en su sección; la metodología solo en la suya; el resumen
  de cobertura aparece una vez. El JSON-LD usa la descripción del tipo de
  hallazgo en lugar de duplicar el resumen visible.
- **31 vs 30 días y denominador**: cada tarjeta identifica el periodo de su
  cifra. La tarjeta de variación indica que el denominador es el valor de
  referencia; la de referencia muestra su periodo y sus días; la de periodo
  indica cuántos días cubre la cifra principal (`expectedDays`/`coveredDays`) y
  cuántos la referencia, explicando que no se comparan totales brutos de meses
  de 31 y 30 días sino medias por día con datos o los mismos días. Si no hay
  referencia equivalente se dice explícitamente y no se inventa variación.
- **Contexto, límites y fuentes**: secciones propias para contexto de red,
  límites (no causalidad, estimaciones y no viajes oficiales, días sin datos no
  son cero, cobertura provisional) y fuentes enlazadas al informe mensual, la
  metodología, el estado y las estadísticas. Los enlaces de entidad, evento,
  informe y descubrimientos relacionados pasan por `RelatedContent` y solo se
  emiten si la ruta es real y válida; nunca se genera un `href` vacío.
- **Gráfico accesible**: sigue siendo SVG propio sin librerías pesadas, ahora
  con `<desc>`, tabla de valores alternativa y ocultando el bloque si no hay
  datos reales suficientes. Usa tokens del tema para claro/oscuro.
- Se conservan la URL canónica, OG dinámica, JSON-LD `Article`, `robots` según
  `indexable`, 404/503 diferenciados, `DataStateNotice`, `ShareButton`,
  `PublicPageViewTracker`, i18n es/en y el idioma de cada instancia.

### Textos propios (`src/lib/insights/ui-copy.ts`)

- Se mantiene el diccionario de insights fuera del registro global de mensajes.
- Nuevos textos es/en para categorías, periodos, listado diverso, límites,
  fuentes, explicación de periodos/denominador, tabla de gráficos y cobertura
  ciudadana (`formatInsightCoverageCitizen`, que conserva días y mediciones del
  modelo). Paridad de claves y marcadores comprobada por las pruebas i18n.

## Pruebas

Comandos ejecutados (sin build global):

```bash
bunx vitest run tests/insights-redesign.test.tsx
bunx vitest run tests/i18n-insights.test.ts tests/i18n-insights-routes.test.ts tests/i18n-insights-server.test.ts tests/interior-layout.test.tsx
bunx vitest run tests/insights-publication.test.ts tests/insights-archive-retrieval.test.ts tests/data-state-surfaces.test.ts
bunx vitest run tests/no-hardcoded-routes.test.ts tests/growth-route-privacy.test.ts tests/growth-route-integration-contract.test.ts
bunx oxlint src/app/descubre src/app/descubre.$year.$month.$slug.tsx src/lib/insights/ui-copy.ts tests/insights-redesign.test.tsx
bunx tsc --noEmit --pretty false
```

Resultado: pruebas propias 18/18, pruebas i18n/interiores/insights/rutas
existentes en verde y lint de los archivos tocados sin avisos. `tsc --noEmit`
no reporta errores en los archivos de esta entrega; en el árbol compartido de
trabajo aparecen errores ajenos de otras entregas en curso
(`src/app/developers.tsx`, `tests/district-redesign.test.tsx` y
`src/lib/global-search.ts`).

Limitaciones de la comprobación: no se dispuso de PostgreSQL de producción ni
se ejecutó Playwright/navegador en esta fase; la validación es estática, de
modelo puro y de render SSR con fixtures. No se tocaron datos, migraciones,
cachés ni el catálogo compartido.
