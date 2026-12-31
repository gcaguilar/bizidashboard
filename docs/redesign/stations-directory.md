# Entrega 2 · Directorio de estaciones (`/estadisticas/estaciones`)

Fecha: 2026-12-31. Referencia auditada: `fc39ac73`. Alcance: directorio y
componentes exclusivos; sin ficha, sin archivos compartidos y sin commits.
No se ejecutaron builds globales.

## 1. Auditoría de `fc39ac73`

La ruta y sus componentes eran funcionales y ya eran SSR: el loader resolvía
las filas con `getStationsDirectoryData()`, la página pintaba migas con
`SiteBreadcrumbs`, una cabecera propia y `StationsDirectory` renderizaba en
servidor todas las tarjetas con enlaces reales a cada ficha.

Capacidades conservadas:

- Enlaces SSR a `/estadisticas/estaciones/:id` (el `:id` interno sigue siendo
  el identificador de la URL).
- Filtros por disponibilidad: todas, con bicis, con huecos, casi vacías, casi
  llenas y favoritas.
- Orden por bicis, huecos, más usadas, con más problemas, nivel de uso y
  nombre.
- Favoritos con `StationFavoriteButton` y `useFavoriteStations`.
- Estado vacío de filtros, botón de favorito por tarjeta, barra de ocupación y
  badge de estado.
- Analítica de filtros, limpieza, orden y vista de estado vacío.
- SEO: `head` con título, descripción y canonical; JSON-LD de migas y
  `CollectionPage`; migas SSR.

Problemas detectados en la versión de referencia:

- No había buscador ni filtro por barrio.
- Los chips no mostraban contador y no existía un reset conjunto.
- Los filtros y estados se perdían al abrir una ficha y volver.
- No se podía seleccionar estaciones para compararlas.
- No había acceso a la vista de mapa desde el directorio.
- Los textos estaban fijados en español y la cabecera no usaba
  `InteriorHeader` ni `RelatedContent`.
- El número público que algunas redes incluyen en el nombre (`1-Palacio
  Congresos`) se mezclaba con el nombre y podía confundirse con el ID interno.
- La barra de ocupación era un `div` sin semántica de progreso.
- Los órdenes históricos trataban la ausencia de histórico como cero: una
  estación sin datos podía colarse entre las de actividad baja.
- Se usaba un `Select` complejo por página y la página no aprovechaba los
  tokens/patrones de portada.

Nota de datos: `StationDirectoryRow` no traía `districtName`. Para no tocar
`src/lib/seo-stations.ts` ni `src/server-functions/estaciones.ts`, el
directorio añade su propio server function exclusivo
(`_components/stations-directory-data.ts`) que reutiliza `getStationSeoRows()`
y devuelve barrio, slug y, si la fuente lo incluyera, calle/dirección. La API
actual de estaciones no expone calle ni dirección: el buscador cubre nombre,
número público y calle cuando existe el dato; con los datos actuales la calle
sigue estando dentro del nombre visible.

## 2. Cambios realizados

Solo se modificaron/añadieron archivos del directorio, componentes exclusivos,
un test propio y esta documentación:

- `src/app/estadisticas/estaciones/index.tsx`
  - Reutiliza `InteriorHeader` y `RelatedContent` del sistema de diseño.
  - Conserva `SiteBreadcrumbs`, `head`, canonical y JSON-LD.
  - Cabecera y textos con copy propio es/en; título, sistema y ciudad salen de
    `getSystemName()` / `getCityName()` (multiciudad).
  - Carga con el server function exclusivo del directorio.
