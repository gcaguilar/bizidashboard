# Corrección de hidratación · `/about` y `/prensa` (React #418)

Fecha: 2026-12-31. Origen: hallazgo de `docs/redesign/browser-before.md`
(React #418 en las 10 capturas locales de cada ruta). Alcance exclusivo:
`/about`, `/prensa`, `PressHistory` (solo usado por prensa), prueba propia y
esta documentación. Sin commits, sin build global y sin tocar infraestructura
común (`src/lib/site.ts`, `__root`, layout, rutas compartidas).

## 1. Causa confirmada

La diferencia SSR/cliente venía de `getSiteUrl()` en `src/lib/site.ts`:

- En servidor resuelve el origen configurado (`APP_URL` / `VITE_APP_URL`); en
  la copia local auditada, `https://datosbizi.com`.
- En navegador devuelve `window.location.origin` siempre que no sea el fallback
  `http://localhost:3000`; en PGlite local, `http://127.0.0.1:3100`.

Ambas rutas imprimían ese valor como texto visible (y en enlaces/citas), por lo
que el HTML SSR y el cliente diferían:

- **`/about`**: la cita de «Cómo citar» terminaba en `{getSiteUrl()}`. En SSR
  renderizaba `https://datosbizi.com` y al hidratar `http://127.0.0.1:3100`.
- **`/prensa`**: la página calculaba `siteUrl = getSiteUrl()` y lo pasaba a
  `PressHistory`, descubrimientos, informe cerrado, descargas, cita y contacto;
  además `PressHistory` tenía `getSiteUrl()` como fallback. Los enlaces y citas
  visibles repetían el mismo cambio de origen.

En producción (origen `https://datosbizi.com`) ambos valores coinciden, lo que
explica que la sonda pública de 1440 px no reprodujera el error; en local/PGlite
sí se reproducía en todas las capturas. No se encontraron otras diferencias
efectivas en el HTML SSR auditado: las fechas de prensa salen de `loadedAt` y
de los datos serializados del loader, y los textos/related links son
deterministas.

## 2. Corrección

- `src/app/about.tsx`: usa `instance.siteUrl` de la configuración pública
  serializada por el servidor para la cita visible y el JSON-LD `AboutPage`.
  Elimina `getSiteUrl()` y `toAbsoluteRouteUrl()` de la página.
- `src/app/prensa.tsx`: usa `instance.siteUrl` para la cita, el JSON-LD
  `WebPage` y todos los componentes de prensa; elimina `getSiteUrl()`.
- `src/components/PressHistory.tsx`: el fallback de `siteUrl` pasa a ser
  `instance.siteUrl` en lugar de `getSiteUrl()`.
- `tests/seo-page-contract.test.ts`: actualiza la comprobación de fuente del
  `publisher` de `/about` a la variable `siteUrl` (mismo contrato SEO).

No se ha modificado `getSiteUrl()` para no afectar a otras rutas, no se ha
añadido ningún `suppressHydrationWarning` nuevo (los scripts JSON-LD ya lo
tenían) y no se oculta ningún aviso de React.

## 3. Prueba específica

`tests/secondary-hydration.test.tsx` simula el caso PGlite:

1. Renderiza en servidor las páginas reales de ruta (`/about` y `/prensa`) con
   `APP_URL=https://datosbizi.com` y la configuración pública serializada.
2. Antes de hidratar entrega `window.__BICIDASHBOARD_INSTANCE_CONFIG__` (como
   hace `__root`) y hace que `getSiteUrl()` devuelva un origen de navegador
   distinto: `http://127.0.0.1:3100`.
3. Ejecuta `renderToString` + `hydrateRoot` y comprueba que no hay errores de
   hidratación y que el HTML visible/enlaces usan el sitio configurado, no el
   origen del navegador.

Antes de la corrección la prueba reproducía el fallo en ambas rutas con el
mismo mensaje de React (#418) y la diferencia exacta
`+ http://127.0.0.1:3100` / `- https://datosbizi.com` en la cita visible y en
los enlaces de prensa. Tras la corrección:

```bash
bunx vitest run tests/secondary-hydration.test.tsx tests/secondary-pages.test.tsx tests/interior-layout.test.tsx
# 3 archivos, 16 pruebas superadas

bunx vitest run tests/press-briefing.test.ts tests/press-workspace.test.tsx \
  tests/press-sections.test.tsx tests/press-route.test.ts \
  tests/growth-press-ui.test.tsx tests/growth-press-server.test.ts \
  tests/lib/press.test.ts
# 7 archivos, 37 pruebas superadas (incluidas en el total de 53 con las 3 anteriores)

bunx oxlint src/app/about.tsx src/app/prensa.tsx src/components/PressHistory.tsx \
  tests/secondary-hydration.test.tsx tests/seo-page-contract.test.ts
# sin avisos

bunx vitest run tests/public-ux-regressions.test.ts \
  -t "about page|public copy avoids stale|footer clarifies"
bunx vitest run tests/seo-page-contract.test.ts \
  -t "about page|generic canonical landings|real components"
# filtros superados
```

`tsc --noEmit` no reporta errores en los archivos tocados. No se ejecutó build
global, no se levantó de nuevo PGlite/navegador y no se hicieron capturas; la
prueba reproduce el mecanismo exacto de SSR + hidratación en jsdom.
