# Portada, buscador y navegación

## 1. Situación inicial

La portada ya era un observatorio con estado de la red, briefing en lenguaje llano,
buscador de estaciones/barrios, estado en vivo, mapa diferido y bloque «Explora la red a
tu manera» con tres tarjetas. El buscador global de cabecera cubría estaciones, barrios,
informes, páginas y API con tolerancia a tildes y agrupación de resultados.

Carencias: no había acceso a destinos, acontecimientos ni descubrimientos; el buscador no
conocía esas entidades.

## 2. Cambios realizados

- **Portada (`src/app/_components/HomeExploreSection.tsx`)**: nueva tarjeta «Descubre la
  ciudad» con enlaces a Destinos, Acontecimientos y Descubrimientos, manteniendo las tres
  tarjetas existentes. La cuadrícula pasa a 2 columnas en tablet y 4 en escritorio.
- **Navegación (`src/lib/public-navigation.ts`)**: Destinos, Descubrimientos y
  Acontecimientos se añaden a `PUBLIC_STATS_NAV_ITEMS` (pie, buscador y páginas
  buscables). La cabecera sigue limitada a tres destinos principales más «Más» para no
  saturarla en móvil.
- **Buscador global (`src/lib/global-search.ts`)**: nuevos grupos `destinations`,
  `insights` y `events`; los destinos incluyen alias y categoría; los descubrimientos y
  acontecimientos se alimentan de sus catálogos. Se conserva la puntuación, agrupación,
  tolerancia a tildes/mayúsculas y el saneado de analítica (sin consulta ni IDs).
- **Buscador de portada (P1)**: `PublicSearchForm` combina las sugerencias locales
  de estaciones y barrios con sugerencias globales de destinos, acontecimientos y
  descubrimientos. El hook `useGlobalSearchSuggestions` reutiliza
  `searchHeaderContent` con debounce de 200 ms, descarta respuestas obsoletas y
  filtra/desduplica los grupos globales. En ciudades distintas de Zaragoza se
  ocultan destinos y acontecimientos y se mantienen los descubrimientos. Se
  conservan teclado (flechas, Inicio/Fin, Enter, Escape), selección táctil, atributos
  ARIA y textos es/en; la analítica sigue usando solo recuentos, longitudes y tipos
  permitidos, sin consulta, títulos, URLs ni IDs.
- **Estado inmediato**: se mantienen hero, CTA de bicis/anclajes cercanos, búsqueda y
  sección en vivo sin navegación adicional; las nuevas funcionalidades son bloques
  secundarios.
- **SEO**: el contenido principal sigue renderizado en servidor; las nuevas rutas se
  registran en `routes.ts` y `sitemap.xml` con criterios de calidad.

## 3. Archivos modificados

- `src/app/_components/HomeExploreSection.tsx`
- `src/app/_components/PublicSearchForm.tsx`
- `src/app/_components/home/HomeLiveSection.tsx`
- `src/app/_components/search/useGlobalSearchSuggestions.ts`
- `src/lib/i18n/messages/home.ts`
- `src/lib/public-navigation.ts`
- `src/lib/global-search.ts`
- `src/lib/routes.ts` (helpers y registro)
- `src/app/sitemap[.]xml.ts` (destinos; descubrimientos/eventos según calidad)
- `tests/home-explore-section.test.tsx`
- `tests/growth-home-search.test.tsx`

## 4. Decisiones técnicas

- No se duplica la lógica de búsqueda: se amplía el catálogo de entradas de
  `global-search.ts` y el mismo `searchGlobalContent` sirve cabecera, `/explorar` y
  portada. El formulario de portada reutiliza además `searchHeaderContent` mediante
  el hook de sugerencias, sin crear endpoints nuevos.
- Las sugerencias globales de portada solo aceptan los grupos `destinations`,
  `events` e `insights`: estaciones y barrios siguen resolviéndose en local y los
  demás grupos globales no se mezclan para evitar duplicados. El descarte de
  respuestas obsoletas usa cancelación del temporizador e identificador de petición.
- No se añaden componentes de mapa pesados a la portada; el mapa existente sigue
  cargándose de forma diferida.
- Los textos nuevos están en español y con entrada en inglés en el diccionario central
  para mantener el contrato i18n.

## 5. Pruebas y limitaciones

- `tests/home-explore-section.test.tsx` actualizado (4 tarjetas, 12 enlaces).
- `tests/growth-home-search.test.tsx` cubre sugerencias locales + globales, deduplicado,
  debounce, respuestas obsoletas, teclado/táctil, analítica saneada, aislamiento
  multiciudad y textos en inglés.
- Pruebas de coherencia de navegación, registro de rutas, sitemap e i18n ejecutadas.
- P1 del buscador de portada completada: sugerencias unificadas de
  estaciones/barrios + destinos/acontecimientos/descubrimientos con `searchHeaderContent`.
- El bloque «¿Sabías que…?» se muestra cuando existe un destacado. La revisión de
  su coste y criterios de publicación se detalla en `12-revision.md`.
