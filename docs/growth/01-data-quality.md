# Calidad de datos, identidad y terminología

## 1. Situación inicial (auditoría)

- **Identidad:** `BRAND_NAME`, `SYSTEM_NAME` y `CITY_NAME` ya son configurables por entorno
  (`src/lib/instance-config.ts`, `src/lib/site.ts`). No quedan textos hardcodeados de
  «DatosBizi» en `src/`; el despliegue de Zaragoza debe fijar `BRAND_NAME=DatosBizi` y el
  catálogo aporta `CITY_NAME=Zaragoza` y `SYSTEM_NAME=bici pública`. No se requiere cambio
  estructural en esta entrega; se mantiene la separación software/instancia.
- **Comparación temporal:** `src/lib/temporal-comparison.ts` normaliza meses en curso
  comparando los mismos días disponibles y bloquea comparaciones cuando faltan muestras;
  `src/lib/report-balance.ts` redacta el balance con lenguaje prudente. Se conserva y se
  reutiliza en descubrimientos y eventos.
- **Actividad:** `src/lib/product-copy.ts` define la unidad del índice de actividad
  (`activityIndexUnits`: total, por día, por mes) y aclara que no son viajes oficiales. El
  término «viajes» sigue presente en nombres de rutas SEO existentes; no se renombran URLs.
  Las nuevas funcionalidades usarán «actividad estimada» / «movimientos estimados».
- **Cobertura:** `src/lib/data-state.ts` distingue `loading`, `empty`, `no_coverage`,
  `partial`, `stale`, `error`, `ok`. El registro central añade estados explícitos para
  datos insuficientes o provisionales y umbrales configurables por frecuencia real de
  recogida sin modificar el contrato de `data-state`.
- **Festivos y eventos:** `SERVICE_CALENDAR_JSON` permite configurar festivos y eventos por
  instancia; por defecto incluye festivos nacionales fijos y Semana Santa calculada. El
  archivo de prensa (`src/lib/zaragoza-archive.ts`) aporta fuentes verificables de eventos
  de Zaragoza, y el informe mensual ya los incorpora (commit `3c9a09ad`).
- **Barrios:** `buildStationDistrictMap` asigna estaciones por polígono GeoJSON. Las
  estaciones fuera de los límites o sin GeoJSON no pertenecen a ningún barrio; la suma de
  barrios puede ser menor que el total de la red. No es un error de dato, pero debe
  explicarse y, cuando aplique, mostrarse como «sin barrio asignado».

## 2. Decisiones de esta entrega

1. **No introducir una migración de base de datos** para las nuevas funcionalidades de
   crecimiento. Descubrimientos y análisis de eventos se calculan de forma determinista a
   partir de agregados existentes y se cachean en Redis; son reproducibles e idempotentes.
2. **Reutilizar `temporal-comparison` y utilidades de formato/tiempo** (`format.ts`,
   `months.ts`, `timezone.ts`, `dst.ts`) en lugar de duplicar reglas de comparación.
3. **Puerta de calidad antes de publicar:** todo hallazgo o análisis exige cobertura mínima
   y días completos; una ausencia de muestras nunca se interpreta como actividad cero.
4. **Lenguaje prudente:** actividades estimadas, nunca viajes oficiales; variaciones en
   porcentaje o puntos porcentuales según corresponda; ninguna atribución causal.
5. **Registro de métricas:** las definiciones existentes (`product-copy`, `MetricEvidence`,
   `ActivityIndexHint`, metodología) se consideran la base; las nuevas páginas enlazarán a
   metodología y mostrarán su propia ficha de método/cobertura sin inventar nuevas escalas.
6. **Estados de cobertura en nuevas superficies:** `completo`, `parcial`, `insuficiente`,
   `provisional`, `sin datos`, con la misma semántica que `data-state` y umbrales visibles
   en el detalle del hallazgo/evento.

### Implementación P0 de esta entrega

- `src/lib/metric-registry-coverage.ts` define los cinco estados visibles (`complete`,
  `partial`, `insufficient`, `provisional`, `no_data`; etiquetas en español e inglés),
  su equivalencia explícita con `DataState` y la evaluación con umbrales configurables.
  La frescura y las muestras esperadas se derivan de la cadencia real observada
  (`pollsLast24Hours` / `observedIntervalMinutes` / `expectedSamplesPerDay`).
- `src/lib/metric-registry.ts` reúne las fichas centrales de las métricas reales: índice
  de actividad (total, diario, mensual), actividad por estación y por 100 anclajes,
  disponibilidad y ocupación actual, equilibrio de red, tiempo con problemas, servicio en
  hora punta, horas de fricción, episodios críticos, equilibrio diario, ocupación mensual
  y comparación de acontecimientos. Cada ficha declara identificador, tipo de dato,
  unidad, fórmula real, fuente, ventana, límites y cobertura explícita; las unidades y el
  vocabulario de actividad se toman de `product-copy`, y los umbrales base de
  `DEFAULT_INSIGHT_QUALITY`.
- `src/app/metodologia.tsx` incorpora `src/app/metodologia/_components/MetricRegistrySection.tsx`,
  que muestra el vocabulario de producto, la leyenda de estados de cobertura y las fichas
  de método en español o inglés según el locale activo. No se añaden claves nuevas al
  diccionario i18n ni se cambian contratos de rutas, API o datos.
- Pruebas nuevas en `tests/metric-registry.test.ts` y
  `tests/metric-registry-methodology.test.tsx`: unicidad y contenido de fichas en ambos
  idiomas, reutilización de unidades/umbrales reales, mapeo con `data-state`, estados
  `insuficiente`/`provisional`, cadencia observada, puerta de eventos y render de la
  sección de metodología. Ejecutadas junto a las pruebas existentes de metodología:
  4 archivos y 24 pruebas en verde.

## 3. Archivos relacionados

- `src/lib/instance-config.ts`, `src/lib/site.ts`, `src/lib/product-copy.ts`
- `src/lib/temporal-comparison.ts`, `src/lib/report-balance.ts`
- `src/lib/data-state.ts`, `src/lib/service-calendar.ts`, `src/lib/zaragoza-archive.ts`
- `src/lib/metric-registry.ts`, `src/lib/metric-registry-coverage.ts`
- `src/app/metodologia.tsx`, `src/app/metodologia/_components/MetricRegistrySection.tsx`
- `src/lib/insights/*` (nuevo, entrega de descubrimientos)
- `src/lib/city-events.ts`, `src/lib/city-event-analysis.ts` (nuevo, entrega de eventos)
- `tests/metric-registry.test.ts`, `tests/metric-registry-methodology.test.tsx`

## 4. Pruebas y limitaciones

- Las salvaguardas estadísticas se prueban en `tests/insights*.test.ts` y
  `tests/city-events*.test.ts`.
- El registro central ya existe y se muestra en `/metodologia`; las nuevas superficies
  pueden enlazar a esa página y reutilizar `evaluateMetricCoverage` en lugar de duplicar
  umbrales. No se han modificado `MetricEvidence`, `ActivityIndexHint` ni los loaders de
  descubrimientos/eventos en esta entrega acotada.
- Limitación conocida: los estados `insuficiente` y `provisional` están disponibles y
  aplicados en el registro y la metodología, pero extender su uso a todos los consumidores
  históricos y a las fichas de descubrimientos/eventos requiere una pasada transversal
  posterior. Hasta entonces, `MetricEvidence` mantiene su contrato actual.
- No se han ejecutado migraciones, build ni commit en esta entrega.
