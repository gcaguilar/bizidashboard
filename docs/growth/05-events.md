# Calendario y análisis de acontecimientos

## 1. Situación inicial

- Existe `SERVICE_CALENDAR_JSON` (`src/lib/service-calendar.ts`) con festivos nacionales
  fijos y Semana Santa calculada; los eventos locales se configuraban por instancia.
- `src/lib/zaragoza-archive.ts` contiene ediciones históricas y fuentes verificadas de
  Zaragoza (Pilar, Cincomarzada, maratón, partidos, alertas, cortes…).
- `src/lib/press.ts` construye el calendario por año y el informe mensual ya muestra
  «Acontecimientos del mes» (commit `3c9a09ad`), pero no había sección pública de
  acontecimientos ni análisis propio.

## 2. Funcionalidades reutilizadas

- `zaragozaArchive` como fuente de ediciones pasadas y contexto del año.
- `HourlyStationStat` (vía `withCache`) como fuente de
  actividad; nunca se escanea `StationStatus` por visita.
- `format.ts`, `months.ts`, `timezone.ts`, `buildSeoHead`, `structured-data`,
  `breadcrumbs.ts`, `PublicPageViewTracker`, `TrackedLink`, `ShareButton`, `PageShell`,
  `SiteBreadcrumbs`.
- `ActivityIndexHint`/`activityIndexUnits` y lenguaje de actividad estimada.

## 3. Cambios realizados

### Calendario (`src/lib/city-events.ts`)

- Modelo `CityEvent` con `slug`, `year`, `title`, `summary`, `description`, `category`,
  `from`/`to` (fechas locales `Europe/Madrid`), `isPublicHoliday`, `holidayScope`,
  `location`, `affectedDistricts`, `source` (`label`, `url`, `verifiedAt`,
  `verification`), `sourceUrl`, `sourceVerifiedAt`, `verification`, `archiveKey` y
  estado calculado (`scheduled`/`completed`/`cancelled`).
- Calendario 2026 con los eventos del plan: Cincomarzada (5 marzo), Semana Santa
  (2–3 abril), vacaciones escolares (30 marzo–6 abril), Maratón (12 abril), Final Six de
  la Euroliga Femenina (15–19 abril), San Jorge (23 abril), 1 de mayo, Asunción, inicios
  universitario/escolar, Fiestas del Pilar (10–18 octubre), Fiesta Nacional/Ofrenda,
  festivos trasladados de Todos los Santos y Constitución, Inmaculada, Nochebuena,
  Navidad y Nochevieja.
- Calendario 2027 con festivos nacionales y autonómicos contrastados con Nager.Date y el
  BOE (incluido el traslado de la Asunción al lunes 16 de agosto) y festivos locales de
  Zaragoza verificados con el BOA (San Valero, 29 de enero; Cincomarzada, 5 de marzo). No
  se inventan eventos no publicados ni las fechas de las Fiestas del Pilar 2027.
- Se distingue festivo laboral de tradición/acontecimiento (Nochebuena y Nochevieja no se
  marcan como festivo laboral).
- Las cuatro entradas de 2026 que estaban con `verification: 'pending'` quedan verificadas
  con fuentes oficiales directas (BOA, Universidad de Zaragoza y FIBA); no queda ninguna
  entrada pendiente en el calendario. Se conserva el slug `final-four-baloncesto` para no
  romper su URL aunque la denominación oficial sea Final Six.
- Reutilización de `zaragozaArchive` sin duplicar ediciones (`getArchiveEditionsForEvent`,
  `getArchivePeriodsForYear`) y utilidades de rutas, formato y matching con periodos del
  informe mensual (`matchCityEventForPeriod`).

### Análisis (`src/lib/city-event-analysis.ts`)

- `selectEquivalentBaselineDays`: 4 días equivalentes anteriores (mismo día de la semana)
  y posteriores en análisis retrospectivos, hasta 12 semanas atrás; excluye días
  incompletos/sin muestras y otros eventos del calendario.
- `analyzeCityEvent`: comparación de actividad (absoluta y relativa con división segura),
  cobertura, evolución horaria, disponibilidad de bicis/anclajes, estaciones/barrios más
  afectados si hay datos, limitaciones y nota explícita de no causalidad.
