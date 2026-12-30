# Pruebas y validación

## 1. Punto de partida

- `bun run lint`: verde con 1 aviso preexistente (`comparison-hub-builders.ts`).
- `bun run test`: 240 archivos, 1480 pruebas correctas, 1 archivo omitido.
- Playwright: 3 specs (`smoke`, `public-navigation`, `dashboard-navigation-and-filters`).

## 2. Pruebas añadidas

### Destinos

- `tests/destinations.test.ts`: pilotos publicados, normalización de tildes/alias,
  haversine, filtrado por radio y orden, degradación sin estaciones, estación más
  cercana y alternativas, resumen de disponibilidad, comparación, formato de distancia,
  mejores horarios con umbral de muestras, histórico de demanda, FAQ sin inventar cifras.
- `tests/destinations-integration.test.ts`: helpers de enlazado estación→destino y
  barrio→destino, rutas `appRoutes` y slugs estables.

### Motor de descubrimientos

- `tests/insights*.test.ts`: periodos sin datos, estaciones nuevas/eliminadas/inactivas,
  meses incompletos y de distinta duración, valores extremos, cambios de horario,
  festivos, duplicados, división por cero, regeneración idempotente y deduplicación,
  días equivalentes, porcentaje vs puntos porcentuales, puerta de calidad, pesos de
  relevancia, desactivación de tipos y reglas principales.

### Acontecimientos

- `tests/city-events*.test.ts`: fechas, festivos trasladados, Semana Santa, rangos
  multi-día, calendario 2027, duplicados con archivo de prensa, estados, verificación;
  análisis con evento futuro sin resultados, días incompletos excluidos, comparación con
  días equivalentes, exclusión de otros eventos, DST, división por cero, variación
  porcentual vs absoluta, cobertura insuficiente y evolución horaria.

## 3. Pruebas funcionales y de contrato existentes revalidadas

- `tests/routes-registry.test.ts`, `tests/sitemap-contract.test.ts`,
  `tests/public-navigation-coherence.test.ts`, `tests/no-hardcoded-routes.test.ts`,
  `tests/i18n-home-sections.test.tsx`, `tests/i18n-station.test.ts`.

## 4. Pruebas visuales y accesibilidad

- Revisión de diseños responsive con clases existentes (mobile-first, cuadrículas
  adaptables) y modo oscuro mediante tokens CSS.
- Validación de encabezados, `aria-label` en secciones y contraste con tokens
  existentes.
- Capturas visuales completas en `360/390/768/1024/1440/1920` pendientes de entorno con
  PostgreSQL y Chromium operativo (misma limitación documentada en la línea base).

## 5. Comandos ejecutados y resultado

- `bun run lint`: verde, sin avisos.
- `DATABASE_URL=... bun run test`: **291 archivos correctos, 1 omitido; 1907 pruebas
  correctas, 9 omitidas** (0 fallos).
- `DATABASE_URL=... bun run build`: compilación de producción correcta (`dist/server`,
  cliente y `routeTree.gen.ts` regenerados).
- `bunx tsc --noEmit`: sin errores.
- Playwright `growth-`: 28 correctas, 1 omitida (aceptación PostHog con build configurado).
- Suite HTTP real con PostgreSQL/Redis temporales: rutas `/embed/*`, OG dinámico y
  cabeceras CSP/X-Frame verificadas.
- Suite Playwright completa: pendiente con dataset realista de staging; en el entorno
  sintético mínimo las specs antiguas de dashboard/smoke fallan por falta de informes,
  distritos y estaciones de ejemplo.

## 6. Limitaciones

- Las pruebas E2E dependen de base de datos y navegador; no se ejecutaron contra
  producción.
- Las pruebas de nuevos módulos usan fixtures y adaptadores inyectables; la integración
  con datos reales debe validarse en staging.
- Las capturas visuales en los seis anchos y ambos temas quedan pendientes de staging.
