# Auditoría de navegador — BEFORE interiores

Fecha: 2026-12-31. Referencia local: **git HEAD `fc39ac73`** (`fix(web): sync themes and improve header focus and mobile controls`). Sin modificar `src`, sin commits ni despliegue.

## Entorno y método

- **Red pública:** `datosbizi.com` responde. Se limitó el tráfico público a una sonda Chromium de 6 rutas a 1440×900 claro (`/estadisticas`, `/dashboard`, `/comparar`, `/estadisticas/estaciones/270`, `/about`, `/prensa`), bloqueando todo origen externo a `datosbizi.com` y sin capturas. Resultado: las 6 responden **200** sin errores de consola/página/HTTP en la sonda (`/tmp/opencode/interior-before/public-probe.json`).
- **Capturas masivas en local:** snapshot exacto de `fc39ac73` extraído con `git archive` a `/tmp/opencode/interior-src`; `src/generated/prisma` copiado de main (gitignored); compilado en `/tmp/opencode/interior-run`.
- **Datos:** PGlite en memoria temporal (`127.0.0.1:5433`, puerto aislado) + migraciones + `scripts/seed-qa-db.ts` + estación 270 copiada del seed de la 101 para poder abrir `/estadisticas/estaciones/270`. **Datos de prueba, no producción.** Redis no disponible (fallback local).
- **Navegador:** Chromium de Playwright (`chromium-1248`) headless. Consentimiento analítico denegado; tema claro/oscuro forzado por `localStorage`; viewports 360×800, 390×844, 768×1024, 1440×900 y 1920×1080.
- **Tráfico externo:** bloqueado en las 350 capturas (incluidos tiles); se bloquearon 180 peticiones a `tile.openstreetmap.org` y 25 a `tiles.openfreemap.org`. Los mapas muestran el fallback de la app, no tiles reales. No se hizo scraping masivo de `datosbizi.com`.
- **Capturas:** `/tmp/opencode/interior-before/<ruta>/<ancho>-<tema>.png`; 350 PNG full-page (~211 MB), 35 rutas × 5 anchos × 2 temas. Header sticky neutralizado solo durante la captura full-page para evitar artefactos de scroll.

## Resultado global

- **350/350 capturas** generadas; **340 respuestas 200** y **10 respuestas 404** (las 10 de `/barrios`).
- **Overflow horizontal: 0** en las 350 capturas (antes y después de scroll).
- **Errores de app:** 0 en la mayoría de rutas. Afectadas:
  - `/barrios`: 404 en 10/10.
  - `/about`: `pageerror` React #418 (hydration mismatch de texto) en 10/10.
  - `/prensa`: `pageerror` React #418 en 10/10.
- **Rendimiento local (laboratorio, QA):** LCP mediano 940 ms (p90 2.120 ms; máximo 5.976 ms en `/comparar` 768 light); TTFB mediano 85,6 ms; CLS mediano 0; recursos medianos 89; transferencia mediana 2,23 MB (máximo 4,00 MB en `/estadisticas/evolucion`). Un LCP quedó nulo en la medición (350 capturas, 349 valores). Son cifras de laboratorio local con PGlite y carga variable, no de campo ni comparables directamente con producción.
- **CLS > 0,1:** solo `/privacidad` 1920 light (**0,218**). Otros focos: `/estadisticas/barrios/centro` 768 light 0,042; `/estadisticas` 768 dark 0,033; `/estadisticas/barrios` 768 dark/light 0,024/0,023; `/como-funciona` 768 dark 0,018; resto ≤0,007.

## Hallazgo prioritario: dashboard y comparador fallan con parámetros numéricos

Comprobación interactiva real en 1440×900 y 390×844 (`/tmp/opencode/interior-before/interactions.json`): **20/28 checks OK, 8 fallos** (los mismos 2 fallos por ancho en cada superficie). Los fallos no son de layout: rompen la página entera con estado de error.

### Dashboard (`/dashboard`)

Funciona: carga inicial, pestañas de ventana `Últimas 24h`/`7 días`/`Mes`/`Anual` sincronizadas con `timeWindow=24h|7d|30d|365d`, modos `Resumen/Operaciones/Análisis/Datos` con `mode=overview|operations|research|data`, persistencia tras recarga y búsqueda por nombre (`q=plaza`).

**Falla:**
- Buscar por ID numérico (`101`) navega a `/dashboard?...&q=101` y devuelve **HTTP 500** con pantalla «PANEL NO DISPONIBLE / No se pudo cargar el dashboard». Consola:
  `Invalid input: expected string, received number` en `path: ["q"]`.
- Marcar «Solo con bicis» navega a `/dashboard?...&onlyWithBikes=1` y devuelve **HTTP 500** con la misma pantalla. Error Zod:
  `Invalid option: expected one of "1"|"true"` en `onlyWithBikes` (el router convierte `1` en número).
- Comprobado también en producción con curl: `https://datosbizi.com/dashboard?q=101` → **500**.