- Eventos futuros, en curso o cancelados: sin resultados históricos.
- Zona horaria `Europe/Madrid` con utilidades existentes de DST/fechas.

### Datos y páginas (`src/server-functions/events.ts`, `src/app/eventos*`)

- Loaders `getCityEventsIndexData`, `getCityEventYearData`, `getCityEventDetailData`
  con `createServerFn`, consultas cacheadas a agregados y degradación a vacío si fallan
  BD/Redis (sin inventar cifras).
- `/eventos`: índice por año y categoría, metodología, límites y enlaces.
- `/eventos/:year`: listado anual por meses, notas del año, archivo complementario y
  estado claro si el año no tiene calendario.
- `/eventos/:year/:slug`: contexto, fechas y fuentes enlazadas, verificación, indicadores
  destacados con cobertura, gráfico comparativo CSS, distribución horaria, estaciones
  destacadas, limitaciones, ediciones anteriores, informe mensual relacionado, eventos
  relacionados, `ShareButton`, JSON-LD (`Event`/`Place` solo si verificado,
  `BreadcrumbList`), canonical, OG, migas y `noindex` para futuros/pendientes.

### Integración

- `appRoutes.events()`, `eventYear()`, `event()`; registro en `routes.ts` y sitemap
  (índice y años; detalle solo si `isCityEventIndexable`: completado y verificado).
- Grupo «Acontecimientos» en el buscador global con fechas, categoría y festivo.
- Enlace «Ver ficha del acontecimiento» en los eventos del informe mensual cuando
  coincide con una ficha del calendario.
- Acceso desde la portada (tarjeta «Descubre la ciudad») y pie/buscador.
- `route_key` de analítica (`events`, `events_year`, `event_detail`).

## 4. Archivos

- `src/lib/city-events.ts`, `src/lib/city-event-analysis.ts`
- `src/server-functions/events.ts`, `src/server-functions/informes-month.ts`
- `src/app/eventos/index.tsx`, `src/app/eventos.$year.tsx`,
  `src/app/eventos.$year.$slug.tsx`
- `src/components/EventSource.tsx` (componente de fuentes)
- `src/app/informes.$month.tsx` (enlace a ficha), `src/lib/global-search.ts`,
  `src/app/sitemap[.]xml.ts`, `src/lib/routes.ts`
- `tests/city-events.test.ts`, `tests/city-events-analysis.test.ts`

## 5. Migraciones necesarias

Ninguna.

## 6. Impacto en rendimiento

- Calendario estático en memoria.
- Una carga de filas diarias y una horaria por detalle mediante caché existente
  (`withCache`), acotadas por el rango del evento y su ventana de comparación; sin
  escanear `StationStatus`. Estado vacío si no hay BD/Redis.

## 7. Pruebas ejecutadas

- `tests/city-events.test.ts` y `tests/city-events-integration.test.ts`: 2 archivos, 19
  pruebas en verde el 2026-12-30 (`bunx vitest run tests/city-events.test.ts
  tests/city-events-integration.test.ts`), incluidas fechas, festivos trasladados, Pascua,
  rangos multi-día, 2027 con festivos locales y trasladados, deduplicación con archivo de
  prensa, estados y verificación.
- `tests/city-events-analysis.test.ts` (13): futuro sin resultados, días incompletos,
  comparación con días equivalentes anteriores/posteriores, exclusión de otros eventos,
  DST, división por cero, variación porcentual vs absoluta, cobertura insuficiente y
  evolución horaria.
- `bun run lint` sin errores; `bunx vitest run tests/city-events*.test.ts` en verde.

## 8. Verificación de fuentes (30 de diciembre de 2026)

Consultas realizadas el `2026-12-30` con `curl`/`pdftotext` sobre fuentes oficiales
directas. Las URLs y citas siguientes son la evidencia contrastable de las cuatro entradas
que estaban pendientes y de los festivos de 2027 añadidos.

### Entradas pendientes de 2026

