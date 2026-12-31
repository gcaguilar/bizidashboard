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
390 True 200 108 [14054, 390, 548, 18, 7631.599999999977
390 False 200 101 [4760, 390, 72, 4, 5934.29999999993
768 True 200 108 [10070, 768, 548, 18, 8551.900000000023
768 False 200 101 [3527, 768, 72, 4, 6980.900000000023
1440 True 200 108 [9810, 1440, 548, 18, 7337.099999999977
1440 False 200 101 [2747, 1440, 72, 4, 8269.800000000047
