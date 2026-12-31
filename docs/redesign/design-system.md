# Sistema de diseño de interiores

Entrega 1 · Fases 0 (auditoría) y 1 (base aditiva reutilizable). Referencia de
partida: `fc39ac73`. Esta fase **no modifica páginas, portada ni
`src/styles.css`**: solo añade primitivas de layout interior, su diccionario
i18n y estas reglas. No hay commits ni despliegue.

## Fase 0 · Auditoría

### Portada y composición actual

La portada (`src/app/index.tsx`) usa `PageShell` y compone secciones ya
compartidas: `HomeLiveSection` (hero con estado en vivo, búsqueda/filtros y
mapa diferido), `HomeStatusHero` (métricas y distribución), `FeaturedInsight`,
`HomeExploreSection`, `ActivityTrend`, `LatestMonthlyReport`, `OpenDataSection`
y `HomeFAQ`. Las evidencias de navegador de la portada están en
`docs/home-redesign/README.md` (capturas 390/768/1440, claro/oscuro,
interacción, contraste y CLS).

Hallazgos relevantes:

- La portada ya resuelve bien sus estados de carga, vacío, error y datos
  parciales con componentes reutilizables (`Skeleton`, `DataStateNotice`,
  `EmptyStateCard`, `role="status"`/`aria-busy`/`role="alert"`).
- La portada no debe ser la base de las interiores: sus piezas están acopladas
  a datos de home (`home-live-context`, queries específicas). Las interiores
  repiten patrones de cabecera, migas y relacionados por su cuenta.
- Los tamaños táctiles inferiores a 44 px y dos incidencias de cabecera
  compartida (tema desde modo auto y foco al abrir búsqueda) quedaron
  documentados como pendientes fuera del alcance de la portada.

### Componentes compartidos existentes

Reutilizar antes de crear:

- **Layout**: `src/components/layout/page-shell.tsx` (`PageShell`, `main` por
  defecto, ancho máximo 1280 px) y `page-header-card.tsx` (superficie sticky).
- **UI**: `button.tsx`, `card.tsx` (variantes `default`, `stat`, `panel`, `hero`,
  `section`, `metric` y alias antiguos), `badge.tsx`, `alert.tsx`,
  `breadcrumb.tsx`, `dialog.tsx`, `accordion.tsx`, `tooltip.tsx`, `popover.tsx`,
  `tabs.tsx`, `select.tsx`, `checkbox.tsx`, `input.tsx`, `command.tsx`,
  `table.tsx`, `scroll-area.tsx`, `progress.tsx`, `skeleton.tsx`,
  `empty-state-card.tsx`, `metric-card.tsx` (`MetricCard`/`MetricGrid`) y
  `station-status.tsx` (`StationStatusLabel`/`StationStatusBadge`).
- **Navegación y datos públicos**: `SiteBreadcrumbs.tsx` + `ui/breadcrumb.tsx`,
  `TrackedLink.tsx`, `TrackedAnchor.tsx`, `DataStateNotice.tsx`,
  `MetricEvidence.tsx`, `PublicPageLoading.tsx`, `PublicErrorPage.tsx`,
  `NotFoundPage.tsx`, `Header`, `Footer`, `LanguageSwitcher`.
- **Datos gráficos**: `ChartWrapper.tsx` y `MeasuredResponsiveContainer.tsx`
  (diferido/hidratación y medición), `ActivityTrend`/`ActivityTrendContent`
  (SVG accesible + tabla alternativa), `ReportCharts.tsx` (Recharts),
  `wrapped/charts.tsx` (SVG con paleta propia), `MapEngine`/`MapPanel`/
  `HomeMapSection`/`EvolutionMap` (MapLibre), `Progress`, `StationStatusLabel`,
  `ClassificationLegend`, `KpiCards`, `Table`, `Badge`, `MetricCard`.
