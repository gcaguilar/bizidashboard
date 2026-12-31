# Entrega 7 · Páginas secundarias, SEO informativo, 404 y errores

Fecha: 2026-12-31. Ámbito exclusivo de esta entrega: `/about`, `/contacto`,
`/preguntas-frecuentes`, `/estado`, `/privacidad`, `/aviso-legal`, las cuatro
landings informativas que comparten `src/app/_seo/SeoLandingPageComponent.tsx`,
`NotFoundPage`, `PublicErrorPage`, `src/lib/faq-content.ts`, la prueba propia y
esta documentación. Sin commits ni despliegue.

No se han editado `src/app/__root.tsx`, el layout común, `src/styles.css`,
tokens, `Header`, `Footer`, `SiteBreadcrumbs`, `TrackedLink`, `TrackedAnchor`,
`PublicSearchForm`, `StatusBanner`, `PublicPageLoading`, rutas, sitemap ni
diccionarios i18n. Tampoco se han tocado otras áreas en curso (dashboard,
informes, estadísticas, metodología, desarrolladores, etc.).

## 1. Auditoría previa

### Páginas secundarias

- **Cabeceras duplicadas**: `about`, `contacto`, `preguntas-frecuentes`,
  `estado`, `privacidad` y `aviso-legal` repetían a mano el marcado de
  `ui-page-hero`, el H1 y las migas, en lugar de usar `InteriorHeader`.
- **Relacionados dispersos**: `about` tenía una lista manual de «Enlaces de
  interés»; el resto no ofrecía bloque de relacionados. Las landings SEO
  repetían una sección propia de «Rutas relacionadas».
- **FAQ con datos obsoletos**: `src/lib/faq-content.ts` fijaba «A 20 de octubre
  de 2026 … 276 estaciones» y «A las 14:19 del 20 de octubre de 2026 … 1.154
  bicis y 4.221 anclajes»; además el año de citación estaba fijo en 2026. Esas
  cifras se copiaban también al JSON-LD `FAQPage`.
- **Estado**: el JSON-LD `Dataset` usaba `url: appRoutes.status()` (relativa);
  el botón de «Detalles técnicos» no exponía `aria-expanded`/`aria-controls`;
  el punto de salud era solo visual y el aviso de incidencias/estado correcto
  era texto plano en vez de `Alert`.
- **Legales**: el contenido legal, fechas y `noindex, follow` eran correctos.
  Se ha conservado el texto íntegro; los únicos cambios son de envoltorio
  (`InteriorHeader` y `RelatedContent`).
- **Enlaces y accesibilidad revisados**: los enlaces internos usan
  `TrackedLink`; los externos `TrackedAnchor` o `<a>` con
  `rel="noopener noreferrer"`; las listas de contacto pasan a `<ul>` real.
  `about` y las landings usan configuración de instancia para marca, ciudad y
  sistema (sin literales de una ciudad concreta). `contacto` mantiene sus
  canales condicionados a la configuración de instancia.
- **Hallazgos no modificados por alcance/instrucción**: `contactUrl` existe en
  la configuración pero la página de contacto no lo muestra (se mantiene el
  comportamiento actual); `aviso-legal` mantiene la mención literal a «GPL-3.0
  en GitHub» para no alterar el texto legal; `PublicPageLoading` sigue sin
  `role="status"`; las fechas legales y el «Actualizado» de las landings SEO
  mantienen su formato y valor.

### SEO informativo

`cuantas-estaciones-tiene`, `donde-hay-bici`, `como-funciona` y
`que-app-usar-bici-publica` comparten `SeoLandingPageComponent`. La auditoría
confirmó que ya conservaban `head`, canonical, JSON-LD `CollectionPage`,
`ItemList`, `FAQPage`, CTA rastreados y contenido multi-ciudad desde
`seo-pages.ts`; faltaba adoptar las primitivas visuales comunes y los estados
`Alert`/`EmptyStateCard`.

### 404 y errores

`NotFoundPage` y `PublicErrorPage` usaban marcado propio centrado; el error
tenía la errata «Ocurrio». `RouteErrorReporter` se mantiene intacto.

## 2. Cambios realizados

- **`InteriorHeader` + `RelatedContent`** en `about`, `contacto`,
  `preguntas-frecuentes`, `estado`, `privacidad`, `aviso-legal`,
  `SeoLandingPageComponent`, `NotFoundPage` y `PublicErrorPage`. Las migas se
  delegan en `InteriorHeader` (que usa `SiteBreadcrumbs`); el último elemento
  queda como página actual. Los relacionados se construyen con `appRoutes` y
  se deduplican/excluyen/localizan desde `RelatedContent` (máximo 4).
- **`about`**: título y descripción en `InteriorHeader`, chip «Sobre el
  proyecto», año de citación calculado en módulo, bloque de relacionados con
  `RelatedContent` (se conserva el enlace al repositorio en el texto de «Quién
  lo hace»). Se mantiene el JSON-LD `AboutPage`.