- `src/app/estadisticas/estaciones/_components/StationsDirectory.tsx`
  - Buscador por nombre, número público y calle si existe, sin usar el ID
    interno como número (`data-testid="stations-directory-search"` por label).
  - Chips con contador calculado sobre búsqueda y barrio, `aria-pressed` y
    botón `Limpiar filtros`.
  - Filtro de barrio con `<select>` nativo; si no hay datos de barrio muestra
    `Sin datos de barrio` en vez de inventar opciones.
  - Orden con `<select>` nativo. Los órdenes históricos (`Más usadas`, `Con más
    problemas`) solo aparecen si hay histórico válido; las filas sin histórico
    o con valores no finitos van al final y se desempata por nombre visible.
  - Persistencia de búsqueda, filtro, barrio, orden y selección en
    `sessionStorage` (`bizidashboard-stations-directory:v1`) al volver desde
    una ficha. Los favoritos siguen en su almacén compartido.
  - Selección de hasta 2 estaciones con casillas accesibles y enlace SSR a
    `/comparar?dimension=stations&left=…&right=…`; aviso claro si falta la
    segunda y botón para quitar la selección.
  - Acceso lista/mapa: `Lista` marcada con `aria-current="page"` y enlace a
    `appRoutes.advancedMap()` (`/dashboard`). No se incrusta MapLibre para no
    cargar cientos de marcadores/DOM complejo en el directorio.
  - Disponibilidad con `Progress` (`role="progressbar"`, `aria-valuenow` y
    `aria-valuetext`) más texto de ocupación, bicis, huecos, capacidad y estado
    con icono + texto (nunca solo color).
  - Número público separado del ID: chip `Nº 1` y etiqueta `ID 2` independiente;
    el enlace sigue usando el ID interno.
  - Tarjetas con `content-visibility: auto` y cotas intrínsecas para reducir
    coste de pintado; SSR conserva todas las tarjetas y enlaces.
- `src/app/estadisticas/estaciones/_components/StationsSkeleton.tsx`
  - Esqueleto localizado con `useT` y anatomía alineada con la nueva barra.
- `src/app/estadisticas/estaciones/_components/stations-directory-copy.ts`
  - Módulo propio de copy es/en; no se tocó el registro compartido de
    mensajes.
- `src/app/estadisticas/estaciones/_components/stations-directory-model.ts`
  - Funciones puras: identidad/número público, búsqueda normalizada, filtros,
    contadores, distritos, histórico válido, orden, selección y enlace de
    comparación.
- `src/app/estadisticas/estaciones/_components/stations-directory-state.ts`
  - Estado externo con `useSyncExternalStore` + `sessionStorage`, sin efectos
    de hidratación y con validación de valores corruptos.
- `src/app/estadisticas/estaciones/_components/stations-directory-data.ts`
  - Server function exclusivo con barrio/slug y calle opcional.
- `tests/stations-directory.test.tsx`
  - 14 pruebas propias de modelo, SSR, interacción, persistencia, comparación,
    estados vacíos, inglés y contrato de la ruta.

### Reutilización y restricciones respetadas

- Se respetaron los tokens semánticos y utilidades de
  `docs/redesign/design-system.md` (`ui-page-hero`, `ui-section-card`,
  `ui-chip`, `ui-surface-block`, botones, `Progress`, `Badge`, `Input`,
  `Checkbox`), claro/oscuro y los estilos de portada.
- No se modificaron `src/styles.css`, `src/app/index.tsx`, la ficha de
  estación, `src/lib/seo-stations.ts`, `src/server-functions/*`, el registro
  compartido de mensajes ni componentes compartidos. Los cambios ajenos que
  había en el árbol de trabajo no se tocaron.
- Los enlaces internos pasan por `TrackedLink` con eventos de analítica
  existentes; se conservaron los eventos previos de filtro, limpieza, orden y
  estado vacío.

## 3. Límites y decisiones

- **Idioma público:** el componente y su copy están completos en es/en mediante
  `useT()`. La ruta `/estadisticas/estaciones` no figura en
  `TRANSLATED_ROUTE_PATTERNS` (archivo compartido que no se debía tocar), por
  lo que hoy `/en/estadisticas/estaciones` sigue redirigiendo a la versión
  española según el contrato existente. Cuando se añada esa ruta al registro
  compartido, el copy inglés ya está listo.
- **Calle:** no existe un campo de dirección en el snapshot público actual. Se
  deja un campo opcional `street` y el servidor lo rellena si la fuente lo
  aporta; el buscador además encuentra la dirección cuando está dentro del
  nombre. No se inventan calles.
