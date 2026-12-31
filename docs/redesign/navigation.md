# Rediseño de navegación pública

Fecha: 2026-12-31
Alcance: `Header`, `Footer`, `src/lib/public-navigation.ts`, etiquetas de `src/lib/i18n/messages/nav.ts`, búsqueda global (a través de `PUBLIC_SEARCHABLE_PAGE_ITEMS`) y tests de navegación.
No se renombran URLs, no se toca `src/lib/routes.ts` ni se modifican páginas de producto.

## 1. Grupos y asignación

La navegación pública se organiza en cuatro grupos de intención. Los enlaces usan siempre helpers de `appRoutes` y las etiquetas se resuelven con `nav.item.<id>` / `nav.group.<id>`.

### Moverme
| Item | Ruta | ID | CTA analítico | Visibilidad |
|---|---|---|---|---|
| Mapa | `/dashboard` | `map` | `network` | Siempre |
| Estaciones | `/estadisticas/estaciones` | `stats-estaciones` | `stats_estaciones` | Siempre |
| Destinos | `/destinos` | `destinations` | `destinations` | Solo `isGrowthCity()` (Zaragoza) |
| Planificar | `/planificar` | `planner` | `planner` | Siempre |
| BiciRadar | `/biciradar` | `biciradar` | `biciradar` | `features.biciradarPromo` |

### Explorar
| Item | Ruta | ID | CTA analítico | Visibilidad |
|---|---|---|---|---|
| Barrios | `/estadisticas/barrios` | `barrios` | `barrios` | `instance.districts` |
| Horarios | `/estadisticas/horarios` | `horarios` | `horarios` | Siempre |
| Evolución | `/estadisticas/evolucion` | `stats-evolucion` | `stats_evolucion` | Siempre |
| Descubrimientos | `/descubre` | `insights` | `insights` | Siempre |
| Acontecimientos | `/eventos` | `events` | `events` | Solo `isGrowthCity()` (Zaragoza) |

### Analizar
| Item | Ruta | ID | CTA analítico | Notas |
|---|---|---|---|---|
| Informes | `/informes` | `reports` | `analysis_reports` | Antes «Análisis e informes» |
| Comparador | `/comparar` | `compare` | `compare` | Etiqueta en español «Comparador» |
| Redistribución | `/estadisticas/redistribucion` | `redistribucion` | `redistribucion_landing` | Landing pública; el análisis completo sigue en `/dashboard/redistribucion` y se enlaza desde la landing |
| Estado | `/estado` | `status` | `status` | Nuevo acceso en los grupos |
| Actividad | `/estadisticas/viajes` | `actividad` | `viajes` | Se conserva la URL y el `ctaId` histórico `viajes` |

### Datos abiertos
| Item | Ruta | ID | CTA analítico | Visibilidad |
|---|---|---|---|---|
| API | `/developers` | `data` | `data_api` | Siempre |
| Metodología | `/metodologia` | `methodology` | `methodology` | Siempre |
| Prensa | `/prensa` | `prensa` | `prensa` | Siempre; sale de la fila legal |
| Sobre | `/about` | `about` | `about` | Siempre |
| Contacto | `/contacto` | `contacto` | `contacto` | Siempre; sale de la fila legal |
| Conector MCP | `/mcp` | `mcp` | `mcp` | Condicional: `features.mcp` |

### Hubs y legal
- Hubs fuera de los grupos: **Estadísticas** (`/estadisticas`, id `stats`) y **Explorar** (`/explorar`, id `explore`). Se muestran en el pie y se incluyen en `PUBLIC_SEARCHABLE_PAGE_ITEMS` para el buscador global; no van en la cabecera.
- Fila legal del pie: Preguntas frecuentes (`/preguntas-frecuentes`), Privacidad (`/privacidad`) y Aviso legal (`/aviso-legal`). Las preferencias de cookies se siguen renderizando cuando hay PostHog configurado.

## 2. Redistribución: landing y herramienta

- `/estadisticas/redistribucion` es la **landing pública indexable**: resumen cacheado con `getRebalancingAvailabilitySummary(15)`, tres escalares, explicación de grupos de clasificación y CTAs. Su CTA «Ver el análisis completo» lleva a `/dashboard/redistribucion`. Es la que enlazan los grupos y el pie.
- `/dashboard/redistribucion` es la **herramienta interactiva** (`noindex, nofollow`): loader de barrios, consulta a `/api/rebalancing-report?view=compact`, pestañas, filtros, ventanas y exportación CSV. Se conserva dentro de la navegación interna del dashboard y como CTA de la landing.
- `resolveRouteKeyFromPathname` mantiene claves distintas: `estadisticas_redistribucion` (fallback normalizado) para la landing y `dashboard_redistribucion` para la herramienta. La atribución de clics del menú público corresponde a la landing.

