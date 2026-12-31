# Auditoría de navegador — AFTER interiores

> **Nota de actualización (recheck post-fix, 2026-12-31 12:49):** el bloque AFTER original de abajo se capturó con el snapshot `42154727…`, anterior a la corrección de hidratación `instance.siteUrl` (cerrada a las 12:30; `about.tsx` antiguo 11:57, `prensa.tsx` 12:00, fix en main 12:29). Por eso su resultado de React #418 y el punto 1 de «Fallos accionables» **quedan limitados a ese snapshot pre-fix y no describen el estado actual**. La evidencia nueva está en la sección final «Recheck post-fix»; el historial anterior se conserva sin borrar.


Fecha: 2026-12-31. **Comparación BEFORE (`fc39ac73`) → AFTER (snapshot actual de main)** con los mismos scripts y entorno QA, excluyendo las rutas en curso: `/dashboard`, `/dashboard/redistribucion` y `/comparar`.

- **Snapshot AFTER:** copia del árbol de trabajo de main en `/tmp/opencode/interior-after-src`, hash de árbol sha256 `42154727d1a30b18c80584a0b01b91e2d05c0bbbe0110c805ed02f73bb103e77` (base `fc39ac73`). Compilado en `/tmp/opencode/interior-after-run`; no se editó `src` ni git.
- **Capturas:** `/tmp/opencode/interior-after/<ruta>/<ancho>-<tema>.png`; **320 PNG** (32 rutas × 5 viewports × claro/oscuro; ~232 MB). Mismos 5 viewports (360, 390, 768, 1440, 1920) y temas.
- **Datos/entorno:** PGlite en memoria temporal con migraciones + `seed-qa-db.ts` + estación 270 copiada de la 101; Redis no disponible; tráfico externo/tiles bloqueado. **Datos de prueba, no producción.**
- **Artefactos:** `/tmp/opencode/interior-after/report.json`, `links.json`; BEFORE comparable en `/tmp/opencode/interior-before/report.json`.

## Resultado comparativo (32 rutas comunes)