### Comparador (`/comparar`)

Funciona: carga inicial, dimensión **2 Barrios** y selects por texto (`left=centro`, `right=universidad`), preset **Hoy vs. mismo día de la semana anterior** (`dimension=periods&left=today&right=same-weekday-last-week&scope=city`), **Copiar enlace** y **Guardar esta comparación**.

**Falla:**
- Cualquier comparación de estaciones con IDs numéricos rompe la página: preset «Estación A vs. su alternativa más cercana» → `/comparar?dimension=stations&left=103&right=102` → **HTTP 500** y «COMPARADOR NO DISPONIBLE / No se pudo cargar el comparador».
- Seleccionar una estación en el combo izquierdo (`102`) → `/comparar?dimension=stations&left=102&right=102` → **HTTP 500**.
- Consola: `Invalid input: expected string, received number` en `path: ["left"]` y `["right"]`.
- Comprobado también en producción con curl: `https://datosbizi.com/comparar?dimension=stations&left=101&right=102` → **500**.

Esto bloquea el uso principal del comparador de estaciones y la búsqueda por ID del dashboard; debe resolverse antes de rediseñar esos controles.

## Hidratación y otras incidencias

- **React #418 (hydration mismatch de texto)** en `/about` y `/prensa` en las 10 capturas locales de cada ruta (todos los anchos/temas), sin error visual bloqueante. En la sonda pública de `/about` y `/prensa` a 1440 light **no se reprodujo** el `pageerror` en el tiempo medido; puede ser diferencia de build/datos/hora o un fallo intermitente. Requiere seguimiento.
- **`/barrios` devuelve 404** en local (10/10) y también en `https://datosbizi.com/barrios`; `/barrios/` redirige 307 a `/barrios`. El hub canónico es `/estadisticas/barrios` (200). No hay enlaces internos apuntando a `/barrios` en las páginas auditadas, pero la URL secundaria solicitada no existe como página.
- **CLS:** `/privacidad` 1920 light 0,218 (el resto en su mayoría ≤0,04); revisar si es salto de cabecera/fuente o layout de esa página legal.
- **Sin overflow horizontal** en ninguna captura, incluido dashboard/comparador a 360/390.

## Enlaces

Inventario de **175 enlaces internos únicos** recogidos en las 350 capturas; comprobación local en `/tmp/opencode/interior-before/links.json`:

- 139 → 200; 3 → 307; 4 → 308; 3 → 404; 2 → 500; 24 omitidos (API/descargas/assets).
- **500 (bug numérico ya descrito):** `/comparar?dimension=stations&left=2&right=36`, `/comparar?dimension=stations&left=270&right=102`.
- **404 en local por limitación del seed QA (no reproducido en producción):**
  - `/dashboard/estaciones/2` y `/dashboard/estaciones/36` (enlazados desde `/comparar`; son estaciones reales que no existen en el seed de 4 estaciones).
  - `/estadisticas/barrios/casco-historico` (enlazado desde `/destinos/plaza-del-pilar`; barrio sin datos en el seed).
  - Los tres devuelven **200** en `https://datosbizi.com` (comprobado con GET).
- **Redirecciones canónicas esperadas (307/308):** `/barrios-bizi-zaragoza`→`/estadisticas/barrios`, `/estaciones-mas-usadas-zaragoza` y `/ranking-estaciones-bizi`→`/estadisticas/estaciones`, `/uso-bizi-por-hora`→`/estadisticas/horarios`, `/dashboard/views/{data,operations,research}`→`/dashboard?mode=...`.

## Rutas y resultados

18 primarias + 5 fichas/detalles + 12 secundarias. Mediana de LCP y CLS máximo por ruta (10 capturas/ruta):

