# Barrios y comparativas

## 1. Situación inicial

Existen `/estadisticas/barrios` y `/estadisticas/barrios/:districtSlug` con estaciones,
bicis y huecos actuales, índice de actividad medio, riesgo medio de disponibilidad,
estaciones destacadas y enlaces a otros barrios. El comparador `/comparar` permite
comparar barrios manualmente con estado en query string, pero es `noindex` y no tiene
URLs permanentes por comparativa.

## 2. Cambios realizados en esta entrega

- **Enlaces a destinos del barrio:** la ficha de barrio muestra los destinos publicados
  cuyo `districtSlug` coincide, con enlace a `/destinos/:slug`.
- **Reutilización:** los destinos enlazan de vuelta a la ficha de estación y el barrio
  queda conectado con el grafo Portada → Destinos → Estaciones → Barrios.
- **Datos explicados:** la ficha mantiene la distinción entre actividad estimada y
  viajes, y el índice de actividad usa `ActivityIndexHint`.

## 3. Comparativa compartible

`src/app/comparar_.barrios.$a.$b.tsx` ofrece `/comparar/barrios/:a/:b` sin
modificar el comparador interactivo. La pareja se ordena con 308 y los duplicados
devuelven 404. Ambas respuestas se comprobaron en local. Las combinaciones quedan
en `noindex, follow` y fuera del sitemap. `src/server-functions/district-comparison.ts`
y `src/lib/district-comparison.ts` reutilizan rankings, perfiles de 30 días y
demanda diaria de 90 días. Si falta alguna estación en un ranking del barrio,
se oculta la métrica afectada. Sin migraciones. Pruebas: `tests/district-comparison*.test.ts`.

## 4. Ficha de barrio ampliada (P1)

La ficha `/estadisticas/barrios/:districtSlug` mantiene sus indicadores actuales y añade
tres bloques calculados con los mismos agregados cacheados que la comparativa:

- **Indicadores normalizados y mediana de la ciudad:** ocupación actual, actividad media
  por estación, actividad por 100 anclajes, horas medias sin servicio por estación, tiempo
  con problemas, disponibilidad en hora punta (`07:00–09:59` y `17:00–19:59`, hora local)
  y actividad diaria por estación. Cada fila muestra el valor del barrio, la mediana de
  los barrios con dato en el mismo periodo, la diferencia y el tamaño de muestra. Las
  series sin cobertura o con rankings incompletos se muestran como «Sin datos»; nunca se
  rellenan con cero.
- **Evolución mensual:** actividad media por estación-día y ocupación media por mes con
  una ventana de hasta 12 meses (`DailyStationStat`, consulta agregada única y caché
  Redis versionada por rollups; fallback a la serie de 90 días con estado partial).
  Cada mes incluye su cobertura
  (estaciones observadas, días y ratio) y la mediana de ciudad de los barrios con
  cobertura suficiente. El mes en curso se marca como provisional. Solo se muestra la
  evolución completa si hay al menos dos meses con evidencia suficiente (ratio de
  estación-día ≥ 50 %); si no, se explican los motivos y la cobertura observada.
- **Fiabilidad experimental 0–100:** se calcula únicamente cuando hay evidencia
  suficiente y se publica con fórmula, periodo y cobertura:
  - `puntuación = 100 × (0,35 × bicis + 0,25 × huecos + 0,25 × hora punta + 0,075 × episodiosEmpty + 0,075 × episodiosFull)`
  - `bicis`: proporción ponderada de horas-estación sin quedarse vacía (`1 − emptyShare`).
  - `huecos`: proporción ponderada de horas-estación sin quedarse llena (`1 − fullShare`).
  - `hora punta`: proporción de horas-estación con servicio en las franjas punta.
  - `episodiosEmpty`/`episodiosFull`: cada tipo se calcula como
    `1 − (0,7 × media + 0,3 × máxima) / 120` (minutos), acotado 0–1 y ponderado por
    número de episodios. Fuente: `StationCriticalEpisode` agrupado por `kind` en una
    consulta cacheada; sin fuente no se publica puntuación.
  - Metodología `district-reliability-v2`; sin valores 0 inventados si falta la fuente.
  - Evidencia mínima: al menos 60 % de las estaciones del barrio con perfil horario,
    24 muestras horarias por estación con perfil, muestras en hora punta y agregado de
    episodios críticos disponible.
  - Periodo: perfiles horarios y episodios de los últimos 30 días; snapshot actual.
  - La puntuación es experimental y no debe presentarse como evaluación contractual del
    operador ni como garantía de servicio.

### Datos, caché y límites

- `src/lib/district-reliability.ts` contiene el modelo puro (indicadores, mediana,
  evolución mensual, fiabilidad y formato) y reutiliza constantes, tipos y datos de
  `src/lib/district-comparison.ts`. `src/lib/district-reliability-server.ts` carga una
  sola vez los agregados de red cacheados (`fetchStations`, perfiles horarios de 30 días,
  demanda diaria de 90 días, rankings y un único agregado de episodios críticos por red,
  cacheado con la versión de rollups). No hay consultas por estación ni se añaden
  consultas al cliente.
- El loader `getPublicDistrictPageData` sigue devolviendo 404 para barrios desconocidos y
  degrada a datos básicos si falla el cargador ampliado. Los enlaces compartibles a
  `/comparar/barrios/:a/:b` se conservan sin cambios.
- Límites: la evolución mensual cubre como máximo 12 meses y exige 50 % de
  estación-día por mes y al menos 2 meses suficientes; no incluye el porcentaje de
  problemas mensual. La asignación de estaciones depende del GeoJSON de distritos y
  excluye las que quedan fuera de sus límites; los episodios tienen ventana acotada a
  90 días y la puntuación no se publica con cobertura parcial o sin fuente de episodios.
- Componentes: `src/app/estadisticas/barrios/_components/DistrictInsightsSections.tsx`.
- Pruebas específicas: `tests/district-reliability.test.ts`,
  `tests/district-reliability-server.test.ts` y
  `tests/district-reliability-loader.test.ts`, además de las pruebas previas de
  `tests/district-comparison*.test.ts`. Resultado local: 31 pruebas correctas en 6
  archivos (Vitest específico, sin build ni commit).

## 5. Trabajo pendiente (documentado en ROADMAP)

- La indexación selectiva de comparativas requiere validar cobertura y contenido diferencial por pareja; hoy son `noindex`.
- Estaciones con mejora/empeoramiento relevantes dentro de la ficha de barrio (hoy la
  comparativa enlaza al detalle y el motor de descubrimientos cubre el cambio de barrio).
- Ampliar la evolución mensual más allá de 12 meses o añadir porcentaje mensual de
  problemas requeriría nuevos agregados; actualmente se cubre con `DailyStationStat` sin
  migración.

La indexación selectiva requiere validar cobertura y contenido diferencial por pareja.
