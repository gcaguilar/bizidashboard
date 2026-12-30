# ROADMAP — Crecimiento DatosBizi

Actualizado: 2026-12-30

**Última revisión:** [correcciones auditadas](16-audit-fixes.md).
Las casillas indican implementación y validación local; staging y separación del WIP siguen pendientes.

## Contraste con `origin/main` y criterios de cierre

El 30 de diciembre de 2026, `git fetch origin main` y `git merge --ff-only origin/main`
confirmaron que `a2b20759` ya estaba incluido en `main` local (`3c9a09ad`).
El commit local aporta el archivo de prensa y el contexto de informes que utilizan
los cambios de crecimiento. Estos cambios siguen sin confirmar. Las pruebas siguientes
corresponden al árbol de trabajo local, incluidos los cambios de entorno.

### Prioridad alta: antes de publicar

- [x] Separar el WIP de entorno de los cambios de crecimiento:
  rama `wip/env-migration` (commit `999106fa`) para .env/config/scripts de entorno y
  rama `feat/growth-observatory` para crecimiento, partiendo de `3c9a09ad` con prensa.
  No se ha hecho push ni merge a main.
- [x] Resolver los cuatro errores iniciales de TypeScript y el aviso de lint.
  `scripts/migrate-env.d.mts` acompaña al script local de entorno.
- [x] Comprobar la consulta de eventos en PostgreSQL 17 y la caché en Redis 7
  locales y desechables. Con 10 estaciones sintéticas y 50.650 filas horarias,
  `/eventos/2026/cincomarzada` devolvió 1920 puntos diarios (10 × 24 × 8)
  tanto para el evento como para la referencia. Redis almacenó las tres claves v3.
- [ ] En staging, contrastar el 90 % por hora
  con el tamaño histórico de la red, la retención de 365 días y cambios de horario.
- [x] Playwright: 19 recorridos de destinos, eventos y descubrimientos en Chromium
  local, con pruebas de teclado, móvil, escritorio y temas. Los casos con catálogo
  dependen de los datos disponibles. La última ejecución en paralelo pasó completa.
- [ ] Forzar el 503 y un catálogo con hallazgos, probar otra ciudad en navegador
  y medir rendimiento en frío y caliente.
- [x] `growth-indexability.ts` comparte criterios editoriales entre robots y sitemap:
  destinos publicados con contenido, coordenadas y radio válidos; eventos finalizados
  y verificados con fuente y descripción. Los índices necesitan una ficha apta.
  La indexabilidad editorial no acredita cobertura estadística.

### Prioridad media: completar las entregas A–D

- [x] Validar documentalmente los cinco destinos con OSM/Nominatim y GBFS oficial:
  objetos OSM exactos, radios revisados y entre 7 y 18 estaciones por destino
  (`17-destination-validation.md`).
- [ ] Comprobar sobre el terreno los cinco destinos y sus radios (requiere visita física).
- [x] Verificar las cuatro entradas pendientes de 2026 y los festivos 2027 documentados.
- [x] Enlazar desde el archivo de prensa a las fichas coincidentes en Zaragoza.
- [x] Sugerencias globales de portada y búsqueda localizada (fichas/portada siguen en español salvo destinos y estación).
- [x] Conectar `event_impact` con el calendario público y las fichas de evento.
- [x] Activar destinos en inglés y conectar OG dinámico en páginas compartibles.
- [x] Traducción inglesa de portada, barrios, eventos, informes, descubrimientos,
  comparativa de barrios, `/comparar` interactivo, `/explorar`, exportaciones API de
  informes y texto dibujado en tarjetas OG. `feat/growth-residuals` (2026-12-30).
- [x] Privacidad de analítica verificada en pruebas de consentimiento/rechazo; ampliar a aceptación con PostHog configurado en staging.
- [x] Archivo de descubrimientos con retirada inmediata y snapshots versionados en Redis; falta respaldo persistente y validación staging.

Validación integrada final: 291 archivos correctos, 1 omitido; 1907 pruebas correctas
y 9 omitidas. Compilación, TypeScript, lint y `git diff --check` correctos.
Playwright de crecimiento: 28 correctas, 1 omitida. La suite Playwright completa
queda pendiente con dataset realista de staging; en el entorno sintético las specs
previas de dashboard/smoke carecen de informes y datos de red. El alcance pendiente
figura en «Ampliaciones».

## Entrega 0 — Auditoría y plan

- [x] Inspeccionar arquitectura, rutas, SEO, analítica, jobs y tests existentes.
- [x] Escribir `docs/growth/00-audit.md`.
- [x] Adaptar el plan original al repositorio (`docs/growth/PLAN.md`).
- [x] Crear este seguimiento.

## Entrega 1 — Destinos piloto

- [x] Modelo y utilidades puras de destinos y distancias.
- [x] Loader de destinos con estaciones cercanas y degradación.
- [x] Índice `/destinos` y detalle `/destinos/:slug` (5 pilotos).
- [x] SEO, JSON-LD `Place`, migas, compartir y tests.
- [x] Integración en rutas, sitemap y buscador.

## Entrega 2 — Motor de descubrimientos

