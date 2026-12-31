# Entrega 5 · Informes y archivo mensual

Auditoría previa y rediseño de `/informes` y `/informes/:month`. Sin commits,
sin cambios en el generador compartido (`src/lib/monthly-report.ts`), sin tocar
fórmulas, contratos de API, snapshots sellados ni builds globales.

## 1. Auditoría previa

### `/informes`

- La cabecera manual repetía `SiteBreadcrumbs` + `<header class="ui-page-hero">`
  en vez de usar `InteriorHeader`.
- `latestMonth` mezclaba el mes en curso con el último cerrado: el CTA principal
  podía apuntar a un mes provisional sin separarlo del archivo cerrado.
- El chip de tendencia usaba el ratio normalizado del servidor mientras la tabla
  del archivo calculaba su propia tendencia por día; además el texto no
  explicitaba el periodo comparado.
- No había filtro por año, evolución anual ni extracto de conclusiones del
  último mes cerrado.
- Las filas del archivo mostraban el índice mensual como si fuera un dato único,
  sin distinguir total del mes y media diaria, y la cobertura solo aparecía para
  el mes más reciente.
- El bloque de prensa estaba siempre presente, pero no había `RelatedContent`.

### `/informes/:month`

- Cabecera manual sin `InteriorHeader`; la cobertura se repetía en cabecera,
  resumen y tarjetas.
- No existía índice contextual ni anclas estables por sección.
- La exportación era una barra de botones con `<details>` de secciones CSV:
  no era un menú único, ofrecía todas las secciones aunque estuvieran vacías y
  no distinguía disponibilidad del informe.
- Los meses vecinos se listaban sin navegación anterior/siguiente explícita.
- Los eventos estaban ocultos en un `<details>` sin ancla ni estado vacío.
- El resumen mostraba tres narrativas (balance, resumen y cobertura) que podían
  repetirse; las tarjetas no distinguían total mensual y media diaria, y la
  variación se etiquetaba siempre «vs mes anterior» aunque el periodo comparado
  fuese «mismos días» o «periodo incompleto».
- Faltaba `RelatedContent` y el contenido de secciones no tenía `id` de ancla.

## 2. Cambios realizados

### Archivo `/informes`

- `InteriorHeader` con migas, título, descripción, chips y acciones.
- Último mes **cerrado** destacado con hasta 3 conclusiones (`monthlyConclusions`
  del informe localizado); si no hay conclusiones muestra estado vacío honesto.
- Tarjeta **provisional separada** para el mes en curso, con badge, aviso de
  datos cambiantes, cobertura y enlace propio. No se mezcla con el informe
  cerrado.
- Filtro de año con estado en URL (`?year=YYYY`, validado en `validateSearch`) y
  años ordenados de más reciente a más antiguo; el archivo se filtra y conserva
  enlaces canónicos.
- Evolución anual (`ReportAnnualEvolution`) para el año seleccionado o el último
  cerrado: total del mes, media diaria (`total / días naturales`), variación
  interanual con media diaria, marca de provisional, gráfico de barras enlazado
  a cada mes y tabla accesible desplegable.
- Archivo por meses con total, media diaria, ocupación, estaciones, cobertura y
  tendencia normalizada por días (misma fórmula existente, sin cambiar umbrales).
- Prensa como tarjeta independiente y `RelatedContent` al final.

### Detalle `/informes/:month`

- `InteriorHeader` con migas y metadatos de periodo comparado/provisional.
- Navegación de meses adyacentes (anterior/siguiente) calculada sobre los meses
  disponibles del archivo; se mantienen los meses cercanos como enlaces.
- Índice contextual (`ReportSectionNav`): `aside` pegajoso en escritorio y
  `<details>` desplegable en móvil, con anclas estables:
  `resumen`, `tendencias`, `flujo-diario`, `barrios`, `problemas`,
  `redistribucion`, `anomalias`, `conclusiones`, `eventos`, `descargar`.
- Resumen sin narrativas duplicadas: el detalle del balance y el resumen se
  deduplican si coinciden; la cobertura queda en un único bloque y en el KPI de
  días.
- Tarjetas con denominadores explícitos: total del mes y media diaria
  (`demandScore / coveredDays`) separados; variación etiquetada con el periodo
  comparado localizado (`mismos días`, `mes completo`, etc.).
- `ReportCharts` aclara que las barras mensuales son total del mes y que la
  comparación entre meses usa media diaria.
- Menú **Descargar** (`ReportExportBar`) con PDF, CSV completo, JSON completo y
  exportación por sección CSV. Respeta disponibilidad: si el informe no tiene
  datos publicados muestra aviso y no ofrece enlaces; si hay datos, solo lista
  secciones con contenido. El PDF mantiene el flujo servidor + fallback cliente
  y las métricas de analítica existentes.
- Eventos (`ReportEvents`) visibles en tarjeta con ancla, fuentes parciales,
  enlaces a prensa/ficha de evento y estado vacío.
- `RelatedContent` con meses cercanos, archivo y prensa; se conservan las
  acciones de explorar (dashboard, serie mensual, barrios, archivo).
- Cobertura y periodos localizados es/en; se mantienen `head`, JSON-LD,
  `robots` condicional, cachés, `hreflang` y el aislamiento multiciudad.

## 3. Contratos y límites respetados

- No se editó `src/lib/monthly-report.ts`, `src/lib/monthly-report-export.ts`,
  `src/app/api/reports/*` ni `tests/helpers/monthly-report-fixture.ts`.
- No se cambiaron rutas, parámetros de API, ids de sección de exportación,
  fórmulas de comparación, ventanas, umbrales ni snapshots sellados.
