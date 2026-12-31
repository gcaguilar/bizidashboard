# Comparador `/comparar` — Fase 11

Fecha: 2026-12-31. Trabajo sobre `main` sin commits. Alcance: ruta
`/comparar`, componentes exclusivos de `src/app/comparar/_components/**`,
pruebas propias y esta documentación. No se tocaron páginas ajenas, registro
compartido de mensajes, estilos globales ni rutas.

## 1. Auditoría y corrección del 500

La auditoría de Chromium/PGlite detectó que
`/comparar?dimension=stations&left=101&right=270` devolvía **500** aunque los
enlaces de ficha de estación y del directorio apuntaban a esa URL. El router
convertía los parámetros numéricos en `number` y `validateSearch` esperaba
`string`, fallando con:

`Invalid input: expected string, received number` en `left` y `right`.

Corrección:

- Nuevo módulo exclusivo `_components/compare-model.ts`.
- `compareSearchSchema` usa `z.preprocess` para normalizar a string los
  parámetros válidos: cadenas, números finitos, primer valor de array; los
  valores nulos, booleanos, objetos o no finitos se descartan sin lanzar 500.
- `src/app/comparar.tsx` usa `validateSearch: compareSearchSchema` y
  normaliza también el `search` recibido en `ComparePageContent` mediante
  `parseCompareSearch`.
- `tests/comparison-phase11.test.tsx` cubre expresamente el caso 101/270 y
  arrays/números inválidos.

## 2. Funcionalidad implementada

Se conservan todas las capacidades previas: dimensiones de estaciones,
barrios, meses, años, horas y periodos; ámbitos de periodo; presets;
favoritos; comparaciones guardadas en el dispositivo; veredicto; métricas y
franjas; URL compartible; carga de datos perezosa (`ssr: 'data-only'`),
canonical/hreflang/OG, `noindex, follow`, inglés y configuración multiciudad.

### Precarga de fichas, estaciones y barrios por nombre

- `buildInitialCompareState` resuelve la dimensión por id o etiqueta, el
  ámbito de periodo por id o nombre, y cada opción por id, nombre visible o
  slug/nombre sin acentos (`Plaza Espana`, `22- Delicias Llegadas`, `Centro`,
  `Casco Historico`).
- Las fichas A/B se pintan precargadas desde la URL con sus métricas, bandas y
  enlaces; la URL compartible se normaliza a los IDs canónicos (`101`, `270`).
- Los ámbitos de periodo se resuelven también desde el nombre (por ejemplo
  `scope=Centro`) y usan las opciones del ámbito antes de resolver `left` y
  `right`.

### Intercambio, selección y periodo compartibles

- Botón accesible `Intercambiar lado A y lado B` / `Swap side A and side B`
  que intercambia la selección activa, limpia preset/nota y actualiza la URL
  con `navigate({ replace: true, resetScroll: false })`.
- La selección y el ámbito se mantienen en la URL (`dimension`, `left`,
  `right`, `scope`) y en la URL compartible; al cambiar de dimensión se
  conserva el ámbito si sigue siendo válido.

### Comparación gráfica accesible y evolución

Nuevo componente exclusivo `_components/CompareVisualComparison.tsx`:

- Barras horizontales del valor principal y de la fiabilidad, normalizadas al
  máximo de la pareja (0–100 %) con figura `role="img"`, etiqueta accesible y
  texto visible con las cifras originales.
- Tabla de datos de la comparación con `<caption>` oculto, cabeceras `th` y
  valores de ambos lados; los iconos y textos de estado no dependen solo del
  color.
- Evolución por franjas: gráfico de barras agrupadas (A/B) con `role="img"`,
  título/descripción accesibles, leyenda y tabla alternativa de bicis, huecos y
  estado por franja. Si no hay perfiles horarios suficientes se muestra un
  aviso explícito en vez de un gráfico vacío.
- Notas explicativas de **Normalización** (escala por máximo de la pareja,
  ponderación por muestras y ventanas equivalentes), **Sentido de las
  métricas** (más bicis no es mejor si faltan huecos; horas sin servicio y
  fiabilidad; índices de actividad/demanda no son viajes reales; ocupación
  según contexto) y **Sin ganador único**.
- `CompareVerdictHero` añade la nota de lectura orientativa sin ganador único,
  sin retirar la conclusión existente.

### i18n, diseño y teclado

- Copy nuevo es/en en módulo exclusivo `_components/compare-phase11-copy.ts`;
  no se modificó `src/lib/i18n/compare.ts` ni el registro común.
- Se usan tokens semánticos y utilidades del sistema de diseño (`.ui-*`,
  `--*`, `ui-section-card`, `Button`, tablas y figuras accesibles), compatible
  con claro/oscuro y con el idioma/ciudad de la instancia.
- Controles nativos/teclado conservados; el nuevo botón de intercambio tiene
  nombre accesible y foco visible; las tablas y figuras tienen alternativa
  textual.

## 3. Pruebas