- [x] Tipos, scoring de relevancia y puerta de calidad.
- [x] Reglas deterministas con salvaguardas estadísticas y tests.
- [x] Fuente de agregados, caché Redis y job de regeneración.
- [x] Páginas `/descubre` y detalle con slug determinista.
- [x] Garantizar lectura tras regeneración y retirada inmediata (snapshots Redis versionados, sin TTL; respaldo de Redis pendiente en staging).
- [x] Integración en rutas, sitemap, buscador y portada.

## Entrega 3 — Calendario de acontecimientos

- [x] Calendario 2026–2027 con fuentes y estado de verificación por entrada.
- [x] Análisis comparativo con días equivalentes y tests.
- [x] Páginas `/eventos`, `/eventos/:year` y detalle.
- [x] Integración en rutas, sitemap, buscador e informes.

## Entrega 4 — Integración y validación

- [x] Registro de rutas y sitemap con criterios de calidad.
- [x] Buscador global ampliado (destinos, eventos, descubrimientos).
- [x] Portada con «¿Sabías que…?» y accesos.
- [x] Analítica de nuevas superficies y documentación.
- [x] Lint, tests y build en verde; documentación de cierre.

## Pendiente para siguientes entregas

### Segunda revisión

- [x] Evitar consultas en búsquedas vacías y ocultar grupos locales fuera de Zaragoza.
- [x] Normalizar rutas en analítica antes de clasificar enlaces con idioma, filtros o fragmentos.
- [x] Aplicar el estado de frescura en destinos y FAQ; ocultar totales si alguna estación tiene fecha futura, inválida o de más de diez minutos.
- [x] Unificar publicación y estados de error de `/descubre` y sus fichas.
- [x] Validar con fixtures la cobertura por hora en jornadas de 23, 24 y 25 horas.
- [x] Validación local repetida tras la integración (resultados arriba).
- [ ] Verificar PostgreSQL, Redis, estados HTTP y presentación en navegador en staging.

### Ampliaciones

- [x] Comparativa compartible `/comparar/barrios/:a/:b` enlazada desde fichas, sin indexación.
- [x] Evolución, mediana de ciudad e indicadores de fiabilidad en fichas de barrio (con límites documentados de ventana y episodios).
- [x] Widgets insertables `/embed/*` con orígenes explícitos, CSP estricta y rate limit.
- [x] Imágenes OG dinámicas conectadas para barrio, informe, descubrimiento, destino y evento.
- [x] Registro central de métricas extendido con estados `insufficient`/`provisional`,
  mapeo `DataState`, `DataStateNotice`/`MetricEvidence` y superficies históricas de
  estación, destinos, eventos, descubrimientos e informes.
- [x] Descubrimientos históricos sin `copyEn` se reconstruyen en inglés desde campos
  estructurados; narrativas manuales desconocidas de informes usan aviso inglés neutro.
- [x] Evolución mensual de barrios ampliada a 12 meses y episodios críticos separados
  en vacío/lleno con fiabilidad v2 y fórmula explícita.
- [ ] Validar en staging con Redis persistente, PostgreSQL y dataset realista.


## Cierre de la iteración de traducciones y validación (2026-12-30)

- Rama de crecimiento: `feat/growth-observatory`; WIP de entorno aislado en
  `wip/env-migration` (`999106fa`).
- Rutas inglesas activadas: portada, metodología, estaciones, destinos, barrios y
  comparativa permanente, eventos (índice/año/ficha), informes (archivo/ficha),
  descubrimientos (índice/ficha).
- Validación documental de destinos: OSM/Nominatim y GBFS oficial (276 estaciones);
  ver `17-destination-validation.md`.
- Pruebas locales: Vitest completo en verde; nuevos e2e de superficies inglesas;
  pendiente suite Playwright antigua con dataset realista de staging.
- No se ha hecho push, merge, migración ni despliegue.


## Remates 2026-12-30 (rama `feat/growth-residuals`)

- Exportaciones `/api/reports` aceptan `?locale=en` o `X-Report-Locale: en` (default
  español compatible), incluyendo CSV/JSON/PDF.
- OG `/api/og/growth` admite `locale=en`; los textos dibujados de barrio, informe,
  descubrimiento, destino y evento se localizan.
- `/comparar` y `/explorar` tienen versión inglesa completa y patrones `/en` activos.
- Descubrimientos antiguos sin `copyEn` generan título/resumen/interpretación/metodología
  y gráficos en inglés desde datos estructurados. Textos manuales desconocidos de
  informes no muestran español en inglés; conservan original internamente.
- Cobertura histórica: estados `insufficient`/`provisional` centralizados y aplicados.
- Barrios: evolución mensual de hasta 12 meses; fórmula de fiabilidad v2 con episodios
  vacío/lleno separados:
  `100 × (0,35 bicis + 0,25 huecos + 0,25 hora punta + 0,075 empty + 0,075 full)`.
- Validación local: 314 archivos de prueba correctos, 1 omitido; 2072 pruebas correctas,
  9 omitidas; TypeScript, lint, build y diff-check correctos (build se repite tras los
  remates). Persisten pendientes de staging, visita física de destinos y persistencia
  Redis respaldada.