- Solo se añadieron campos al loader del índice (`latestClosedMonth`,
  `latestClosedReport`, `provisionalMonth`, `provisionalReport`) y al del mes
  (`adjacentMonths`), manteniendo los campos existentes.
- Componentes nuevos exclusivos de informes en `src/app/informes/_components/`;
  el diccionario de informes se amplió en es/en con las mismas claves y
  marcadores (comprobado por `tests/i18n-reports.test.ts`).
- Tema mediante tokens semánticos y utilidades `.ui-*`; sin CSS global nuevo.
- Teclado: `details/summary` nativos, enlaces con foco visible, `select` con
  etiqueta y navegación por anclas.

## 4. Pruebas propias y comprobaciones

- Nuevo `tests/reports-redesign.test.tsx` (13 casos): separación cerrado vs
  provisional, filtro por año, tendencia normalizada, evolución anual con
  total/media diaria/interanual, tope de 3 conclusiones, índice lateral/móvil,
  meses adyacentes, eventos, resumen deduplicado, menú de descargas con
  disponibilidad/secciones y ausencia de descargas sin datos.
- Ajuste únicamente de la sección de informes de
  `tests/seo-page-contract.test.ts` para comprobar las claves y el texto
  localizado vigente (`translateReport`) en lugar de literales movidos al
  diccionario.
- Ejecutados y en verde:
  `bunx vitest run tests/reports-redesign.test.tsx tests/i18n-reports.test.ts
  tests/i18n-reports-seo.test.ts tests/informes-i18n.test.tsx
  tests/report-export-bar.test.tsx tests/report-availability-copy.test.tsx
  tests/seo-page-contract.test.ts tests/interior-layout.test.tsx
  tests/i18n-reports-server.test.ts tests/growth-city-isolation.test.ts`.
- `bunx oxlint` sobre los archivos tocados y `git diff --check` sin avisos.
- No se han ejecutado builds globales ni pruebas de navegador por indicación de
  la entrega; las capturas visuales quedan pendientes para la validación final.

## 5. Revisión de rendimiento posterior a QA (`/informes/2026-11`)

QA reportó en `/informes/2026-11` LCP 1362 → 2072 ms y TTFB 458 → 636 ms.
Revisión centrada solo en esa ruta y en el diff de informes:

### Trabajo evitable encontrado y corregido

1. **Carga extra de servidor en el detalle (causa directa del TTFB).** El loader
   de `/informes/:month` añadía, después de `buildMonthlyReport` + calendario de
   prensa, un `await fetchCachedMonthlyDemandCurve(36)` secuencial solo para
   calcular meses adyacentes. Se ha eliminado: los meses anteriores salen de
   `report.trends.monthly` (ya incluidos en el informe) y el siguiente se deriva
   del calendario acotado al mes actual, sin otra consulta a Redis/DB. Se
   mantienen los enlaces anterior/siguiente y `nearbyMonths`.
2. **Payload y trabajo evitable en `/informes`.** El loader del índice devolvía
   dos informes completos (`latestClosedReport`, `provisionalReport`) y construía
   `buildMonthlyReport` para cerrado y provisional. Ahora construye un único
   informe (último cerrado), lo localiza en servidor y envía solo lo necesario:
   `latestClosedConclusions` (máx. 3), `latestClosedCoverage` y
   `provisionalCoverage` calculada con la serie diaria ya cargada. Se conservan
   las capacidades del índice (conclusiones, provisional separado, filtro anual,
   evolución anual y archivo).
3. **Cliente y carga diferida.** No se añadieron dependencias, chunks ni
   `import()` nuevos en el detalle: `ReportCharts` sigue siendo el único chunk
   pesado diferido y con el mismo aviso de hidratación. Los componentes nuevos
   (`ReportSectionNav`, `ReportEvents`, `ReportAdjacentMonths`) son ligeros y
   comparten el chunk de la ruta; el índice solo añade el gráfico anual SVG/CSS
   propio, sin librería de gráficos.
4. **Recursos globales ajenos al diff de informes.** La captura QA después
   mostró +16 recursos y ~374 KB en todas las rutas medidas (`/estado`,
   `/contacto`, `/metodologia`, `/informes` y `/informes/2026-11`), no solo en
   informes; es un efecto de cambios compartidos de otras entregas, no de este
   módulo. No se añadió ningún asset ni librería en `src/app/informes/**`.

### Medición solo de `/informes/2026-11`

- Comprobación de contrato nueva en `tests/reports-redesign-server.test.ts`:
  el loader del mes no llama a `fetchCachedMonthlyDemandCurve` y sigue
  devolviendo `previous/next`; el índice devuelve solo el payload compacto.
- Medición local aislada de la ruta con el auditor de interiores en modo
  desarrollo (1440×900, tema claro, datos del seed local en pglite), tras
  recalentar la ruta: `200`, TTFB `266.3 ms`, FCP/LCP `1052 ms`, CLS `0`,
  overflow `0`, errores `0`; sin quitar ninguna capacidad.
- **Límites de la medición:** se ejecutó únicamente `/informes/2026-11` sobre
  `vite dev` (módulos sin empaquetar, 11,26 MB transferidos) y datos locales; no
  es comparable en absoluto con las cifras de producción de QA. No se ejecutó
  ningún build global ni se pudo repetir la medición de producción en esta
  entrega; la mejora real de LCP/TTFB debe confirmarse con la siguiente captura
  QA sobre build de producción. El LCP también depende de TTFB, cabecera/CSS
  compartidos y carga concurrente del entorno, por lo que la parte atribuible a
  informes es la eliminación de la consulta extra del loader y del payload del
  índice.