- `bunx vitest run tests/comparison-phase11.test.tsx tests/comparison-panel.test.tsx tests/comparison-hub-ui.test.tsx tests/comparison-hub-builders.test.ts tests/comparison-verdict.test.ts tests/compare-search.test.ts tests/i18n-compare.test.tsx tests/i18n-compare-server.test.ts tests/public-route-query.test.ts tests/district-comparison-route.test.ts`
  → **10 archivos, 48 pruebas superadas** (7 nuevas de fase 11).
- `bunx oxlint src/app/comparar.tsx src/app/comparar/_components tests/comparison-phase11.test.tsx` → sin avisos.
- `bunx tsc --noEmit` filtrado a comparador y test propio → sin errores.
- No se ejecutó build global.

### Validación funcional en Chromium local

Copia temporal independiente (`/tmp/opencode/compare-src`), Vite en modo
desarrollo en `http://127.0.0.1:3125` con PGlite QA local (`127.0.0.1:5433`).
Playwright bloqueó cualquier petición externa y `/api/relay` (telemetría);
**0 peticiones externas o de telemetría intentadas**. Se comprobaron
320×800, 390×844, 768×1024 y 1440×900:

- `/comparar?dimension=stations&left=101&right=270` → HTTP **200**, sin página
  de error, fichas `Plaza de Espana (101)` y `Estacion QA 270 (270)`
  precargadas, botón de intercambio, 3 figuras `role="img"`, 2 tablas,
  evolución por franjas presente y URL compartible inicial correcta.
- Swap en 390 y 1440 → URL pasa a
  `/comparar?dimension=stations&left=270&right=101` y la URL compartible se
  actualiza.
- URL por nombres (`Plaza de Espana`, `Estacion QA 270`) → 200 y selección
  canónica 101/270.
- Barrios por nombre (`Centro`, `Universidad`) → 200, selección correcta y
  URL compartible canónica.
- Periodos con ámbito (`scope=centro&left=today&right=same-weekday-last-week`)
  → 200, opciones cargadas y URL compartible con `scope=centro`.
- Inglés `/en/comparar` → 200, `lang="en"`, copy inglés y swap funcionando;
  `html.dark` resuelve el fondo oscuro del bloque visual
  (`rgba(35, 15, 17, 0.84)`).
- **Overflow horizontal: 0** en los cuatro anchos.
- **0 errores de página y 0 errores HTTP**. En consola de desarrollo aparece
  únicamente el aviso previo de React `Invalid DOM property hreflang` de
  `LanguageSwitcher` compartido (fuera del alcance del comparador); no se
  reprodujo ningún error de la app del comparador.

## 4. Límites

- La evolución gráfica usa las franjas horarias disponibles (`bands`) de las
  opciones; no existe una serie diaria por entidad en el contrato actual de
  `InteractiveComparisonData`, por lo que periodos/meses sin `bands` muestran
  el aviso de ausencia de serie en vez de inventar una.
- La resolución por nombre acepta coincidencias normalizadas exactas, etiqueta
  base sin `(id)`, id/slug y una coincidencia parcial única; nombres ambiguos
  caen al valor por defecto en lugar de adivinar.
- Los datos de la validación son la BD PGlite sintética de QA; no son datos de
  producción. La disponibilidad de barrios/periodos depende de la cobertura de
  esa instantánea.
- `/comparar` conserva `ssr: 'data-only'`; el HTML inicial muestra el estado de
  carga y la selección se materializa tras hidratar, manteniendo la URL SEO
  canónica, `noindex, follow` y el comportamiento inglés existente.
- El aviso de consola `hreflang` pertenece a `LanguageSwitcher` compartido y no
  se corrigió para respetar el alcance de solo comparador y tests.

## 5. Capturas AFTER de `/comparar` y rendimiento comparado

Se completó únicamente la captura AFTER de `/comparar` con el mismo script
`/tmp/opencode/audit-interiors.mjs` usado para
`/tmp/opencode/interior-before`, en una copia temporal aislada
(`/tmp/opencode/compare-shots-src`, build propia) y puertos distintos a los del
agente principal (servidor `3210`, PGlite `5455`; el principal usaba
`3100`/`5433`). Datos QA equivalentes: migraciones, `seed-qa-db`, estación 270
copiada de la 101 y Redis no disponible con fallback local. Se precalentaron
rutas generales (`/`, `/estadisticas`, `/estadisticas/barrios`, `/dashboard`,
`/estado`) pero no `/comparar`.

```bash
node /tmp/opencode/audit-interiors.mjs \
  --base-url http://127.0.0.1:3210 \
  --out-dir /tmp/opencode/interior-after-comparar \
  --routes /comparar \
  --widths 360,390,768,1440,1920 \
  --themes light,dark
```

Resultado: **10 capturas** (5 resoluciones × claro/oscuro) en
`/tmp/opencode/interior-after-comparar/comparar/` y `report.json` propio,
separado de `/tmp/opencode/interior-after`. Todas con HTTP 200, **0 errores**
de consola/página/red/HTTP, **0 overflow** horizontal, **0 peticiones externas**
y **0 bloqueos externos**.

