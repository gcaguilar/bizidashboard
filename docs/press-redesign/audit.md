# Auditoría previa
No hay AGENTS.md en main. Revisados README, CONTEXT, package.json y workflows. Vite/TanStack Start, PostgreSQL por instancia. CI en PR con DB de pruebas. Publicación de imágenes excluye PR.
 
Funcionalidad | Componente actual | Fuente de datos | Ubicación futura | Acción
---|---|---|---|---
Fecha, cifras, incidencias, equivalentes | prensa.tsx, PressHistory | getPressYear, DailyStationStat UTC, caché ciudad/año/día 1 h | Archivo | separar
Calendario, filtros, CSV | PressHistory, eventos/index | press-calendar.server, city-events | Eventos y selector en Archivo | reutilizar
Especiales | PressHistory | specialReport | Informes | extraer
Rankings | PressHistory | rankings, Station, distritos | Estadísticas | separar
SVG, CSV, citas y enlaces | Chart, PressCopyButton | lib/csv, press-briefing | cada consulta | conservar
Hallazgos | PressInsightsSection, descubre | insights/catalog | Prensa y Descubre | seleccionar
Mensuales y PDF CSV JSON | PressClosedReportSection, informes/index | Redis, MonthlyReportSnapshot, /api/reports | Prensa e Informes | validar
Contacto y enlaces | PressContactSection, contacto | instance-config | Prensa | simplificar
Método, datos, comparación | metodologia, developers, comparar | appRoutes y API | herramientas | enlazar
SEO, navegación | seo-head, public-navigation, routes | sitemap, i18n | ambas | extender
Analítica | TrackedLink, PublicPageViewTracker | analytics/client | ambas | respetar consentimiento

Chromium contra producción, muestra única, 800 ms tras load. Alto px, controles DOM (a/button/input/select/textarea), botones con texto copiar, solicitudes, load ms. Cabecera y enlaces de navegación primero. Sin JS el briefing y la consulta no se hidratan.

| Ancho | JS | Altura | Controles | Copias | Solicitudes | load (ms) |
|---:|:---:|---:|---:|---:|---:|---:|
| 390 | True | 14054 | 548 | 18 | 108 | 7632 |
| 390 | False | 4760 | 72 | 4 | 101 | 5934 |
| 768 | True | 10070 | 548 | 18 | 108 | 8552 |
| 768 | False | 3527 | 72 | 4 | 101 | 6981 |
| 1440 | True | 9810 | 548 | 18 | 108 | 7337 |
| 1440 | False | 2747 | 72 | 4 | 101 | 8270 |
