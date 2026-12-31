# Destinos · Entrega 3 (fase 7 acotada a `/destinos` y fichas)

Referencia de partida: `fc39ac73`. Trabajo sobre `main` **sin commits**, sin build
global y sin tocar planificador, portada, `src/styles.css`, el registro común de
i18n ni `docs/redesign/design-system.md`.

## 1. Auditoría previa del original `fc39ac73`

Se auditó primero el estado original antes de editar:

- Rutas: `src/app/destinos/index.tsx` (451 líneas) y
  `src/app/destinos/$slug.tsx` (1.126 líneas), con
  `_components/destination-data-state.ts`.
- Catálogo: 5 destinos publicados en `src/lib/destinations.ts`
  (`estacion-delicias`, `campus-san-francisco`, `hospital-miguel-servet`,
  `plaza-del-pilar`, `parque-grande`), sin alias históricos y con `isGrowthCity()`
  como puerta de ciudad.
- Índice: listado plano de tarjetas con chip de categoría/barrio, resumen de la
  estación más cercana y enlace a la ficha. **No** tenía buscador ni filtros por
  categoría. La disponibilidad agregada ya se mostraba y se ocultaba en estados
  `stale`/`error`/sin estaciones.
- Ficha: disponibilidad agregada, estación más cercana, hasta 3 alternativas
  ordenadas solo por distancia, comparación de estaciones, mejores franjas
  (bloques fijos de bicis y huecos), histórico de 90 días, mapa como enlace a
  OpenStreetMap + Biciradar, FAQ, `ShareButton` con URL canónica y “Otros
  destinos”.
- **No** existía selector llegar/salir: la prioridad siempre era distancia. No
  había riesgo histórico por estación a la hora actual. Las franjas horarias no
  cambiaban de prioridad. El enlace al planificador no existía.
- SEO/i18n ya estaban resueltos en módulo propio
  (`src/lib/i18n/destinations.ts` + `destinations-editorial.ts`), con canonical,
  hreflang, OG dinámica, JSON-LD, 308 a slug canónico y 404 real.
- Pruebas originales de destinos ejecutadas antes de tocar código:
  7 archivos / 59 pruebas superadas.

Los cambios sin commit que ya existían en el árbol (`InteriorHeader`,
`RelatedContent`, `docs/redesign`, etc.) se conservaron intactos y se usaron
como base compartida.

## 2. Implementación

Solo se modificaron archivos del dominio de destinos y sus pruebas propias:

- `src/app/destinos/_components/destination-explorer.tsx` (**exclusivo**):
  buscador accesible (`type="search"`, etiqueta, botón limpiar), filtros por
  categorías reales derivadas de los datos cargados (sin catálogo paralelo),
  contador `aria-live`, estado vacío con limpieza de filtros, tarjetas con
  disponibilidad explícita de bicis/huecos y enlaces a ficha y planificador.
  El HTML inicial mantiene todas las tarjetas publicadas para no alterar SEO.
- `src/app/destinos/_components/destination-mode-experience.tsx`
  (**exclusivo**): selector “Llegar / Salir” con `aria-pressed`; cambia la
  prioridad entre huecos libres y bicis disponibles; muestra mejor opción real
  (la estación más cercana que cumple la necesidad), alternativas reales dentro
  del radio, riesgo histórico a la hora actual, franjas horarias reordenadas
  según el modo, enlaces a ficha/OSM por estación, mapa embebido y enlace al
  planificador. Si ninguna estación cumple la necesidad, lo dice de forma
  explícita y usa la más cercana solo como referencia.
- `src/app/destinos/_components/destination-local-map.tsx` (**exclusivo**):
  adapta destino + mejor opción + alternativas reales al mapa SVG local ya
  existente (`StationLocalMap` de la ficha de estación), sin crear otro mapa ni
  añadir dependencias. La estrella del mapa es la mejor opción seleccionada y
  cambia con llegar/salir; el destino se dibuja como punto real “Destino: …” y
  las alternativas reales como puntos numerados con sus coordenadas. Se carga
  bajo demanda con `React.lazy` + `Suspense`, reserva altura
  (`min-h-[380px] sm:min-h-[500px]`) en el contenedor/fallback y mantiene la
  descripción accesible y la lista de puntos del componente reutilizado.
- `src/lib/destinations.ts`: helpers puros de filtrado/categorías, ranking
  llegar/salir, clasificación y agregación de riesgo por estación/hora,
  `destinationPlannerPath(slug)` (`?destino=slug`) y URL OSM por estación.
- `src/server-functions/destinations.ts`: añade `riskHour`, `stationRisks` y
  `districtHref` al payload de la ficha. Los riesgos usan los perfiles
  horarios ya cargados (30 días) y la hora local de la instancia
  (`getInstanceTimezone()`). `districtHref` se resuelve en el loader con el
  censo real de barrios publicados de la instancia (`getDistrictSeoRows()`),
  una sola llamada por ficha en paralelo con las estaciones (sin N+1); si el
  barrio declarado no está en el censo o el censo falla, devuelve `null`.
- `src/lib/destinations.ts`: `resolveDestinationDistrictHref` compara el slug
  declarado con el censo publicado normalizado; la UI conserva el chip de texto
  del barrio y solo omite el enlace «Ver barrio» cuando no hay correspondencia.
- `src/lib/i18n/destinations.ts`: claves nuevas en español e inglés dentro del
  módulo propio, sin tocar `src/lib/i18n/messages/index.ts`.
