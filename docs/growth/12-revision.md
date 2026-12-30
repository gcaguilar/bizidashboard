# Revisión de la entrega de crecimiento — 2026-12-30

Dictamen original conservado como histórico; las correcciones se registran en [16-audit-fixes.md](16-audit-fixes.md).

Dictamen original: entrega parcial. Las pruebas unitarias anteriores no demuestran aislamiento
por ciudad, funcionamiento con datos reales ni estabilidad de enlaces tras regenerar.
Esta revisión prevalece sobre las casillas de implementación del roadmap.

## Plan de corrección y aceptación

1. **P0 · Ciudad.** Los loaders de destinos y eventos sirven catálogos de Zaragoza
   sin comprobar la instancia. Restringir también rutas, navegación, informes,
   buscador, sitemap y llms. Probar Zaragoza y otra ciudad, incluida URL directa.
2. **P0 · Publicación y coste.** `global-search.ts` acepta degradados por usar OR.
   `home.server.ts` espera una regeneración en frío y `getFeaturedInsight` admite
   el primer resultado sin calidad de indexación. Leer solo caché en superficies
   secundarias, exigir catálogo sano e indexable, usar el mes del catálogo en los
   enlaces. Probar ausencia de Redis, degradación y enlaces. Mantener el cálculo
   en el job y en las páginas específicas.
3. **P0 · Evidencia.** `matchCityEventForPeriod` asocia por fecha aunque cambie
   el nombre. Contrastar identidad y fecha, rechazar ambigüedad. Revisar SQL frente
   a Prisma y cobertura diaria: la suma de muestras de toda la red no acredita
   por sí sola un día completo. Probar días truncados, DST y coincidencias falsas.
4. **P1 · Documentación y privacidad.** Git ignora `docs/*` y `PLAN.md`. Permitir
   los Markdown de crecimiento. Contrastar las propiedades reales de analítica con
   09-analytics: las vistas y CTA reciben slugs. Verificar el payload saneado.
5. **P1 · Cierre.** Ejecutar pruebas específicas, suite, lint, tipos y build.
   En staging comprobar PostgreSQL, Redis frío/caliente, SSR, móvil, escritorio,
   ambos temas, idiomas y accesibilidad. No publicar métricas de rendimiento
   hasta medirlas. Verificar las cuatro fechas pendientes y coordenadas piloto.

## Resultado de la revisión local

- [x] Aislamiento por ciudad en loaders, enlaces, informes, buscador y sitemap.
- [x] Lectura exclusiva de caché en portada, buscador y sitemap. Si falta un
  catálogo válido se omite el destacado y se excluye `/descubre` del sitemap.
- [x] Fechas e identidad obligatorias para enlazar informes. Medias ponderadas y
  horas locales en las consultas de eventos. El umbral inicial exige 23, 24 o 25
  horas según la jornada. La segunda revisión (caché `v3`) exige en cada hora
  real estaciones con muestras equivalentes al 90 % del total activo actual.
  El gráfico agrupa la hora repetida de otoño, pero el mínimo se calcula antes
  de agruparla. Cambios en el tamaño de red pueden sesgar la selección.
- [x] Markdown visible en Git y destinos de CTA agrupados sin slug. Los parámetros
  `pageSlug` y `entityId` del tracker deduplican vistas localmente.
- [x] Vitest: 1597 correctas, 9 omitidas; build y `git diff --check` correctos.
  Lint: un aviso previo en `comparison-hub-builders.ts`. Vitest avisó de exceso
  de listeners de proceso. `tsc --noEmit` conserva cuatro errores ajenos a esta
  revisión en `seo-landing.server.tsx` y `tests/ops/migrate-env.test.ts`.
- [ ] Validar SQL real, retención horaria (365 días), cobertura por estación y
  hora, denominador histórico, caché y payload final de analítica en staging.

## Alcance sin cerrar

En portada inglesa se omite el destacado mientras el motor genere titulares
y explicaciones solo en español. Los enlaces a las secciones siguen disponibles.

El detalle de un descubrimiento busca en un catálogo regenerable y limitado:
un slug estable puede desaparecer. Para garantizar permanencia, diseñar una
instantánea versionada con política de correcciones y retirada antes de aprobar
persistencia. La versión inglesa de las fichas, las comparativas permanentes,
widgets, OG por entidad y el registro de métricas siguen pendientes. No modificar
API, esquema, entorno ni desplegar durante esta revisión.