- **Feedback y compartir**: `FeedbackCta.tsx` + `FeedbackDialog.tsx` (embudo
  Tally con eventos de analítica y consentimiento), `ShareButton.tsx` +
  `WhatsAppShareLink.tsx`, `ConsentBanner.tsx`, `StationFavoriteButton.tsx`.
  La configuración y URLs viven en `src/lib/feedback.ts`.
- **Tema**: tokens en `src/styles.css` (claro/oscuro) y utilidades `.ui-*`.
  `Card` ya mapea alias antiguos a variantes semánticas; las páginas nuevas
  deben usar las variantes semánticas y las utilidades `.ui-*`.

### Duplicados detectados (recuento en `src/app`, fecha de la entrega)

- `ui-page-hero` aparece 66 veces en 42 archivos; hay 50 archivos con `<h1>` y
  74 encabezados en total. La combinación exacta de clases del H1
  (`text-3xl font-black leading-tight ... md:text-4xl`) se repite en 29
  archivos. Es el principal candidato a `InteriorHeader`.
- `SiteBreadcrumbs` aparece en 39 archivos, a menudo envuelto a mano en
  `div className="mx-auto ... max-w-[1280px]"`; otras veces va dentro del hero
  (`biciradar`, `developers`, `planificar`). `InteriorHeader` unifica el patrón
  sin tocar aún las páginas existentes.
- Bloques de "relacionados" duplicados con variantes de marcado, tracking y
  límites: `SeoLandingPageComponent` (rutas relacionadas, máx. 4),
  `estadisticas/estaciones/$stationId` (alternativas), `eventos.$year.$slug`
  (eventos relacionados), `descubre.$year.$month.$slug` (entidades/insights) e
  `informes.$month` (meses cercanos). `RelatedContent` es la base común.
- Estados vacíos/errores con estilos inline en varias páginas y en
  `BarriosPage`/`DestinationsIndexPage` (avisos con borde de color de warning);
  conviene converger a `Alert`, `EmptyStateCard` y `DataStateNotice` en las
  entregas de página.
- Variantes de botón duplicadas entre `Button` y clases CSS globales
  (`ui-primary-button`, `ui-inline-action`, `ui-secondary-button`); las
  interiores pueden usar las utilidades existentes sin crear clases nuevas.

### Tokens y tema

- Usar siempre variables semánticas: `--background`, `--background-2`,
  `--foreground`, `--muted`, `--muted-foreground`, `--card`, `--secondary`,
  `--primary`, `--primary-soft`, `--primary-strong`, `--border`, `--ring`,
  `--success`, `--warning`, `--danger`, `--shadow-md`, `--shadow-lg`,
  `--radius-*`. Tailwind las expone como `bg-card`, `text-foreground`, etc., y
  el código existente usa sobre todo `text-[var(--foreground)]`.
- Superficies y utilidades canónicas: `ui-page-hero`, `ui-section-card`,
  `ui-metric-card`, `ui-surface-block(-interactive)`, `ui-chip`,
  `ui-primary-button`, `ui-secondary-button`, `ui-inline-action`,
  `ui-legend-item`, `stat-label`, `stat-value`.
- Excepciones documentadas de color literal (no tocar en fase 1): estilos de
  MapLibre en `MapEngine.tsx`/`EvolutionMap.tsx`, SVG de `wrapped/*`,
  `PressHistory.tsx` y `EvolutionClient.tsx`; algunos usan hex porque el motor
  de mapas o el SVG exportado no resuelve variables CSS. El límite es no añadir
  hex nuevos en componentes de layout interior.
- `dark` se aplica en `html`; las clases de opacidad y `color-mix` existentes
  mantienen contraste en ambos temas. No se edita CSS global en esta fase.

### Estados