| Ruta | Grupo | HTTP | LCP mediano ms | CLS máx | Nota |
|---|---|---|---:|---:|---|
| `/estadisticas` | primaria | 200 | 678 | 0.033 | |
| `/estadisticas/estaciones` | primaria | 200 | 1254 | 0 | |
| `/estadisticas/estaciones/270` | primaria | 200 | 1438 | 0.001 | QA: copia de 101; público: «22- Delicias Llegadas» |
| `/estadisticas/barrios` | primaria | 200 | 1402 | 0.024 | |
| `/destinos` | primaria | 200 | 926 | 0.001 | |
| `/descubre` | primaria | 200 | 1408 | 0.006 | Estado vacío en QA (sin insights) |
| `/eventos` | primaria | 200 | 866 | 0 | |
| `/informes` | primaria | 200 | 1118 | 0.001 | |
| `/prensa` | primaria | 200 | 748 | 0 | `pageerror` React #418 |
| `/dashboard` | primaria | 200 | 424 | 0 | Fallos interactivos con `q`/`onlyWithBikes` |
| `/comparar` | primaria | 200 | 1812 | 0 | Fallos interactivos con IDs numéricos |
| `/planificar` | primaria | 200 | 976 | 0 | |
| `/estadisticas/horarios` | primaria | 200 | 1182 | 0 | |
| `/estadisticas/evolucion` | primaria | 200 | 1318 | 0 | Transferencia máx. 4,00 MB |
| `/dashboard/redistribucion` | primaria | 200 | 836 | 0 | |
| `/estadisticas/redistribucion` | primaria | 200 | 1212 | 0.001 | |
| `/developers` | primaria | 200 | 1280 | 0 | |
| `/metodologia` | primaria | 200 | 1214 | 0 | |
| `/destinos/plaza-del-pilar` | detalle | 200 | 1322 | 0 | |
| `/eventos/2026` | detalle | 200 | 1034 | 0 | |
| `/eventos/2026/cincomarzada` | detalle | 200 | 900 | 0 | |
| `/informes/2026-11` | detalle | 200 | 1362 | 0 | |
| `/estadisticas/barrios/centro` | detalle | 200 | 1036 | 0.042 | |
| `/estadisticas/viajes` | secundaria | 200 | 720 | 0 | |
| `/barrios` | secundaria | **404** | 638 | 0 | URL solicitada; también 404 en público |
| `/barrios/centro` | secundaria | 200 | 1354 | 0 | |
| `/estado` | secundaria | 200 | 1126 | 0.003 | |
| `/explorar` | secundaria | 200 | 758 | 0 | |
| `/preguntas-frecuentes` | secundaria | 200 | 734 | 0 | |
| `/contacto` | secundaria | 200 | 638 | 0.007 | |
| `/about` | secundaria | 200 | 716 | 0 | `pageerror` React #418 |
| `/aviso-legal` | secundaria | 200 | 686 | 0.005 | |
| `/privacidad` | secundaria | 200 | 658 | **0.218** | 1920 light |
| `/biciradar` | secundaria | 200 | 716 | 0 | |
| `/como-funciona` | secundaria | 200 | 712 | 0.018 | |

## Limitaciones

1. Las capturas y la auditoría detallada son del **snapshot local `fc39ac73` con datos QA**, no de producción; la versión desplegada puede diferir (por ejemplo, la estación 270 real es «22- Delicias Llegadas» y en QA es «Estacion QA 270»).
2. El seed QA tiene 4 estaciones (101/102/103 + 270 copiada de 101), sin insights y sin informes reales; los 404 de `/dashboard/estaciones/2`, `/36` y `/estadisticas/barrios/casco-historico` son limitación del seed: en público devuelven 200. No se pudo auditar la ficha `/descubre/AAAA/MM/slug` porque el catálogo QA está vacío (limitación; la ruta de detalle no se recorrió).
3. Todo tráfico externo (analítica, tiles, etc.) quedó bloqueado en las capturas masivas para limitar tráfico público; los mapas muestran fallback y las métricas no incluyen peticiones a tiles.
4. Redis está caído en el entorno temporal; la primera tanda concurrente provocó 27 capturas con 429 en `/api/status`; se reintentaron secuencialmente y el informe final no conserva 429.
5. Las métricas de rendimiento son de laboratorio local (PGlite en WASM/socket, máquina compartida, capturas concurrentes variables), no de campo ni de producción. La sonda pública solo midió tiempo de carga básico con recursos externos bloqueados.
6. `/about` y `/prensa`: el `pageerror` #418 se ve en el snapshot local; la sonda pública de 1440 light no lo reprodujo en 1,5 s. No se concluye que producción esté exenta.
7. No se ejecutaron pruebas unitarias, E2E completos ni build de producción de main; solo build temporal y auditoría de navegador.

## Reutilizar

Scripts en `/tmp/opencode`:

- `/tmp/opencode/audit-interiors.mjs` — capturas + errores + performance + overflow + enlaces + report (`--base-url`, `--out-dir`, `--widths`, `--themes`, `--routes`, `--workers`, `--allow-tiles`, `--link-check`).
- `/tmp/opencode/interior-interactions.mjs` — suite interactiva dashboard/comparador (390 y 1440).
- `/tmp/opencode/check-interior-links.mjs` — comprueba enlaces internos únicos contra el servidor local.
- `/tmp/opencode/public-probe.mjs`, `/tmp/opencode/public-probe-2.mjs` — sonda mínima pública.
- Artefactos: `/tmp/opencode/interior-before/report.json`, `interactions.json`, `links.json`, `public-probe.json`, `interior-before/<ruta>/<viewport>-<tema>.png`.

Comandos usados (con servidor temporal en `http://127.0.0.1:3100`):

```bash
node /tmp/opencode/audit-interiors.mjs \
  --base-url http://127.0.0.1:3100 \
  --out-dir /tmp/opencode/interior-before \
  --widths 360,390,768,1440,1920 \
  --themes light,dark \
  --workers 4

node /tmp/opencode/interior-interactions.mjs
node /tmp/opencode/check-interior-links.mjs
```