- **Vacaciones escolares de Semana Santa** (`vacaciones-escolares-semana-santa`,
  30 de marzo–6 de abril de 2026):
  - BOA, *Resolución de 29 de abril de 2025, del Director General de Planificación, Centros
    y Formación Profesional, por la que se aprueban los calendarios escolares de los cursos
    2025-2026 y 2026-2027* (BOA nº 88, 12 de mayo de 2025, csv `BOA20250512020`):
    <https://www.boa.aragon.es/cgi-bin/EBOA/BRSCGI?CMD=VEROBJ&MLKOB=1392479120808>.
    Evidencia textual (apartado Séptimo.3.b): «Semana Santa: comprenderán desde el lunes 30
    de marzo de 2026 hasta el lunes 6 de abril de 2026, ambos incluidos».
  - Contraste complementario: PDF resumen del calendario escolar 2025-2026
    <https://educa.aragon.es/documents/20126/2820569/Calendario+Escolar+2025_2026.pdf> y
    página del Gobierno de Aragón <https://educa.aragon.es/calendario-escolar> (consultadas
    el 2026-12-30).
- **Inicio del curso escolar** (`inicio-curso-escolar`, 8 de septiembre de 2026):
  - Misma Resolución de 29 de abril de 2025 (BOA nº 88):
    <https://www.boa.aragon.es/cgi-bin/EBOA/BRSCGI?CMD=VEROBJ&MLKOB=1392479120808>.
    Apartado Undécimo: «Las actividades lectivas del tercer curso de las enseñanzas de
    Primer ciclo de Educación Infantil en CEIP, CPI, y CRA, del segundo ciclo de Educación
    Infantil, Educación Primaria, Educación Especial y Educación Secundaria Obligatoria se
    iniciarán el martes 8 de septiembre de 2026». Bachillerato comienza el 9 de septiembre
    y la FP presencial el 10 de septiembre; la ficha describe ese alcance por etapas.
- **Inicio de clases universitarias** (`inicio-clases-universitarias`, 7 de septiembre de
  2026):
  - Universidad de Zaragoza, *Acuerdo de 4 de marzo de 2026, del Consejo de Gobierno, por
    el que se aprueba el calendario académico del curso 2026-2027*:
    <https://academico.unizar.es/sites/academico/files/archivos/ficheros/vgacad/acuerdo_calendario_26-27.pdf>.
    Evidencia textual (apartado Quinto, modelos general y sucesivo): «Las clases darán
    comienzo el 7 de septiembre de 2026». Página oficial:
    <https://academico.unizar.es/calendario-academico/calendario>. La URL antigua
    `https://www.unizar.es/estudiantes/calendario-academico` devolvía 404 y se sustituyó.