| Métrica | BEFORE | AFTER | Cambio |
|---|---:|---:|---:|
| Respuestas HTTP 200 | 310/320 (10×404 `/barrios`) | **320/320** | 404 corregido |
| Errores consola / HTTP de app | 10×404 | **0** | limpio |
| `pageerror` (React #418) | 20 (`/about` 10 + `/prensa` 10) | **20** (`/about` 10 + `/prensa` 10) | **persiste** |
| Overflow horizontal | 0 | **0** | ok |
| Enlaces internos únicos | 175 (139×200, 3×404, 2×500, 3×307, 4×308, 24 skip) | **188** (156×200, 0×404, 0×500, 3×307, 4×308, 25 skip) | **enlaces rotos corregidos** |
| CLS máximo | 0,218 (`/privacidad` 1920 light) | **0,046** (`/about` 1920 light) | -79 % |
| LCP mediano | 960 ms | **600 ms** | -37,5 % |
| LCP p90 / máximo | 2.104 / 5.792 ms | **1.652 / 5.272 ms** | mejora |
| TTFB mediano | 84,3 ms | **51,2 ms** | -39 % |
| Recursos medianos | 89 | **105** | +16 (+18 %) |
| Transferencia mediana | 2.233.944 B | **2.603.265 B** | **+16,6 %** |
| Transferencia máxima | 4.001.843 B | **4.386.128 B** | +9,6 % |

- **Cero 429 finales:** la tanda concurrente generó 69 capturas con 429 en `/api/status`; se reintentaron secuencialmente y el informe final no conserva 429.
- **CLS:** todos los valores quedan por debajo de 0,05. Focos AFTER: `/about` 1920 light 0,046; `/estadisticas/barrios` 768 light 0,029; `/informes` 1440 light 0,020; `/preguntas-frecuentes` 1920 light 0,013; resto ≤0,006. El foco grave anterior `/privacidad` 1920 light pasó de 0,218 a 0.
- **Enlaces:** de 188 únicos, 156 respuesta 200, 3×307 y 4×308 canónicos, 0×404/500; 25 omitidos (API/descargas/assets). `/barrios` pasó de 404 a **200** y los enlaces QA que antes daban 404 (`/dashboard/estaciones/2`, `/36`, `/estadisticas/barrios/casco-historico`) ya no aparecen o resuelven.

## Fallos accionables

1. **React #418 persiste en `/about` y `/prensa`** en las 10 capturas de cada ruta (todos los anchos/temas). No rompe la página, pero hay mismatch de hidratación de texto. Acción: estabilizar el texto dinámico entre SSR y cliente; en `about.tsx` revisar `citationYear = new Date().getFullYear()` a nivel de módulo y en `prensa.tsx` las fechas derivadas de `loadedAt`/formato; repetir el subconjunto con `/tmp/opencode/rerun-interior-after-subset.sh`.
2. **Coste nuevo en barrios (~+2 MB por ruta):** `/estadisticas/barrios` 2.182→4.254 KB, `/estadisticas/barrios/centro` 2.201→4.274 KB, `/barrios/centro` 2.201→4.017 KB (+~2 MB y +~23 recursos). Probable nueva carga de mapa/gráficos; revisar carga diferida/split. `/estadisticas/evolucion` es la ruta más pesada (4.283 KB) y el resto sube ~344–386 KB (~+16 %) por el nuevo CSS/JS común.
3. **Regresiones de LCP/TTFB a revisar:** `/prensa` LCP 748→1.408 ms (TTFB mediano 27→769 ms), `/informes/2026-11` 1.362→2.072 ms (TTFB 458→636 ms), `/explorar` 758→1.000 ms. En `/prensa` puede estar relacionado con el loader/`loadedAt` y el #418; el resto puede ser ruido de laboratorio local, pero conviene medir en aislamiento.
4. **`/barrios` ya no es 404**, pero su coste AFTER (4.254 KB) no es comparable con BEFORE porque antes era página de error.

## Coste y rendimiento por ruta (mediana de 10 capturas; KB = 1024 B)

| Ruta | KB after | Δ KB | Recursos after | LCP after ms | Δ LCP ms | CLS máx after |
|---|---:|---:|---:|---:|---:|---:|
| `/about` | 2532 | +354 | 103 | 678 | -38 | 0.046 |
| `/aviso-legal` | 2530 | +356 | 103 | 556 | -130 | 0.006 |
| `/barrios` | 4254 | +2084 | 113 | 398 | -240 | 0.000 |
| `/barrios/centro` | 4017 | +1816 | 114 | 942 | -412 | 0.000 |
| `/biciradar` | 2533 | +355 | 103 | 526 | -190 | 0.000 |
| `/como-funciona` | 2541 | +354 | 104 | 546 | -166 | 0.000 |
| `/contacto` | 2531 | +356 | 103 | 656 | +18 | 0.003 |
| `/descubre` | 2527 | +344 | 104 | 590 | -818 | 0.002 |
| `/destinos` | 2540 | +359 | 105 | 438 | -488 | 0.000 |
| `/destinos/plaza-del-pilar` | 2558 | +361 | 106 | 546 | -776 | 0.001 |
| `/developers` | 2583 | +379 | 105 | 664 | -616 | 0.003 |
| `/estadisticas` | 2534 | +356 | 104 | 338 | -340 | 0.000 |
| `/estadisticas/barrios` | 4254 | +2072 | 118 | 492 | -910 | 0.029 |
| `/estadisticas/barrios/centro` | 4274 | +2073 | 114 | 558 | -478 | 0.000 |
| `/estadisticas/estaciones` | 2551 | +370 | 109 | 450 | -804 | 0.004 |
| `/estadisticas/estaciones/270` | 2571 | +372 | 110 | 634 | -804 | 0.000 |
| `/estadisticas/evolucion` | 4283 | +375 | 114 | 548 | -770 | 0.000 |
| `/estadisticas/horarios` | 2561 | +386 | 105 | 758 | -424 | 0.002 |
| `/estadisticas/redistribucion` | 2558 | +381 | 106 | 482 | -730 | 0.006 |
| `/estadisticas/viajes` | 2530 | +355 | 104 | 300 | -420 | 0.000 |
| `/estado` | 2542 | +343 | 105 | 706 | -420 | 0.000 |
| `/eventos` | 2542 | +355 | 104 | 594 | -272 | 0.000 |
| `/eventos/2026` | 2538 | +351 | 104 | 564 | -470 | 0.000 |
| `/eventos/2026/cincomarzada` | 2601 | +344 | 108 | 832 | -68 | 0.000 |
| `/explorar` | 2525 | +355 | 102 | 1000 | +242 | 0.000 |
| `/informes` | 2547 | +368 | 105 | 798 | -320 | 0.020 |
| `/informes/2026-11` | 2580 | +365 | 108 | 2072 | +710 | 0.000 |
| `/metodologia` | 2554 | +358 | 104 | 640 | -574 | 0.000 |
| `/planificar` | 2526 | +344 | 103 | 454 | -522 | 0.000 |
| `/preguntas-frecuentes` | 2534 | +356 | 103 | 708 | -26 | 0.013 |
| `/prensa` | 2576 | +380 | 107 | 1408 | +660 | 0.000 |
| `/privacidad` | 2533 | +356 | 103 | 542 | -116 | 0.000 |


## Limitaciones

- Auditado el snapshot del árbol de trabajo indicado arriba, no producción; `main` puede seguir cambiando. Quedan fuera de esta comparación `/dashboard`, `/dashboard/redistribucion` y `/comparar` (en curso).
- Datos QA sintéticos (4 estaciones; la 270 es copia de la 101), sin insights ni informes reales; `/descubre` queda en estado vacío y no hay ficha `/descubre/AAAA/MM/slug` en este entorno.
- Tiles y todo tráfico externo bloqueados en las 320 capturas (180+25 peticiones evitadas en BEFORE; los mapas muestran fallback). Redis caído.
- Métricas de laboratorio local (PGlite WASM/socket, máquina compartida, concurrencia variable); no son de campo ni comparables con producción.
- El subconjunto `/about` + `/prensa` se probó con el script de repetición; no se ejecutaron suites unitarias/E2E ni build de main.

## Repetir subconjunto

```bash
# Servidor temporal QA ya levantado en http://127.0.0.1:3100
/tmp/opencode/rerun-interior-after-subset.sh   http://127.0.0.1:3100 /about,/prensa /tmp/opencode/interior-after-subset
```

El script usa `audit-interiors.mjs` + `--manifest /tmp/opencode/interior-after-routes.json` + `--routes` y luego `check-interior-links.mjs`. Acepta opcionalmente ancho y temas: `... out-dir 768,1440 light,dark`. Scripts completos: `/tmp/opencode/audit-interiors.mjs`, `/tmp/opencode/check-interior-links.mjs`.

---

## Recheck post-fix — `/about` y `/prensa` (evidencia nueva)

**Motivo:** el snapshot AFTER anterior (`/tmp/opencode/interior-after-src`, sha256 `42154727…`) se tomó con `about.tsx` del 11:57 y `prensa.tsx` del 12:00, **antes** de la corrección `instance.siteUrl` de las 12:29/12:30. Confirmado por `diff` frente a main: el snapshot antiguo aún llamaba a `getSiteUrl()`/`toAbsoluteRouteUrl()` en ambas páginas; el nuevo snapshot ya usa `instance.siteUrl` en `about.tsx`, `prensa.tsx` y `PressHistory.tsx`.

**Nuevo snapshot:** `/tmp/opencode/interior-after2-src` (árbol actual de main, sha256 `e75eddb1e3ad990bbe3a05fae867c66ac17d5bc053ee602a54de4ea53cfa47e2`), compilado en `/tmp/opencode/interior-after2-run`; PGlite/servidor temporales nuevos (sin caché previa, contextos de navegador nuevos, sin service worker) y `rerun-interior-after-subset.sh` con `/about,/prensa` a **320, 390 y 1440** en claro y oscuro. Salida: `/tmp/opencode/interior-after-recheck/report.json` y 12 PNG.

| Ruta | Ancho | Tema | HTTP | pageerror | consola/HTTP | Overflow | CLS | LCP ms | TTFB ms | KB | Recursos |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `/about` | 320 | light | 200 | 0 | 0 | 0 | 0 | 196 | 7.7 | 2534 | 102 |
| `/about` | 320 | dark | 200 | 0 | 0 | 0 | 0 | 188 | 13.5 | 2535 | 103 |
| `/about` | 390 | light | 200 | 0 | 0 | 0 | 0 | 192 | 12.0 | 2535 | 103 |
| `/about` | 390 | dark | 200 | 0 | 0 | 0 | 0 | 564 | 19.9 | 2535 | 103 |
| `/about` | 1440 | light | 200 | 0 | 0 | 0 | 0 | 372 | 22.6 | 2535 | 103 |
| `/about` | 1440 | dark | 200 | 0 | 0 | 0 | 0 | 316 | 9.7 | 2535 | 103 |
| `/prensa` | 320 | light | 200 | 0 | 0 | 0 | 0 | 1956 | 1756 | 2579 | 107 |
| `/prensa` | 320 | dark | 200 | 0 | 0 | 0 | 0 | 716 | 403 | 2579 | 107 |
| `/prensa` | 390 | light | 200 | 0 | 0 | 0 | 0 | 3076 | 2292 | 2579 | 107 |
| `/prensa` | 390 | dark | 200 | 0 | 0 | 0 | 0 | 3836 | 3649 | 2579 | 107 |
| `/prensa` | 1440 | light | 200 | 0 | 0 | 0 | 0 | 1476 | 647 | 2579 | 107 |
| `/prensa` | 1440 | dark | 200 | 0 | 0 | 0 | 0 | 1332 | 636 | 2579 | 107 |

**Resultado:**

- **React #418 eliminado:** 0 `pageerror`, 0 errores de consola y 0 errores HTTP en las 12 capturas nuevas. La hipótesis de fechas/año de la conclusión anterior no era la causa; la causa era `getSiteUrl()` (origen servidor vs navegador) y ya está corregida en main.
- **Hidratación limpia** en `/about` y `/prensa` a 320/390/1440 y ambos temas; **overflow 0** y **CLS 0** en las 12 capturas.
- **Enlaces del subconjunto:** 47 internos únicos → 42×200 y 5 omitidos (API/descarga/asset); 0×404/500.
- **Coste:** `/about` ~2,53 MB / 102–103 recursos; `/prensa` ~2,58 MB / 107 recursos, estable entre temas/anchos.
- **Observación de rendimiento:** `/prensa` sigue con TTFB/LCP altos en local (TTFB 403–3.649 ms, LCP 716–3.836 ms), variable según ejecución; no es un fallo de hidratación y no se corrigió en esta pasada. No se necesitó editar `src`; `vitest tests/secondary-hydration.test.tsx` pasa 2/2.
- **Conclusión previa limitada:** el «React #418 persiste» del bloque inicial corresponde al snapshot pre-fix `42154727…`, no al main actual. El resto de conclusiones de rendimiento/enlaces/CLS del bloque inicial siguen siendo válidas para su snapshot y no se han borrado.