- **Mapa:** el acceso abre el mapa avanzado existente; no transporta filtros ni
  selección del directorio. Se evitó incrustar el motor de mapa para no pagar
  MapLibre y cientos de marcadores en una página de listado.
- **Listado completo en SSR:** se mantienen todas las tarjetas y enlaces en el
  HTML inicial para no perder SEO/enlazado interno. No se añadió paginación;
  `content-visibility` reduce el coste de pintado y se evitaron controles
  complejos por tarjeta.
- **Persistencia:** la vista se guarda por pestaña en `sessionStorage`; no se
  escribe en la URL ni en `localStorage` (los favoritos siguen en su clave
  compartida). No se restaura la posición de scroll, solo búsqueda, filtros,
  barrio, orden y selección.
- **Datos de prueba funcional:** la comprobación en navegador usó la base
  PGlite local de QA (datos sintéticos: `Estacion QA 270`, `Plaza de Espana`,
  `Paraninfo`, `Plaza San Francisco`). No son datos de producción.
- **Comparación:** el comparador existente admite dos estaciones; por eso la
  selección se limita a dos y las casillas restantes se deshabilitan con aviso.
- **Fecha de observación:** el contrato actual del directorio no transporta
  `recordedAt` por fila; la cabecera no muestra una fecha que no tiene. La
  disponibilidad se presenta como estado actual del snapshot.

## 4. Pruebas y verificación

### Automáticas propias

```bash
bunx vitest run tests/stations-directory.test.tsx
# 14/14 pruebas superadas
```

Cubre: parseo de número público/ID, búsqueda por nombre/número/calle y acentos,
conteo de chips, filtros y reset, histórico válido y orden con nulos al final,
opciones de barrio, selección máxima de 2 y href de comparación, normalización
de estado persistido, SSR con enlaces y barras accesibles, persistencia al
volver, estado vacío, copy inglés por `useT` y contrato de la ruta con
`InteriorHeader`/`RelatedContent`.

```bash
bunx oxlint src/app/estadisticas/estaciones/_components src/app/estadisticas/estaciones/index.tsx
# sin avisos
```

También se comprobó `tsc --noEmit` filtrando los archivos de esta entrega: sin
errores propios. El árbol contiene en este momento cambios concurrentes ajenos
(otras entregas) con errores de tipos y dos fallos en contratos de páginas
compartidas (`estadisticas/index.tsx` e `informes/index.tsx`) que no forman
parte de este alcance. `tests/interior-layout.test.tsx` y la batería de
navegación/i18n relacionada pasan.

### Funcional en navegador

Con Vite en modo desarrollo y la base PGlite local de QA, se comprobó con
Playwright/Chromium sobre `http://127.0.0.1:3117/estadisticas/estaciones`:

- HTTP 200, un único `h1` (`Estaciones bici pública Zaragoza`), cabecera
  `InteriorHeader`, `SiteBreadcrumbs` y JSON-LD `BreadcrumbList` +
  `CollectionPage`.
- 4 tarjetas SSR con 4 `role="progressbar"`, enlaces
  `/estadisticas/estaciones/:id` y texto de bicis/huecos/ocupación.
- Enlace `Mapa avanzado` → `/dashboard`; vista `Lista` con
  `aria-current="page"`.
- Opciones de orden (incluidas históricas con datos QA válidos) y barrios
  (`Centro`, `Universidad`).
- Buscar `paraninfo` → `Mostrando 1 de 4 estaciones`, contadores de chips a 1;
  `Limpiar filtros` → `Mostrando 4 de 4 estaciones`.
- Abrir una ficha y volver atrás conserva búsqueda `paraninfo` y el contador
  `Mostrando 1 de 4 estaciones`.
- Seleccionar dos estaciones muestra `1 de 2` → `2 de 2`, botón deshabilitado
  con una sola, enlace
  `/comparar?dimension=stations&left=270&right=101` con dos y `Quitar
  selección` limpia el estado.
- 0 errores de página en consola.
- `html.dark` resuelve las variables semánticas oscuras del tema; el
  componente no usa hex literales nuevos.

No se ejecutó `vite build` ni ningún build global, y no se creó ningún commit.