- **Datos**: `DataState` (`loading`, `empty`, `no_coverage`, `insufficient`,
  `partial`, `provisional`, `stale`, `error`, `ok`) se resuelve en
  `src/lib/data-state.ts` y se presenta con `DataStateNotice` (rol `status`,
  `data-state`, badge, copy localizado es/en) o `MetricEvidence` (tipo de
  métrica, cobertura, ventana, limitación y estado). No convertir ausencia de
  datos en cero.
- **Carga**: `Skeleton`, `PublicPageLoading`, `ChartWrapper` (reserva altura
  con `aria-hidden`), `role="status"`/`aria-busy` en bloques de home.
- **Vacío**: `EmptyStateCard` y `WidgetEmptyState`; texto claro y acción
  opcional.
- **Error**: `Alert` (`role="alert"`), `PublicErrorPage` y `NotFoundPage`;
  botones de recuperación (`Ver estado`, `Volver al inicio`).
- **Interacción**: `focus-visible` global con `--ring`; `Button` con estados
  hover/disabled; `aria-pressed` en filtros/favoritos; `aria-expanded` y
  `aria-controls` en menús/diálogos; `aria-current="page"` en migas.

### Rutas, idioma y enlaces

- No cambiar rutas públicas ni contratos de API. Las rutas traducidas se
  declaran en `TRANSLATED_ROUTE_PATTERNS` (`src/lib/i18n/locales.ts`): home,
  metodología, estaciones (detalle), destinos (hub/detalle), barrios
  (hub/detalle), comparación de barrios, eventos (hub/año/detalle), informes
  (hub/mes), descubrimientos (hub/detalle), comparador y explorar. El resto
  siempre conserva la URL española.
- `useT()` devuelve `{ locale, t }` leyendo `publicHref` (que conserva `/en`)
  o `pathname`. Usar `localizePath`/`localizePathname` para enlaces internos;
  `localizedUrl` solo para URLs absolutas (SEO/JSON-LD). No enlazar `/en/...`
  en rutas no traducidas.
- Los enlaces internos deben pasar por `TrackedLink` (o `TrackedAnchor`) para
  emitir eventos permitidos por `src/lib/analytics/events.ts`. Las migas usan
  `SiteBreadcrumbs`, que ya inyecta `breadcrumb_click` y normaliza el `routeKey`.
- Identificadores de analítica: usar tokens estables (`destination` como
  `station_detail`, `report_archive`, etc.), nunca IDs o slugs de entidad.
- `appRoutes` (`src/lib/routes.ts`) es la fuente de rutas; no reescribir
  strings a mano en componentes nuevos.

## Fase 1 · Base aditiva para interiores

Carpeta: `src/components/layout/interior/` con barrel `index.ts`. No modifica
páginas, portada ni CSS global. Reutiliza `SiteBreadcrumbs`,
`Breadcrumb`, `TrackedLink`, utilidades `.ui-*` y tokens del tema.

### `InteriorHeader`

```ts
export type InteriorBreadcrumb = { label: string; href?: string };

export type InteriorHeaderProps = {
  title: string;
  description?: ReactNode;
  breadcrumbs?: InteriorBreadcrumb[];
  actions?: ReactNode;
  meta?: ReactNode;
};
```

- Renderiza `<header class="ui-page-hero">`.
- `title` se pinta siempre como **H1** (`text-3xl font-black ... md:text-4xl`,
  tokens de foreground); cada página debe tener un único H1.
- `description` es `ReactNode` y se muestra bajo el H1 en una superficie de
  texto `--muted` con tamaño responsive; acepta texto o nodos.
- `breadcrumbs` opcional: si hay elementos, se delega en `SiteBreadcrumbs`
  (rutas internas rastreadas; el último elemento se marca con
  `aria-current="page"`). Un `href` ausente se convierte en `null` para migas
  no enlazables.
- `meta` se coloca a la derecha del título (chips, fecha de observación,
  cadencia) y `actions` debajo en fila flexible. Ambos son slots; el
  componente no inventa copy ni traduce contenido de página.
