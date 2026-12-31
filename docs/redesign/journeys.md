# QA funcional de recorridos · 2026-12-31

Validación en copia temporal independiente (`/tmp/opencode/journeys-src`),
compilada en esa copia y servida en `http://127.0.0.1:3124` con la base local
PGlite de QA (`127.0.0.1:5433`). No se modificó código de la aplicación: solo
se añadió este informe. Chromium headless (Playwright) en 320×800, 390×844,
768×1024 y 1440×900. El servidor y los navegadores de la prueba se cerraron al
terminar; los procesos de otros agentes (PGlite 5433 y servidor 3100) no se
tocaron.

## Recorridos

| Recorrido | 320 | 390 | 768 | 1440 | Resultado |
|---|---|---|---|---|---|
| Destinos → Planificador con `?destino=slug`, precarga y swap | OK | OK | OK | OK | Enlace de tarjeta y de ficha `/planificar?destino=plaza-del-pilar`; destino precargado «Plaza del Pilar», chip activo y nota de precarga; swap con `Calle Mayor 1` intercambia y vuelve a dejar el estado original; slug inválido no precarga. |
| Estación → Barrio → Comparar (enlace) | OK | OK | OK | OK | Estación 101 → enlace `/estadisticas/barrios/centro`; barrio → enlace `/comparar?dimension=districts&left=centro&right=city-average`; la página del comparador responde 200, título correcto y sin error interno. |
| Cabecera: grupos y teclado | OK | OK | OK | OK | Escritorio (768/1440): los 4 grupos (`Moverme`, `Explorar`, `Analizar`, `Datos abiertos`) abren con Espacio/Enter, solo hay un panel abierto, Tab entra en el panel, Escape cierra y devuelve foco al botón. Móvil (320/390): botón de menú con `aria-expanded`/`aria-controls`, panel con 4 grupos y 19 enlaces, `scrollWidth === clientWidth`, Escape cierra y devuelve foco. |
| Pie sin Redistribución duplicada | OK | OK | OK | OK | Exactamente 1 enlace a `/estadisticas/redistribucion` en el pie; 0 enlaces a `/dashboard/redistribucion`; no duplicado en hubs/legal. |

## Consola y errores

- **Errores de consola de la app: 0** salvo 1 `Failed to load resource: 429` de
  `/api/relay` durante `/comparar` a 320×800. El relay de Sentry devolvió 429
  por límite de tasa del entorno (Redis no disponible: fallback en memoria) y
  además se registró 1 POST `/api/relay` abortado al navegar. No afecta al
  recorrido; es ruido de telemetría/limitación local.
- **Errores de página:** 0 en las pasadas finales. Se observó **1 vez** un
  `Minified React error #418` (hydration mismatch) en la home a 1440×900 en la
  primera pasada; no se reprodujo en las dos pasadas siguientes. Queda como
  aviso intermitente a vigilar, fuera de los cuatro recorridos principales.
- **Errores de terceros:** 110 errores de red y 12 warnings de WebGL/glyphs por
  bloquear en la QA las peticiones externas de mapa (`tile.openstreetmap.org` y
  `tiles.openfreemap.org`). Se bloquearon deliberadamente para aislar la app;
  no son errores de la aplicación. No se validó la carga visual de teselas.
- **HTTP de la app:** 0 errores de documentos/JS/CSS de rutas; solo el 429 de
  `/api/relay` y los 500/404 de enlaces descritos abajo.

## Overflow horizontal

34 comprobaciones (8 páginas × 4 viewports + menú móvil abierto en 320/390):
**0 desbordamientos**. Páginas medidas: `/destinos`, `/planificar` (válido e
inválido), `/destinos/plaza-del-pilar`, `/estadisticas/estaciones/101`,
`/estadisticas/barrios/centro`, `/comparar` y `/`. El panel móvil tampoco
desborda (320/320 y 390/390 px).

## Enlaces rotos y comprobación de enlaces

Se comprobaron 69 enlaces internos únicos recogidos durante los recorridos
(estado HTTP final siguiendo redirecciones):

1. **`/comparar?dimension=stations&left=101&right=270` → 500.** Sale del
   enlace «Comparar» de la ficha de estación (y del mismo patrón de selección
   del directorio). El error de servidor es de validación de la ruta:
   `Invalid input: expected string, received number` en `left` y `right`; los
   IDs numéricos de estación llegan como número al `validateSearch` que espera
   string. Afecta a cualquier comparación de estaciones con IDs puramente
   numéricos. **No corregido** (sin cambios de código).
2. **`/estadisticas/barrios/casco-historico` → 404.** Enlazado desde la ficha
   de destino `/destinos/plaza-del-pilar` («Ver barrio Casco Histórico»). El
   snapshot de barrios de la BD QA solo publica barrios con estaciones
   (`centro`, `universidad`); `casco-historico` y también `la-almozara`
   (destino Delicias) devuelven 404 en este entorno. El enlace no comprueba que
   el barrio exista en el snapshot publicado. **No corregido**.
3. **`/api/auth/login?returnTo=…` (8 variantes) → 429.** Redirigen a Auth0
   (`dev-…us.auth0.com`) y el proveedor externo respondió 429 durante la
   batería de comprobación. No es un enlace roto de producto; es límite del
   proveedor externo en la QA.

Observación menor: el pie contiene dos enlaces distintos al mismo destino
`/developers` («API» y «API pública»). No afecta a la duplicidad de
Redistribución, que es correcta.

## Límites

- La validación usó la BD local PGlite de QA con datos sintéticos y sin Redis;
  no representa producción ni datos reales. El snapshot de barrios solo tenía
  cobertura en Centro y Universidad.
- Las peticiones externas de mapas se bloquearon para evitar ruido de red; por
  ello no se evaluó el render de teselas ni los errores de terceros.
- No se validaron cambios de código ni se ejecutó build en el workspace; el
  build y la copia fueron exclusivamente temporales.
- El fallo 500 del comparador de estaciones y los 404 de barrios desde destinos
  quedan registrados para corregir en las entregas de comparador/destinos; esta
  tarea era solo de QA y documentación.