| Viewport · tema | LCP ms (antes → después) | Load ms | TTFB ms | Recursos | Transfer B | Nodos | Alto px | CLS |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 360 light | 680 → 340 | 1270.1 → 508.1 | 288.2 → 165.2 | 87 → 102 | 2222709 → 2485202 | 552 → 840 | 10635 → 13303 | 0 → 0 |
| 360 dark | 2128 → 264 | 3862.2 → 450.6 | 1261.8 → 132.3 | 87 → 102 | 2222709 → 2485202 | 552 → 840 | 10655 → 13303 | 0 → 0 |
| 390 light | 752 → 656 | 1429.4 → 1229.3 | 179.6 → 294.4 | 87 → 102 | 2222709 → 2485202 | 552 → 840 | 10164 → 12697 | 0 → 0.00522 |
| 390 dark | 2064 → 220 | 4554.3 → 456.3 | 884.8 → 110.1 | 87 → 102 | 2222709 → 2485202 | 552 → 840 | 10164 → 12697 | 0 → 0 |
| 768 light | 5976 → 268 | 6252.2 → 442 | 5749.3 → 108.9 | 87 → 102 | 2222709 → 2485202 | 530 → 840 | 6612 → 9093 | 0 → 0.00526 |
| 768 dark | 1812 → 228 | 2815.1 → 412.5 | 332.4 → 95 | 87 → 102 | 2222709 → 2485202 | 552 → 840 | 6955 → 9093 | 0 → 0.00526 |
| 1440 light | n/d → 568 | 1168.4 → 1065.6 | 547.6 → 196.8 | 86 → 102 | 2221712 → 2485202 | 552 → 840 | 5193 → 7017 | 0 → 0.00074 |
| 1440 dark | 2980 → 3188 | 4711.5 → 3381.2 | 1334.3 → 3078 | 87 → 102 | 2222709 → 2485202 | 552 → 840 | 5193 → 7017 | 0.0004 → 0.00074 |
| 1920 light | 732 → 388 | 1106.3 → 586 | 199.6 → 138.4 | 87 → 102 | 2222709 → 2485202 | 552 → 840 | 5193 → 7017 | 0 → 0.00035 |
| 1920 dark | 1204 → 832 | 1788 → 1490.1 | 442.7 → 353.8 | 87 → 102 | 2222709 → 2485202 | 552 → 840 | 5193 → 7017 | 0 → 0.00035 |

Medias de las 10 capturas: LCP `2036,4 → 695,2 ms`, Load `2895,8 → 1002,2 ms`,
TTFB `1122,0 → 467,3 ms`, nodos `549,8 → 840`, alto `7595,7 → 9825,4 px`,
recursos `86,9 → 102`, transferencia `2.222.609 → 2.485.202 B` (+11,8 %),
CLS medio `0 → 0,0022` (todos por debajo de 0,01, dentro de «bueno»).

Lectura y limitaciones de la comparación:

- El **coste estructural** crece de forma esperada por la fase 11: +290 nodos
  (+52,7 %), +2.230 px de alto medio (+29,4 %), +15 recursos y +262.593 B
  transferidos (+11,8 %). En móvil el documento pasa de ~10,2–10,6k a
  ~12,7–13,3k px; en escritorio de 5,2k a 7,0k px. Es el coste de añadir la
  comparación gráfica, fiabilidad, evolución por franjas, tablas alternativas y
  notas de normalización/sentido/sin ganador.
- Los tiempos de pintura/carga medios salen mejores después en casi todas las
  capturas, pero **no son estrictamente equivalentes**: el BEFORE se capturó
  dentro de una auditoría masiva de 192 rutas sobre la base `fc39ac73`, con
  cachés/CPU compartidas y algún TTFB anómalo (p. ej. 5.749 ms a 768 light);
  el AFTER se capturó solo de `/comparar` en un servidor temporal recién
  arrancado con rutas generales precalentadas. El repunte de LCP a 1440 dark
  (2.980 → 3.188 ms) y TTFB a 1440 dark (1.334 → 3.078 ms) muestra esa
  variabilidad; no debe leerse como regresión causal aislada.
- El BEFORE corresponde al estado base `fc39ac73`; el AFTER incluye también
  los cambios globales de cabecera/pie/compartidos ya integrados en el árbol
  además de la fase 11 del comparador. La diferencia de recursos/bytes no es
  atribuible solo a `/comparar`.
- Las capturas AFTER usan la copia temporal `/tmp/opencode/compare-src` (código
  de comparador idéntico al árbol de trabajo, sin los cambios concurrentes
  posteriores de `dashboard-search` que rompían el arranque de otras rutas).
  El campo `meta.sourceSnapshot` del `report.json` que genera el script conserva
  el valor por defecto `/tmp/opencode/interior-src` porque el script lo fija
  así; la fuente real de esta captura fue la copia temporal indicada.
- Los datos son la BD PGlite sintética de QA (4 estaciones tras copiar la 270),
  sin Redis y con tiles/externos bloqueados; no representan producción.
  Servidor temporal y PGlite de la captura fueron cerrados al terminar; no se
  tocó código de la aplicación.