- **Final Six de la Euroliga Femenina** (slug conservado `final-four-baloncesto`,
  15–19 de abril de 2026, Pabellón Príncipe Felipe de Zaragoza):
  - FIBA, *Everything you need to know about the EuroLeague Women Final Six 2026*:
    <https://www.fiba.basketball/en/events/euroleague-women-25-26/news/everything-you-need-to-know-about-the-euroleague-women-final-six-2026>.
    Evidencia textual: «This year's Final Six is one again being held at the renowned
    Principe Felipe Arena in Zaragoza. It will take place between April 15-19».
    Copia de archivo consultada:
    <http://web.archive.org/web/20260411185608/https://www.fiba.basketball/en/events/euroleague-women-25-26/news/everything-you-need-to-know-about-the-euroleague-women-final-six-2026>.
  - FIBA, *EuroLeague Women Final Six tip-off times finalized* («The end-of-season finale
    takes place from April 15-19»; cuartos el miércoles 15 de abril, semifinales el viernes
    17 y final/tercer puesto el domingo 19):
    <https://www.fiba.basketball/en/events/euroleague-women-25-26/news/euroleague-women-final-six-tip-off-times-finalized-elw-25-26>
    (copia de archivo:
    <http://web.archive.org/web/20260422024618/https://www.fiba.basketball/en/events/euroleague-women-25-26/news/euroleague-women-final-six-tip-off-times-finalized-elw-25-26>).
  - FIBA, *Zaragoza announced as multi-year host for EuroLeague Women Final Six*
    (2 de diciembre de 2024; Príncipe Felipe como sede hasta 2026-27):
    <https://about.fiba.basketball/en/regions/europe/news/zaragoza-announced-as-multi-year-host-for-euroleague-women-final-six>.
    Ayuntamiento de Zaragoza (2 de diciembre de 2024; confirma la denominación «Final Six»
    y las ediciones 2025, 2026 y 2027):
    <https://www.zaragoza.es/sede/servicio/noticia/336789>.
  - Denominación corregida: «Final Six» / «Final Six de la Euroliga Femenina», no «Final
    Four».

### Festivos de 2027

- **BOE**: *Resolución de 8 de octubre de 2026, de la Dirección General de Trabajo, por la
  que se publica relación de fiestas laborales para el año 2027* (BOE nº 254, 13 de octubre
  de 2026, `BOE-A-2026-21254`):
  <https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-21254>. Confirma el calendario
  nacional y autonómico; en la columna de Aragón figura el 16 de agosto como «Lunes
  siguiente a asunción de la Virgen» (fiesta nacional respecto de la que no se ha ejercido
  la facultad de sustitución).
- **BOA, Decreto 163/2026, de 9 de septiembre** (BOA nº 180, 16 de septiembre de 2026):
  <https://www.boa.aragon.es/cgi-bin/EBOA/BRSCGI?CMD=VEROBJ&MLKOB=1466225130707>.
  Evidencia textual: «al coincidir la festividad del día 15 de agosto "Asunción de la
  Virgen" con domingo, se ha trasladado al lunes, día 16 de agosto de 2027»; el listado
  incluye «16 de agosto, lunes, en sustitución del día 15, domingo, Asunción de la Virgen».
  Se añade `asuncion-de-la-virgen-trasladada` (16 de agosto, ámbito autonómico).
- **BOA, Resolución de 13 de noviembre de 2026** (BOA nº 230, 27 de noviembre de 2026),
  fiestas locales de 2027 en los municipios de Zaragoza:
  <https://www.boa.aragon.es/cgi-bin/EBOA/BRSCGI?CMD=VEROBJ&MLKOB=1476882940808>.
  Evidencia textual en el anexo de la provincia de Zaragoza: «Zaragoza. 29 de enero y 5 de
  marzo. San Valero y Cincomarzada». Se añaden `san-valero` (29 de enero) y `cincomarzada`
  (5 de marzo), ambos con ámbito local.
- **Nager.Date** <https://date.nager.at/api/v3/PublicHolidays/2027/ES> también incluye el
  16 de agosto para `ES-AR`; se usa como contraste, no como única fuente de los festivos
  añadidos.
- Sin fuente publicada aún para las Fiestas del Pilar 2027 ni otros eventos de 2027: se
  mantienen fuera del calendario. El calendario escolar 2026-2027 del BOA ya fija
  vacaciones de Semana Santa del 25 de marzo al 2 de abril de 2027, pero no se añadió una
  entrada educativa de 2027 en esta tarea.

## 9. Limitaciones y trabajo pendiente

- Las cuatro fechas de 2026 antes pendientes quedan verificadas; no hay entradas
  `pending` en el calendario actual.
- Se conserva el slug `final-four-baloncesto` para preservar la URL existente aunque la
  denominación oficial sea «Final Six de la Euroliga Femenina». Si se decide alinear el
  slug, debe hacerse con una redirección 301 desde la URL antigua.
- Las pruebas que asumían entradas pendientes se actualizaron con fixtures sintéticos y
  expectativas de eventos verificados; ahora `inicio-curso-escolar` y
  `final-four-baloncesto` son indexables.
- El análisis usa agregados existentes y asigna barrios mediante GeoJSON de distritos
  + coordenadas de estación; si faltan distritos, expone la limitación y no inventa
  desglose por barrio.
- Las filas por estación se agrupan por día local desde agregados horarios. La
  retención y el recuento de estaciones activas limitan las comparaciones históricas
  (ver `12-revision.md`).
- No se ha añadido `Event` JSON-LD para eventos futuros sin verificación (por diseño).
- Revisar en 2027 las fechas locales/autonómicas ya publicadas y publicar el calendario de
  2028 cuando exista fuente oficial.
