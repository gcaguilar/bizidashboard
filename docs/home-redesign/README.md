# Rediseño portada — QA Fase 0 (before) y portada nueva (after)

Fecha: 2026-12-31. Capturas Playwright full-page a 390×844, 768×1024 y 1440×900 en claro y oscuro.

- `before/`: portada original desde `/tmp/opencode/bizi-before-src` (695 archivos, sha256 `8895950a082787ed12c7c01e491805785c5c0ac750af95f4a03e158b644e4a34`). Ver `before/README.md` y `before/report.json`.
- `after/`: último snapshot de main con los ajustes de contraste/altura + fix CSS de contador (`/tmp/opencode/bizi-after-src`, 723 archivos, sha256 `097c34234ae297cf5b2c47b95890a8c47b7b0765dff2f7c9f5d55083a58c9771`), compilado en `/tmp/opencode/bizi-after-run`; no se tocó `src`/`dist` de main salvo el CSS autorizado de `HomeLiveSection.tsx` indicado abajo. Ver `after/report.json` y `after/home-{390,768,1440}-{light,dark}.png`.

## Estado: validado

- **Hidratación:** OK en las 6 combinaciones; 0 errores de consola de app, 0 `pageerror`, 0 peticiones locales fallidas, 0 HTTP ≥ 400. DOM 637–678 nodos, H1 «Zaragoza en bicicleta.».
- **Contraste de activos:** corregido en main. En claro y oscuro, «Todas» y «30 días» usan texto `rgb(255,255,255)` sobre `rgb(217,10,26)` (~5,28:1, AA).
- **CLS:** corregido. 768×1024 pasa de 0,250/0,253 a **0/0**; 390 y 1440 quedan en 0–0,003.
- **Interacciones:** 24/24 checks OK en 390 y 1440 (detalle en `after/report.json` → `interactions`).
- **Overflow horizontal:** 0 en los 3 anchos y ambos temas; 0 contenedores con scroll horizontal.

### Ajuste CSS aplicado

En `src/app/_components/home/HomeLiveSection.tsx` (solo clase CSS, sin lógica ni cabecera compartida):

```diff
- <span className="ui-chip">
+ <span className="ui-chip sm:max-lg:min-w-[9.5rem]">
```

Motivo: a 768 px el SSR pinta «3 estaciones» y al hidratar pasa a «3 de 3 estaciones»; el chip crecía ~31 px, hacía wrap a una segunda línea y movía la fila de filtros 21,6 px (CLS residual 0,026). Al reservar el ancho en tablet, el chip queda en su propia línea desde el primer pintado y desaparece el shift. `ActivityTrendContent.tsx` no necesitó más cambios (su contraste/altura ya estaban corregidos). No se tocó la cabecera compartida.

## Datos de prueba (marcados)

**DATOS DE PRUEBA — no son datos reales de producción.** PGlite en memoria temporal (`127.0.0.1:5433`) + migraciones + `scripts/seed-qa-db.ts`:

- 3 estaciones sintéticas: Plaza de Espana, Paraninfo, Plaza San Francisco.
- 864 `StationStatus`, 3.240 `HourlyStationStat`, 135 `DailySystemStat`, 3 rankings, 144 patterns, 504 celdas de heatmap, 2 alertas.
- Cifras visibles: 41 bicis, 21 huecos, 3 estaciones operativas; el copy de barrios habla de 5 barrios pero con el seed solo hay cobertura en 2 (Centro y Universidad).
- Redis no disponible (fallback local); sin informes mensuales ni insights reales. No se inventaron datos.
- Marcado también en `after/report.json` → `dataSource.kind = "synthetic-qa-seed"`.

## Rendimiento before → after (última versión)

Mismo método en ambos: Chromium headless, consentimiento analítico denegado, trackers bloqueados, tiles permitidos y caché de servidor precalentada antes de cada captura.

| Viewport | Tema | TTFB ms | FCP ms | LCP ms | CLS | Load ms | Recursos | Transfer bytes |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 390×844 | light | 49.4→36.3 | 392→252 | 392→252 | 0→0 | 583.8→312.0 | 95→96 | 2,330,349→2,417,122 |
| 768×1024 | light | 84.9→44.5 | 360→228 | 360→228 | 0→0 | 447.6→263.9 | 95→112 | 2,330,349→4,171,237 |
| 1440×900 | light | 44.5→39.1 | 300→236 | 300→236 | 0→0.001 | 368.5→281.1 | 95→116 | 2,330,349→4,171,237 |
| 390×844 | dark | 335.6→44.3 | 1088→208 | 1088→208 | 0→0 | 1364→269.5 | 95→96 | 2,330,349→2,417,122 |
| 768×1024 | dark | 59.5→38.1 | 440→228 | 440→228 | 0→0 | 539.6→279.5 | 95→107 | 2,330,349→4,171,237 |
| 1440×900 | dark | 77.1→38.7 | 520→264 | 520→264 | 0→0.003 | 582.7→291.9 | 95→107 | 2,330,349→4,171,235 |

- **390px:** +1 recurso y +86.773 bytes (+3,7 %); sin regresión visual; LCP 252/208 ms.
- **768/1440px:** +12–21 recursos y +1.840.886 bytes (+79,0 %). El hero muestra el mapa en el primer viewport y carga `maplibre-gl` (1.125.591 B) + worker (524.920 B) + `map-style`/`MapEngine`/`geo` antes de la medición; en 390 el mapa queda bajo el fold y carga al hacer scroll.
- **CLS:** 0/0 en 768 (antes 0,250/0,253); 0,001/0,003 en 1440 por atribución/aviso del mapa; 0 en 390. Todos dentro de «bueno» (<0,1).
- Avisos no bloqueantes: WebGL `GPU stall due to ReadPixels` (390 light) e `Image "wood-pattern"` (dark).

## Controles e interacciones

- 119–124 controles visibles; 0 sin nombre accesible, 0 enlaces vacíos, 0 imágenes sin `alt`.
- 37 controles de formulario miden menos de 44 px (chips de 32 px, botones de información 16×16, summaries 16–20 px, cabecera 32–40 px).
- **24/24 checks OK:** tema, menú móvil, búsqueda, filtros de red, acciones rápidas, acordeón de cercanas, zoom de mapa, métrica/tabs de barrios, favorito, rango de actividad + tabla del gráfico y FAQ.

## Observaciones pendientes (fuera del alcance autorizado)

1. **Cabecera compartida — tema desde modo auto:** al pasar de auto a oscuro, `html` queda `class="light dark"` y `color-scheme: light` aunque aplica colores oscuros; al volver a pulsar se limpia. No se tocó por la restricción de cabecera.
2. **Cabecera compartida — búsqueda:** abre el input pero no le da foco.
3. **Táctil:** tamaños <44 px listados arriba (mejora de accesibilidad, no bloqueante).

## Repetir

Con la app local levantada en `http://127.0.0.1:3000`:

```bash
node /tmp/opencode/capture-home-qa.mjs \
  --base-url http://127.0.0.1:3000 \
  --out-dir /home/guichu/Proyectos/bizidashboard/docs/home-redesign/after \
  --label after \
  --src-dir /home/guichu/Proyectos/bizidashboard/src \
  --executable-path /home/guichu/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome

QA_BASE_URL=http://127.0.0.1:3000/ node /tmp/opencode/verify-home-interactions.mjs
```
