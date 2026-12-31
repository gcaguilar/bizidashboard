# QA Fase 0 — portada original (baseline)

Capturas full-page de la portada original `/` a 390×844, 768×1024 y 1440×900 en tema claro y oscuro.

- Código ejecutado: copia original en `/tmp/opencode/bizi-before-src` (695 archivos, sha256 `8895950a082787ed12c7c01e491805785c5c0ac750af95f4a03e158b644e4a34`).
- Runtime temporal: `/tmp/opencode/bizi-before-run` (src copiada de la anterior; `node_modules`, `public`, `assets`, `package.json`, `bun.lock`, `.env.local` enlazados; `vite.config.ts` copiado para que los alias resuelvan a la src temporal).
- Base de datos: PGlite en memoria en `127.0.0.1:5433`, migraciones aplicadas y `scripts/seed-qa-db.ts` (3 estaciones). No se tocó la BD del proyecto ni se usó `.env` de producción.
- Consentimiento analítico denegado; trackers externos bloqueados; tiles de mapa permitidos para que el mapa aparezca en las capturas.
- Navegador: Chromium de Playwright (se usó el ejecutable cacheado `chromium-1248` porque el paquete esperaba `chromium_headless_shell-1260`).

## Resultado

Errores de app en navegador: **0** en las 6 combinaciones (0 errores de consola, 0 pageerror, 0 peticiones fallidas locales, 0 HTTP >= 400).

| Viewport | Tema | TTFB (ms) | FCP (ms) | LCP (ms) | CLS | Load (ms) | Recursos | Transfer (bytes) |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 390×844 | light | 49.4 | 392 | 392 | 0 | 583.8 | 95 | 2,330,349 |
| 768×1024 | light | 84.9 | 360 | 360 | 0 | 447.6 | 95 | 2,330,349 |
| 1440×900 | light | 44.5 | 300 | 300 | 0 | 368.5 | 95 | 2,330,349 |
| 390×844 | dark | 335.6 | 1088 | 1088 | 0 | 1364 | 95 | 2,330,349 |
| 768×1024 | dark | 59.5 | 440 | 440 | 0 | 539.6 | 95 | 2,330,349 |
| 1440×900 | dark | 77.1 | 520 | 520 | 0 | 582.7 | 95 | 2,330,349 |

Avisos no bloqueantes: WebGL `GPU stall due to ReadPixels` en 390 light; `Image "wood-pattern" could not be loaded` del estilo de mapa en dark. La caché de servidor (TTL 60 s) se mantuvo caliente antes de cada captura; la primera petición en frío tardó ~2.4–3.5 s.

Archivos: `home-{390,768,1440}-{light,dark}.png`, `report.json` (métricas, errores, avisos y peticiones externas).

## Repetir tras integrar

Con la app local levantada (por ejemplo en `http://127.0.0.1:3000`):

```bash
node /tmp/opencode/capture-home-qa.mjs \
  --base-url http://127.0.0.1:3000 \
  --out-dir /home/guichu/Proyectos/bizidashboard/docs/home-redesign/after \
  --label after \
  --src-dir /home/guichu/Proyectos/bizidashboard/src \
  --executable-path /home/guichu/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome
```

Si Playwright tiene su navegador instalado, se puede omitir `--executable-path`.
