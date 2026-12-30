# Widgets insertables `/embed`

Fecha: 2026-12-30

## 1. Alcance

Se añaden cuatro widgets públicos autocontenidos, servidos como rutas de servidor
aisladas (sin layout global, cabecera ni pie del observatorio):

| Ruta | Datos públicos | Enlace de atribución |
|---|---|---|
| `/embed/estacion/:id` | Ficha pública de estación (`getStationSeoRowById`) | `/estadisticas/estaciones/:id` |
| `/embed/barrio/:slug` | Agregados públicos de barrio (`getDistrictSeoRowBySlug`) | `/estadisticas/barrios/:slug` |
| `/embed/informe/:mes` | Informe mensual público (`buildMonthlyReport`) | `/informes/:mes` |
| `/embed/descubrimiento/:slug` | Descubrimiento publicado e indexable de la caché pública (`getCachedPublicInsights`; opcional `?mes=YYYY-MM` con `getInsightBySlug`) | `/descubre/:year/:month/:slug` |

Cada widget es HTML completo, sin JavaScript:
- `Content-Type: text/html; charset=utf-8`.
- `meta robots: noindex, nofollow` y `X-Robots-Tag: noindex, nofollow`.
- Atribución enlazada al contenido original con `target="_blank"` y
  `rel="noopener noreferrer"`; el nombre de marca y la URL salen de la
  configuración de instancia (`BRAND_NAME`/`APP_URL`).
- Fecha de actualización cuando la fuente la aporta (muestra, informe o
  descubrimiento).
- Tema claro/oscuro/automático con `?tema=claro|oscuro|auto` (también
  `?theme=light|dark|auto`); por defecto `auto` respeta `prefers-color-scheme`.
- Diseño adaptable con CSS grid fluido y tokens propios sin recursos externos.
- Todos los textos, URLs, estadísticas y fechas se escapan con
  `escapeEmbedHtml`; no se acepta HTML arbitrario ni se reflejan parámetros
  inválidos de la petición.

Los datos se proyectan a un modelo público mínimo (título, métricas, resumen,
enlace y fecha). No se serializan objetos internos, rankings completos, correos,
tokens, claves ni mensajes de error.

## 2. Cabeceras reales y política de incrustación

La configuración está **cerrada por defecto**. Solo se abre para las cuatro rutas
válidas anteriores y para orígenes HTTPS presentes en una lista explícita:

```env
# Lista separada por comas de orígenes HTTPS exactos (sin comodines ni HTTP)
EMBED_FRAME_ANCESTORS=https://medio.example.com,https://partner.example.org
```

Se aceptan como alias los nombres
`CSP_EMBED_FRAME_ANCESTORS`, `CSP_FRAME_ANCESTORS_ORIGINS`,
`CSP_FRAME_ANCESTORS`, `EMBED_ALLOWED_ORIGINS` y `EMBED_ORIGINS`. Cualquier
entrada ausente, `http://`, con comodín, credenciales o malformada se ignora y
deja la política cerrada.

Comportamiento en `ops/start-server.mjs` (y coherente en cada handler):

- **Resto de rutas** (`/`, `/api/*`, estáticos, `/embed` incompleto o con
  sección/segmento inválido): se mantiene
  `X-Frame-Options: DENY` y la CSP global con `frame-ancestors 'none'`.
- **Ruta `/embed/*` válida con orígenes configurados**: se elimina
  `X-Frame-Options` y la CSP responde
  `frame-ancestors <orígenes HTTPS permitidos>`. El resto de directivas CSP se
  mantiene igual que la política global.
- **Ruta `/embed/*` válida sin orígenes configurados o con configuración
  inválida**: se mantiene `X-Frame-Options: DENY` y
  `frame-ancestors 'none'`.

`src/lib/security/csp.mjs` acepta un segundo argumento opcional
`{ frameAncestors }` para construir la CSP de la ruta embed sin cambiar el valor
por defecto (`frame-ancestors 'none'`). `resolveEmbedFrameHeaders` en
`src/lib/embed-policy.ts` centraliza la decisión para servidor y handlers.

## 3. Caché, consumo y errores

- Estación y barrio: `public, max-age=60, s-maxage=120, stale-while-revalidate=300`.
- Descubrimiento: `public, max-age=300, s-maxage=600, stale-while-revalidate=1800`.
- Informe mensual cerrado: `public, max-age=300, s-maxage=3600, stale-while-revalidate=86400`;
  mes en curso: misma caché corta que estación/barrio.
- 404 público: `public, max-age=60, s-maxage=60`, HTML genérico sin detalles
  internos.
- Límite de consumo: 60 peticiones/minuto por IP con `consumeRateLimit`
  (namespace `public-embed`); al superarlo responde `429` HTML noindex,
  `Cache-Control: no-store`, `Retry-After` y cabeceras `X-RateLimit-*`. Si el
  limitador falla, la respuesta es fail-closed; la cuota se ata a IP y no a la query.
- Un identificador desconocido, un mes inválido, un descubrimiento retirado/no
  indexable/borrador o un fallo del cargador responden `404` HTML genérico.

## 4. Archivos

- `src/lib/embed-policy.ts`: lista de orígenes, validación de rutas y decisión de
  cabeceras.
- `src/lib/embed.ts`: modelo, temas, escape y render HTML seguro.
- `src/lib/embed-data.ts`: cargadores públicos y proyección mínima de datos.
- `src/lib/embed-http.ts`: respuesta HTML, caché, rate limit y cabeceras.
- `src/server-functions/embed.ts`: envoltorios `createServerFn` reutilizables.
- `src/app/embed/estacion/$id.ts`, `src/app/embed/barrio/$slug.ts`,
  `src/app/embed/informe/$mes.ts`,
  `src/app/embed/descubrimiento/$slug.ts`: handlers GET aislados.
- `ops/start-server.mjs`: aplicación de cabeceras por ruta real.
- `src/lib/security/csp.mjs`: opción interna de `frameAncestors`.
- `tests/growth-embed-*.test.ts`: regresión de política, render, datos y rutas.

## 5. Pruebas y límites

Pruebas ejecutadas (Vitest específico, sin build):

```bash
bunx vitest run tests/growth-embed-policy.test.ts tests/growth-embed-render.test.ts tests/growth-embed-data.test.ts tests/growth-embed-routes.test.ts
```

Integración posterior: `routeTree.gen.ts` fue regenerado y las cuatro rutas
`/embed/*` y `/api/og/growth` están registradas. No se añadieron migraciones,
dependencias, despliegue ni commit.

Límites conocidos:
- El widget de descubrimiento sin `?mes=` solo busca en la caché pública del mes
  por defecto; un hallazgo histórico requiere `?mes=YYYY-MM`.
- `/embed/*` no se incluye en sitemap y queda `noindex` por diseño.
- Las pruebas de cabeceras cubren la función pura de política y el cableado del
  servidor; una comprobación HTTP real en staging debe verificarse tras el
  despliegue.