## 3. Header y comportamiento accesible

- Escritorio (`md+`): cuatro botones de grupo con desplegable propio. Cada botón expone `aria-expanded`, `aria-controls`, `aria-haspopup` y el panel tiene `role="group"` con el nombre traducido del grupo.
- Solo hay un desplegable abierto a la vez. Se cierra al pulsar fuera, con `Escape` o al elegir un destino.
- Enlace activo: se calcula sobre el pathname normalizado (sin prefijo `/en` ni barra final) con coincidencia exacta o por prefijo de sección; el enlace activo recibe `aria-current="page"` y estilo destacado.
- Móvil (`< md`): el botón hamburguesa conserva sus contratos (`aria-expanded`, `aria-controls="mobile-nav-panel"`, iconos ☰/✕ y objetivo 44×44). El panel muestra los cuatro grupos con títulos y enlaces en una columna (dos columnas desde 420 px), con scroll vertical (`max-h-[calc(100dvh-3.75rem)] overflow-y-auto`) para no desbordar en 320/390 px. Los enlaces tienen `min-h-11`, `aria-current` cuando aplica y cierran el panel al pulsarse. `Escape` cierra el panel.
- El botón de menú, el selector de idioma, la búsqueda, el tema y la sesión permanecen en la barra superior sin añadir controles nuevos.
- El pie usa cuatro secciones con título traducido, fila de hubs y fila legal; en móvil se apilan en dos columnas.

## 4. Multiciudad y visibilidad

- La visibilidad se centraliza en `isPublicNavItemVisible` y `getVisiblePublicNavGroups`; Header y Footer consumen el mismo resultado para evitar divergencias.
- Reglas:
  - `Destinos` y `Acontecimientos`: se construyen solo con `isGrowthCity()` (Zaragoza).
  - `Barrios`: visible solo si `instance.districts` está definido.
  - `BiciRadar`: `features.biciradarPromo`.
  - `MCP`: `features.mcp`.
- Si un grupo queda vacío tras el filtrado, no se renderiza.
- No se usan prefijos de ciudad ni `CITY_SEGMENTS` en la navegación: las redirecciones de ciudad existentes siguen resolviendo a las mismas URLs canónicas.
- Se mantienen exports de compatibilidad (`PUBLIC_NAV_ITEMS`, `FOOTER_NAV_GROUPS`, `PUBLIC_STATS_NAV_ITEMS`) para consumidores previos y tests de aislamiento multiciudad.

## 5. i18n

- Se añadieron las claves de grupo `nav.group.moving`, `nav.group.explore`, `nav.group.analyze` y `nav.group.openData` en español e inglés.
- Etiquetas actualizadas: `nav.item.map`, `nav.item.reports`, `nav.item.status`, `nav.item.actividad`, `nav.item.planner` («Planificar»), `nav.item.data` («API»), `nav.item.compare` («Comparador»), `nav.item.explore` («Explorar»).
- Se mantienen claves históricas no usadas por la nueva navegación (`nav.item.network`, `nav.item.analysis`, `nav.item.viajes`, `nav.item.redistribucion-landing`) para no romper fallback/tests existentes.
- Las rutas sin versión inglesa siguen apuntando a su URL española desde páginas `/en`, según `TRANSLATED_ROUTE_PATTERNS`; las etiquetas de los grupos sí se traducen siempre.

## 6. Analítica

- No se añadieron eventos nuevos: se mantiene `cta_click` en Header/Footer con `cta_id` y `destination` estables.
- `source` de escritorio: `header_moving`, `header_explore`, `header_analyze`, `header_open_data`; móvil conserva `header_mobile`; pie conserva `footer`.
- Se preservaron los `ctaId` históricos cuando el destino no cambió (`network`, `analysis_reports`, `data_api`, `planner`, `stats_estaciones`, etc.). Los nuevos accesos usan `status`; Actividad conserva `viajes`; Redistribución usa `redistribucion_landing` para distinguir la landing de la herramienta.

## 7. Pruebas y documentación

- Tests de navegación actualizados: `tests/public-navigation-coherence.test.ts`, `tests/components/header-mobile.test.tsx`, `tests/i18n-navigation.test.tsx`, partes de navegación de `tests/public-ux-regressions.test.ts` y `tests/e2e/public-navigation.spec.ts`.
- Se mantienen sin cambios los tests de aislamiento multiciudad, migas, sitemap, contratos de rutas y páginas de producto.
- Verificación ejecutada: suite de tests de navegación, aislamiento de ciudad, búsqueda global, migas e i18n; lint dirigido a los archivos modificados.