- No incluye `eyebrow` prop: el copy de cada página se pasa ya localizado o
  como nodo en `description`/`meta`. Para añadir un antetítulo puede usarse
  `meta` o `description` sin romper la interfaz.

### `RelatedContent`

```ts
export type RelatedContentLink = {
  href: string;
  label: string;
  description?: string;
};

export type RelatedContentProps = {
  title?: string;
  links: RelatedContentLink[];
};
```

Comportamiento:

1. **Deduplica** por destino canónico: limpia espacios, retira prefijo de
   idioma (`/en`), barras finales y conserva query/hash para no unir destinos
   distintos. Se queda con la primera aparición (etiqueta/descripción).
2. **Excluye la ruta actual** comparando la ruta canónica sin query/hash de
   cada enlace interno con la de `useLocation()` (`publicHref` si existe,
   `pathname` si no). Así `/en/destinos/x`, `/destinos/x/` y
   `/destinos/x?z=1` se excluyen si la página actual es `/destinos/x`.
3. **Máximo 4 enlaces** visibles, aplicado después de deduplicar y excluir.
4. **Localización**: los enlaces internos pasan por `localizePath(href,
   locale)` con el `locale` de `useT()`; los externos (`https://`, `//`,
   `mailto:`, esquemas) quedan intactos.
5. **Rastreo**: cada enlace usa `TrackedLink` con `navigationEvent`:
   `source: 'related_content'`, `destination` = `resolveRouteKeyFromPathname`
   para internos (token estable, nunca el slug) o `'external'`,
   `module: 'related_content'` y `transitionKind` `within_public`/`external`.
   El clic emite `navigation_click` con `surface` y `routeKey` actuales.
6. **Título**: si no se pasa `title`, usa `t('interior.related.title')` desde
   `src/lib/i18n/messages/interior.ts`
   (`Contenido relacionado` / `Related content`). Si el título llega vacío o
   solo con espacios, aplica el valor por defecto.
7. **Accesibilidad y presentación**: `section.ui-section-card` con
   `aria-labelledby` a un H2 generado con `useId()`, lista `<ul>/<li>`, tarjetas
   con `ui-surface-block ui-surface-block-interactive`. Si tras filtrar no
   queda ningún enlace, devuelve `null` (no pinta sección vacía).

### Reglas para las siguientes entregas

- Adoptar `InteriorHeader` y `RelatedContent` página a página en las entregas
  2–7; no copiar su marcado ni sus clases.
- No añadir CSS global ni tokens nuevos sin actualizar `src/styles.css` en una
  entrega autorizada; usar los tokens y utilidades existentes.
- Mantener es/en: todo texto visible nuevo debe salir de un traductor de área o
  de las props ya localizadas; los componentes usan `useT()` cuando contienen
  copy propio.
- Mantener una sola fuente de verdad para migas (`createRootBreadcrumbs` +
  `navBreadcrumb` + `SiteBreadcrumbs`) y para URLs (`appRoutes`).
- Conservar los estados de datos explícitos y sus acciones de recuperación;
  no sustituirlos por textos genéricos.
- Los tests de componentes propios viven en `tests/interior-layout.test.tsx`;
  añadir casos de locales, estados y rutas al tocar estas primitivas.

## Componentes de datos gráficos, feedback y accesibilidad existentes

### Datos y gráficos

- **Series de actividad**: `ActivityTrend` (carga/error/estado vacío) y
  `ActivityTrendContent` (SVG con `role="img"`, `aria-label`, `title`/`desc`,
  leyenda textual y tabla de valores en `<details>` con caption oculto). Es el
  patrón de referencia para gráficos accesibles.
- **Informes**: `ReportCharts` usa Recharts dentro de `ChartWrapper` (espera de
  hidratación con esqueleto `aria-hidden`) y `MeasuredResponsiveContainer`.
  Los tooltips y ejes se formatean con `formatInteger`/`formatPercent` y el
  traductor de informes.
