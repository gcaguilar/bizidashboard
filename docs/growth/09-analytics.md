# Analítica y medición

## 1. Situación inicial

DatosBizi ya dispone de un sistema de analítica privacy-first sobre PostHog Cloud EU:

- Consentimiento explícito obligatorio antes de cargar el SDK (`docs/POSTHOG.md`).
- Catálogo central de 45 eventos en `src/lib/analytics/events.ts`, con propiedades
  permitidas y saneado final (`sanitizeAnalyticsPayload`).
- Sin perfiles de persona, sin grabación de sesiones, sin texto libre ni IDs de estación o
  barrio en propiedades personalizadas.
- Documentación existente: `docs/analytics/README.md`, `event-dictionary.md`,
  `dashboards.md`, `instrumentation-map.md`, `privacy-audit.md`, `maintenance.md`.
- Cobertura actual: búsqueda, navegación, filtros, selección de entidad, exportaciones,
  compartir/copiar, feedback, flujos de API y observatorio.

## 2. Decisión para las nuevas superficies

Las nuevas páginas de destinos, descubrimientos y acontecimientos se instrumentan con los
eventos y builders existentes, sin ampliar el catálogo ni relajar la privacidad:

| Superficie | Vista | Interacción | Compartir | Navegación a entidad |
|---|---|---|---|---|
| `/destinos` y detalle | `page_type=destination_hub/destination_detail`, `route_key=destinations/destination_detail` | Enlaces a estaciones | `ShareButton` | `TrackedLink` |
| `/descubre` y detalle | `page_type=insight_index/insight_detail`, `route_key=insights/insight_detail` | Filtros y entidades | `ShareButton` | `TrackedLink` |
| `/eventos` y detalle | `page_type=events_index/events_year/event_detail`, `route_key=events/events_year/event_detail` | Calendario | `ShareButton` | `TrackedLink` |

No se añaden propiedades con IDs, slugs, fechas ni texto de búsqueda. Los `route_key` y
`page_type` son tokens cortos permitidos por el sanitizador (`resolveRouteKeyFromPathname`
y valores constantes de cada página).

## 3. Indicadores de crecimiento

La medición se apoya en los eventos existentes y en los datos de PostHog/Google Search
Console:

- Visibilidad/CTR orgánico: Search Console, no requiere evento nuevo.
- Búsquedas sin resultados: `search_no_results` y `search_results_view`.
- Descubrimiento de secciones nuevas: `public_page_view` filtrado por `page_type`.
- Navegación entre secciones: `navigation_click` (`source`/`destination`).
- Compartir: `share_action` y `copy_action`.
- Descargas: `export_click`, `export_success`, `export_error`.
- Handoff a BiciRadar: `biciradar_handoff_clicked`.
- Favoritos: `entity_favorite_add`/`entity_favorite_remove`.
- Preguntas frecuentes y metodología: `public_page_view` + enlaces salientes.

Las comparativas se harán sobre ventanas equivalentes de 28 días cuando exista línea base
suficiente; no se sacarán conclusiones de crecimiento sin periodo de referencia.

## 4. Limitaciones

- No se ha lanzado tráfico nuevo en producción; no hay línea base de las páginas nuevas
  hasta su despliegue y primeras semanas de datos.
- Las métricas de Core Web Vitals se registran ya vía `$web_vitals` (PostHog); las cifras de
  laboratorio (`qa:vitals`) deben distinguirse de las de usuarios reales.
- Los dashboards de PostHog para las nuevas `page_type` se pueden crear con filtros sobre
  `public_page_view` sin necesidad de código adicional.

## 5. Archivos relacionados

- `src/lib/analytics/events.ts` (resolución de rutas)
- `docs/analytics/*`
- `src/app/_components/PublicPageViewTracker.tsx`
- `src/app/_components/ShareButton.tsx`
- `src/app/_components/TrackedLink.tsx`
