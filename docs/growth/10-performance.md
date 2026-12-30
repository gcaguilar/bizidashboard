# Rendimiento y escalabilidad

## 1. Situación inicial

- Carga excelente documentada previamente (LCP ~0,5 s en frío, CLS 0,01).
- Mapas con carga diferida (`React.lazy` + IntersectionObserver) y caché HTTP.
- Agregados históricos en `DailySystemStat`, `DailyStationStat`, `HourlyStationStat`,
  `StationCriticalEpisode`, `MonthlyReportSnapshot`; Redis para caché; informes
  sellados sin expiración y snapshot Postgres L2.
- `rebalancing-prewarm` mantiene caliente la agregación de redistribución.

## 2. Decisiones de las nuevas funcionalidades

- **Destinos:** reutiliza `fetchStations` y las funciones cacheadas de perfiles/demanda;
  sin consultas nuevas a `StationStatus`; sin N+1 (una carga de red y un filtrado en
  memoria para los 5 destinos); sin cargar MapLibre en la página.
- **Descubrimientos:** reglas deterministas sobre agregados y catálogo cacheado en
  Redis; job diario con lock que precalcula candidatos. El detalle es de solo lectura y
  nunca regenera meses en frío; el índice puede regenerar el mes por defecto si falta
  caché. Si Redis/BD fallan, la API responde estado degradado/503 de forma explícita.
- **Acontecimientos:** calendario estático verificado; análisis calculado a partir de
  agregados diarios/horarios cacheados con resultados limitados a los eventos del año y
  ventanas de comparación acotadas; sin escanear `StationStatus` por visita.
- **Sitemap:** solo incluye destinos/eventos con contenido editorial suficiente y
  descubrimientos indexables de catálogo sano; la cobertura estadística se explica en
  cada ficha.

## 3. Presupuesto y objetivos

- LCP < 2,5 s, INP < 200 ms, CLS < 0,1 (medidas de laboratorio con `qa:vitals` y de
  usuarios reales vía PostHog `$web_vitals`, documentadas por separado).
- Nuevas páginas no añaden dependencias ni librerías de mapas/gráficos pesadas; los
  gráficos son SVG/CSS o los componentes ya instalados.
- Se mantiene la caché HTTP de portada y las cabeceras de caché de rutas existentes.

## 4. Limitaciones y seguimiento

- El catálogo de descubrimientos sin tabla propia se recalcula y cachea; si crece el
  histórico editorial se valorará persistencia aditiva en Postgres.
- Las páginas de eventos y descubrimientos deben vigilar el número de consultas por
  petición con los mismos patrones cacheados existentes; cualquier regresión debe
  corregirse antes de ampliar tipos.
- Medición de laboratorio local con `scripts/growth-vitals.mjs` (Chromium, sin
  throttling, 6 rutas): LCP entre ~120 y ~230 ms y CLS 0; INP no medido sin interacción.
  Son cifras de laboratorio y no sustituyen Core Web Vitals de campo. Medición real
  pendiente tras despliegue con dataset representativo.