- `src/app/destinos/index.tsx`: usa `InteriorHeader`, conserva JSON-LD, estados
  de frescura, avisos, enlaces actuales y el bloque de guía; delega las
  tarjetas/buscador en `DestinationsExplorer`.
- `src/app/destinos/$slug.tsx`: usa `InteriorHeader` y `RelatedContent` para
  “Otros destinos”; conserva canonical/OG/JSON-LD/FAQ/ShareButton/mapa/
  histórico/comparación; añade enlace al planificador con `?destino=slug` en
  cabecera y en el plan, y sustituye la zona de mejor estación/alternativas y
  franjas por `DestinationModeExperience`.

### Capacidades y contratos preservados

- URLs públicas, slug canónico, redirecciones 308, 404, canonical, hreflang, OG,
  JSON-LD, FAQ y estados `stale`/`errores`/sin estaciones intactos.
- Catálogo sigue en **5 destinos**; no se añadieron destinos ni se tocó
  `DESTINATIONS`/editorial.
- Multiciudad: se mantiene el gate existente `isGrowthCity()` y los loaders
  siguen lanzando `notFound()` fuera de Zaragoza.
- `es`/`en`: todo el copy nuevo vive en `destinationMessages` (módulo de
  destinos); las pruebas de paridad de claves/placeholders pasan.
- Estilo: tokens semánticos (`--foreground`, `--muted`, `--border`,
  `--primary-soft`, etc.), clases `.ui-*`, foco visible, controles nativos
  accesibles y sin estilos globales nuevos. Compatible claro/oscuro.
- Portada, planificador, rutas, registro común de i18n y documentación de
  sistema de diseño sin cambios.

### Corrección QA de enlaces a barrios

Cierra el punto 2 de `docs/redesign/journeys.md`: en QA el snapshot de barrios
solo publicaba `centro` y `universidad`, pero la ficha de Plaza del Pilar
enlazaba `casco-historico` y la de Delicias `la-almozara`, ambos 404. Ahora el
loader de la ficha consulta una vez el censo publicado (`getDistrictSeoRows()`)
y solo devuelve `districtHref` si el `districtSlug` editorial existe en ese
censo. Si no existe (o el censo no está disponible), no se emite enlace; el
topónimo del barrio sigue visible como texto en la cabecera. No se tocaron
otras páginas ni se cambió el catálogo editorial.

## 3. Límites conocidos

- **Planificador sin modificar (por alcance)**: los enlaces emiten
  `/planificar?destino=<slug>` (también en inglés, porque `/planificar` no está
  traducida), pero `src/app/planificar.tsx` todavía no lee ese parámetro. El
  handoff queda preparado para la entrega 6/el propietario del planificador.
- **Mapa**: el mapa embebido es el esquema SVG ligero ya existente
  (`StationLocalMap`), no un mapa cartográfico interactivo: es aproximado, sin
  escala, sin arrastre/zoom y no usa MapLibre. Muestra el destino, la mejor
  opción seleccionada y hasta 3 alternativas del plan (la comparación inferior
  sigue listando todas las estaciones del radio). Las distancias del mapa se
  miden desde la mejor opción seleccionada y cambian con el modo. Los enlaces a
  OpenStreetMap por destino/estación y a Biciradar se conservan.
- **Riesgo**: es un agregado histórico de los perfiles horarios de 30 días a la
  hora local de carga, con mínimo 3 muestras por estación. No es una previsión
  de la disponibilidad al llegar y no se recalcula al pasar las horas sin
  recargar. Si falta muestra se muestra “sin datos horarios suficientes”.
- **Alternativas**: el panel de plan muestra como máximo 3 alternativas reales
  además de la mejor opción; la sección de comparación sigue listando todas las
  estaciones reales del radio.
- **Buscador/filtros**: estado de cliente sobre los 5 destinos cargados; no se
  persiste en la URL (se preserva la URL canónica) y no requiere red.
- **Pruebas de navegador**: no se ejecutó build global ni Playwright en esta
  entrega. La validación es de lógica pura, componentes (jsdom) y loader de
  servidor con mocks; las pruebas E2E existentes de destinos no se modificaron.

## 4. Pruebas ejecutadas

- Nuevas pruebas propias:
  - `tests/destinations-redesign.test.ts` (catálogo sin ampliar, búsqueda,
    categorías reales, ranking llegar/salir, umbrales de riesgo, riesgo por
    hora, enlaces a planificador y OSM, y modelo del mapa con coordenadas reales
    de destino y estaciones).
  - `tests/destinations-redesign-ui.test.tsx` (buscador/filtros/estado vacío,
    disponibilidad oculta sin datos, cambio de modo con mejor opción, riesgo,
    orden de franjas, enlaces, mapa cargado con altura reservada, lista
    accesible y selección del mapa coherente con llegar/salir).
  - `tests/destinations-redesign-server.test.ts` (cableado de `riskHour`,
    `stationRisks` y `districtHref` en el loader de ficha, una única llamada al
    censo de barrios publicado, omisión segura sin correspondencia y
    conservación del nombre del barrio).
- Regresión de destinos y aislamiento de ciudad:
  `tests/destinations.test.ts`, `destinations-freshness`,
  `destinations-integration`, `destinations-validation`,
  `growth-destinations-i18n`, `growth-destinations-i18n-server`,
  `growth-destinations-canonical`, `growth-city-isolation`.
- `oxlint` sobre los archivos de destinos y pruebas propias: sin avisos.
- `tsc --noEmit`: sin errores en los archivos de destinos; el árbol concurrente
  tiene errores ajenos en otros módulos que no se tocaron.
