# Compartir e insertar contenido

## 1. Situación inicial

- `ShareButton` (Web Share API con fallback a WhatsApp y copiar enlace) ya existe y se
  usa en fichas de estación, informes y comparador.
- `src/lib/og-cards.ts` genera tarjetas OG 1200×630 en SVG y las sirve como PNG en
  `/api/og/station` y `/api/og/network`.
- No existe sistema de widgets `/embed`.
- Hasta esta entrega no había OG dinámico para barrios, informes, descubrimientos,
  destinos ni acontecimientos.

## 2. Cambios realizados

- Las nuevas páginas de **destinos**, **descubrimientos** y **acontecimientos** incluyen
  `ShareButton` con mensaje contextual (titular y enlace permanente), por lo que se
  pueden compartir estación, destino, descubrimiento y evento con el mismo componente.
- Los metadatos Open Graph usan `buildSeoHead` con título/descripción específicos; los
  destinos y eventos tienen URL permanente y canonical.
- La analítica de compartir/copiar reutiliza `share_action` y `copy_action`.
- **OG dinámico** en `/api/og/growth?kind=…&key=…` para:
  - `district` con clave `slug` (p. ej. `universidad`).
  - `report` con clave `YYYY-MM`.
  - `insight` con clave `YYYY/MM/slug`.
  - `destination` con clave `slug`.
  - `event` con clave `YYYY/slug`.
- Helper ligero para cliente en `src/lib/growth-og.ts`: `growthOgPath(kind, key)`
  devuelve la ruta relativa que las páginas pueden pasar a `socialImagePath` en
  `buildSeoHead`/`head()`.
- La ruta reutiliza `og-cards.ts` y Resvg (`svgResponse`, `escapeSvgText`,
  `buildFallbackOgCard`, 1200×630), sin dependencias nuevas.
- Validación y seguridad:
  - Formatos de clave estrictos y acotados; la clave nunca se refleja en la imagen ni en
    las respuestas de error.
  - Barrio: se valida contra el GeoJSON de distritos de la instancia y solo se resumen
    estaciones actuales del barrio.
  - Informe: solo meses dentro de la ventana pública y datos ya cacheados (informe
    sellado/en curso o serie mensual cacheada); no se reconstruye el informe ni se
    consultan agregados históricos por petición.
  - Descubrimiento: se lee únicamente el catálogo público cacheado de la ciudad y mes
    pedidos, rechazando catálogos degradados o de otra ciudad.
  - Destino y acontecimiento: catálogos públicos estáticos y solo disponibles en la
    ciudad growth configurada (Zaragoza); sin ejecutar análisis histórico de eventos.
  - Cualquier recurso inexistente, dato no disponible, error de datos o ciudad no
    permitida devuelve la tarjeta genérica de red.
- Caché y límites: `Cache-Control` corto (`public, max-age=120,
  stale-while-revalidate=300`) y límite de 60 peticiones/minuto en el namespace
  `public-og`, compartido con las tarjetas de estación y red.

## 3. Widgets y OG dinámico

- **Widgets insertables** (`/embed/estacion/:id`, `/embed/barrio/:slug`,
  `/embed/informe/:mes`, `/embed/descubrimiento/:slug`) implementados con CSP
  estricta, escaping HTML, `noindex`, temas y cuota por IP. Solo se permiten orígenes
  HTTPS explícitos mediante `EMBED_FRAME_ANCESTORS`; por defecto siguen `DENY`.
- **OG dinámico** (`/api/og/growth?kind=...&key=...`) conectado en los `head()` de
  barrio, informe, descubrimiento, destino y evento. Las claves inválidas responden
  400 con `no-store`; los recursos inexistentes usan la tarjeta genérica.

## 4. Pruebas

- Compartir queda cubierto por las pruebas existentes de `ShareButton`, `TrackedLink` y
  analítica; las páginas nuevas usan esos mismos componentes.
- OG dinámico cubierto por `tests/growth-og.test.ts`, `tests/growth-og-data.test.ts` y
  `tests/growth-og-route.test.ts`: helper de rutas, validación de claves, escape SVG,
  resolución con datos públicos, aislamiento por ciudad, fallback seguro, solo caché en
  informe/descubrimiento, PNG 1200×630, cabeceras de seguridad, caché corta y límites.
- Conectado en los `head()` de barrio, informe, descubrimiento, destino y evento.