- **`contacto`**: `InteriorHeader`, listas semánticas en «Antes de escribir»,
  `RelatedContent` con FAQ, proyecto, metodología y estado. Se conservan los
  canales condicionales, el `ContactPage` JSON-LD y el tracker.
- **`preguntas-frecuentes`**: `InteriorHeader`, `RelatedContent` y respuestas
  de `faq-content.ts` sin cifras/fechas obsoletas. El JSON-LD `FAQPage` se
  genera con las respuestas actualizadas; se conservan enlaces rápidos y
  enlaces por pregunta.
- **`estado`**: `InteriorHeader` con chips de muestra, salud, cobertura y API;
  acciones y buscador en el slot `actions`; `Alert` para el aviso de estado;
  `aria-hidden` en el indicador visual; botón de detalles con
  `aria-expanded`, `aria-controls` y `type="button"`; sección de detalles con
  `id="status-technical-details"`; `Dataset.url` absoluta con
  `toAbsoluteRouteUrl(appRoutes.status())`; `RelatedContent` final. El
  `StatusBanner` compartido de dashboard no se ha modificado.
- **`privacidad` y `aviso-legal`**: `InteriorHeader` y `RelatedContent`. Se
  conservan literalmente todos los apartados, fechas, enlaces internos,
  `robots: 'noindex, follow'` y el JSON-LD existente donde aplica.
- **SEO informativo**: `SeoLandingPageComponent` usa `InteriorHeader` (kicker,
  cadencia y fecha como chips), `RelatedContent` con título «Rutas
  relacionadas», `Alert` para `emptyReason`, `EmptyStateCard` para listas
  vacías, tarjetas `ui-metric-card` para métricas y `ui-surface-block` para
  elementos enlazados. No cambian `seo-pages.ts`, `content`, `head`, URLs,
  canonical, JSON-LD ni el modo multi-ciudad.
- **404 y errores**: `NotFoundPage` usa `InteriorHeader`, CTA principal «Volver
  al inicio» y relacionados; `PublicErrorPage` usa `InteriorHeader`, `Alert`
  con `role="alert"`, corrige «Ocurrió» y conserva `RouteErrorReporter`,
  «Ver estado» y «Volver al inicio» con relacionados.
- **Tema y estilos**: solo tokens semánticos y utilidades `.ui-*` existentes;
  sin hex nuevos, sin CSS global y sin dependencias nuevas. Los componentes
  heredan claro/oscuro.

## 3. Pruebas

Comandos ejecutados (sin build global):

```bash
bunx vitest run tests/secondary-pages.test.tsx tests/interior-layout.test.tsx
bunx vitest run tests/public-ux-regressions.test.ts \
  -t "about page|public copy avoids stale|footer clarifies"
bunx vitest run tests/seo-page-contract.test.ts \
  -t "about page|generic canonical landings|real components"
bunx oxlint src/app/about.tsx src/app/contacto.tsx \
  src/app/preguntas-frecuentes.tsx src/app/estado.tsx \
  src/app/privacidad.tsx src/app/aviso-legal.tsx \
  src/app/_seo/SeoLandingPageComponent.tsx \
  src/app/_components/NotFoundPage.tsx \
  src/app/_components/PublicErrorPage.tsx \
  src/lib/faq-content.ts tests/secondary-pages.test.tsx
```

Resultados:

- `tests/secondary-pages.test.tsx` + `tests/interior-layout.test.tsx`: 14
  pruebas superadas (2 archivos, 0 fallos).
- Filtros de regresión pública y contrato SEO: 6 pruebas superadas, 64
  omitidas por filtro.
- `oxlint`: sin avisos en los archivos tocados.
- `tsc --noEmit`: sin errores en los archivos modificados; el repositorio
  mantiene errores previos/ajenos en otras áreas en curso.
- No se ha ejecutado build global, suite completa ni capturas de navegador en
  esta entrega.

La prueba propia (`tests/secondary-pages.test.tsx`) cubre: adopción de
`InteriorHeader`/`RelatedContent` sin H1 ni `SiteBreadcrumbs` duplicados en las
nueve superficies; conservación literal de los textos legales y `noindex`;
ausencia de cifras/fechas obsoletas en la FAQ; URL absoluta del JSON-LD de
estado y accesibilidad del desplegable técnico; render SSR de la landing SEO
(hero, métricas, enlaces, FAQ, relacionados, JSON-LD, alerta de datos
parciales y estado vacío); y render de 404/error con acciones de recuperación,
relacionados, `role="alert"` y reporte del error.

## Seguimiento · Hidratación de `/about` y `/prensa`

Ver [`hydration-about-prensa.md`](./hydration-about-prensa.md): el React #418 de
`browser-before.md` se confirmó como diferencia de `getSiteUrl()` entre
servidor y navegador en local/PGlite; se corrigió usando la configuración
pública serializada (`instance.siteUrl`), sin tocar infraestructura común ni
ocultar avisos, con prueba propia de SSR + `hydrateRoot`.