- **Mapas**: `MapEngine`, `MapPanel`, `HomeMapSection`, `EvolutionMap` usan
  MapLibre con carga diferida; `HomeMapSection` expone estado `role="status"`/
  `aria-busy`, errores `role="alert"` y texto alternativo del mapa. Los colores
  de marcadores de mapas son la excepción literal permitida.
- **Wrapped**: `wrapped/charts.tsx` y `wrapped/illustrations.tsx` usan SVG con
  `role="img"` y `aria-label`/`title`; su paleta es propia del modo experiencia
  y no debe mezclarse con tokens de interiores.
- **Métricas y tablas**: `MetricCard`/`MetricGrid`, `StationStatusLabel`/
  `StationStatusBadge` (icono + texto + color, nunca solo color),
  `ClassificationLegend`, `KpiCards`, `Table` (caption y cabeceras
  semánticas), `Progress` (`role="progressbar"` con valores ARIA) y
  `Badge`/`ui-chip` con `data-state`.
- **Regla**: todo gráfico necesita alternativa textual o tabla; no usar color
  como único canal de estado; indicar estados parciales/provisionales con
  `DataStateNotice`/`MetricEvidence` en lugar de ocultar la limitación.

### Feedback y compartición

- `FeedbackCta` abre `FeedbackDialog` (diálogo Base UI con foco gestionado),
  comprueba disponibilidad de la URL de Tally, emite `cta_click` y eventos de
  workflow y marca la visita al cerrar. Si no hay URL, el botón queda
  deshabilitado con `aria-disabled`.
- `FeedbackDialog` tiene fases `rating`, `thanks` y `details`, botones con
  iconos `aria-hidden`, `aria-haspopup="dialog"`/`aria-expanded` y embebe Tally
  con parámetros de origen; el consentimiento analítico sigue el seam de
  `src/lib/analytics`.
- `ShareButton` usa Web Share API con fallback `WhatsAppShareLink` + copiar
  enlace; `role="status"` anuncia el copiado. `WhatsAppShareLink` y
  `ReportExportBar` emiten sus eventos de compartición/exportación.
- `ConsentBanner` no carga analítica antes de la decisión, cierra con Escape y
  usa `useT()` para es/en.

### Accesibilidad

- Landmarks: `Header`, `main` de `PageShell` y `Footer`; cabeceras de página con
  un único H1 (en dashboard hay un H1 `sr-only` en `__root` y las vistas usan
  encabezados propios).
- Foco visible global con `outline: 2px solid var(--ring)` y `focus-visible`
  en componentes interactivos; diálogos/menús usan atributos ARIA y cierre con
  Escape.
- Iconos decorativos con `aria-hidden`; botones de icono con `aria-label`;
  estados con `aria-pressed`, `aria-expanded`, `aria-controls`, `aria-current`,
  `role="status"`/`aria-live` y `role="alert"`.
- Formularios con labels asociadas y validación anunciada; controles
  deshabilitados con `disabled`/`aria-disabled`.
- Objetivo táctil recomendado 44×44 px (la cabecera móvil ya lo cumple en el
  botón de menú; quedan controles pequeños heredados documentados en la
  auditoría de portada).
- Movimiento reducido: `WrappedExperience` y `EvolutionClient` respetan
  `prefers-reduced-motion`.
- No hay skip-link global en `__root`; se deja como mejora transversal fuera
  de esta fase aditiva.

### Límites de esta entrega

- No se han migrado páginas existentes ni se ha tocado la portada, rutas,
  `src/styles.css`, `src/app/__root.tsx` ni componentes compartidos previos.
- Solo se añade `src/lib/i18n/messages/interior.ts` y su registro en
  `messages/index.ts` para el título por defecto de `RelatedContent`.
- Las capturas y validaciones de navegador de interiores corresponden a las
  entregas 2–7; esta entrega se valida con tests propios, TypeScript y lint.
