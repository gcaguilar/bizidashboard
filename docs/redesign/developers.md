# Entrega 7 · Desarrolladores (`/developers`)

Fecha: 2026-12-31. Ámbito: `/developers`, `src/server-functions/developers.ts`,
componentes exclusivos de `src/app/developers/_components/`,
`src/app/_components/DeveloperApiRegistration.tsx`, prueba propia y esta
documentación. Rama `main`, sin commits ni despliegue. No se modifican rutas,
OpenAPI compartido, handlers de API ni permisos.

## 1. Auditoría de la fuente real

La auditoría se hizo sobre `src/app/api/**`, `src/lib/security/**`,
`src/lib/auth/**`, `src/lib/security/public-api*.ts` y las pruebas de ruta
existentes. El catálogo de la página ya no se deriva únicamente de
`openApiDocument`.

### Endpoints y gating real

| Ruta | Método | Límite anónimo | Clave / auth | Notas comprobadas |
|---|---|---|---|---|
| `/api/status` | GET | 40/min IP | No | `format=csv` público |
| `/api/stations` | GET | 40/min IP | No | `format=csv` público |
| `/api/rankings` | GET | 40/min IP | No | `limit` real 1–200; `type=turnover\|availability`; CSV público |
| `/api/alerts` | GET | 40/min IP | No | `limit` 1–200 |
| `/api/alerts/history` | GET | 20/min IP | Solo si `limit > 500` | CSV público con `limit` por defecto (200); 2000 máx. |
| `/api/patterns` | GET | 30/min IP | No | `stationId` obligatorio |
| `/api/heatmap` | GET | 30/min IP | No | `stationId` obligatorio |
| `/api/mobility` | GET | 30/min IP | No | Ventanas 1–365; nunca exige clave |
| `/api/history` | GET | 40/min IP | No | `format=csv` público; `days` 1–365 |
| `/api/predictions` | GET | 15/min IP | No | `stationId` obligatorio; 404 si no existe |
| `/api/reports` | GET | 30/min IP | No | `format=json\|csv\|pdf`; `locale=en` opcional |
| `/api/rebalancing-report` | GET | 20/min IP | `format=csv` o ventana efectiva 60/90 días | `days` se redondea a 1/7/15/30/60/90 |
| `/api/openapi.json` | GET | 20/min IP | No | Documento OpenAPI 3.1 v0.5.0 incompleto |
| `/api/app-versions` | GET | 30/min IP | No | Allowlist de versiones móviles |
| `/api/version` | GET | Sin límite propio | No | Puede ejecutar `git` si faltan variables |
| `/api/health/live` | GET | Sin límite propio | No | Sonda de vida |
| `/api/health/ready` | GET | 20/30 s IP | No | BD + frescura < 5 min; 503 si falla |
| `/api/collect` | GET/POST | 6/min IP y clave | `x-ops-api-key` (o `COLLECT_API_KEY`) | 503 si no está configurado |
| `/api/ops/sentry-test` | POST | 6/min IP y clave | `x-ops-api-key` | 503 sin DSN |
| `/api/relay` | POST | 20/min IP | No | Túnel Sentry; otros métodos 405 |

- **Credenciales de lectura:** una clave válida (`x-api-key`) es opcional en
  las rutas con `withPublicApiRoute` y sustituye el cupo anónimo por el de la
  clave (100/min por defecto, personalizable). Un Bearer de Auth0 requiere
  `read:dashboard` para cualquier lectura y `read:exports` en rutas elevadas;
  sin ese scope responde 403. La sesión HttpOnly del portal también satisface
  las rutas elevadas.
- **Portal:** login Auth0 Authorization Code; sesión cifrada de 1 h; clave
  personal mostrada una sola vez y almacenada como hash; máximo 5 claves
  activas; alta y revocación limitadas a 5/hora por IP y con comprobación de
  mismo origen; listado sin secreto.
- **Apps móviles:** alta `POST /api/install/register` con prueba Ed25519
  (10/5 min por IP y dispositivo); refresco `POST /api/token/refresh` con
  rotación y ventana de gracia (30/5 min); `POST /api/geo/search` y
  `POST /api/geo/reverse` con `Authorization: Bearer`, `X-Installation-Id` y
  cuerpo firmado Ed25519 `timestamp + "." + JSON.stringify(body sin signature)`
  (60/min por IP e instalación); `GET` responde 405 y hay allowlist CORS.
- **Límites:** `withPublicApiRoute` devuelve `X-RateLimit-Limit`,
  `X-RateLimit-Remaining`, `X-RateLimit-Reset`; 429 con `Retry-After`; ETag/304
  en GET 200 JSON/CSV de esas rutas. En tests el rate limit se omite (bypass);
  en producción sin Redis cae a límite local por proceso.

### Discrepancias encontradas y corregidas en la interfaz

1. **Gating de CSV y movilidad:** el texto anterior afirmaba que
   `/api/history?format=csv`, `/api/alerts/history?format=csv` y la
   «movilidad extendida» exigían clave. La fuente muestra:
   - `/api/history` y `/api/mobility` tienen `requireApiKey: false`.
   - `/api/alerts/history` solo exige clave cuando `limit > 500`.
   - `/api/rebalancing-report` exige clave con `format=csv` o ventana
     efectiva > 30 días (presets 60/90; 31–59 se redondea a 30).
   - El ejemplo anterior usaba `x-api-key` sobre `/api/history?format=csv`;
     se sustituyó por ejemplos públicos reales (`/api/status`) y una nota
     correcta para rebalancing.
2. **OpenAPI incompleto:** el documento compartido declara 16 paths y omite
   predictions, versiones, auth, developer, móvil y OG. La página ahora
   documenta 33 entradas reales agrupadas (datos públicos, especificación y
   salud, portal de desarrollador, apps móviles y operación) e incluye
   `/api/predictions`, `/api/app-versions` y `/api/version`. El documento
   OpenAPI no se ha tocado (fuera de alcance y contrato servido por API);
   la interfaz declara explícitamente que es un subconjunto.
3. **Correlación `X-Request-Id`:** la copia anterior afirmaba que todas las
   respuestas devolvían `X-Request-Id` y reutilizaban el del cliente. En la
   fuente, `withProtect` genera un UUID interno que no lee el header entrante
   ni lo añade a la respuesta; `withApiRequest` existe pero no se usa; el
   proxy solo añade la cabecera en sus respuestas propias. Se eliminó la
   afirmación de la interfaz, del ejemplo y del changelog. No se cambió el
   comportamiento de la API.
4. **Auth móvil:** la copia decía «firma HMAC» y «puede volverse obligatoria
   por feature flag». El código exige siempre firma **Ed25519** en geo y
   prueba Ed25519 en el alta; se corrigió.
5. **Copy y acentos:** el loader anterior tenía textos sin tildes
   (`Operacion`, `Autenticacion`, `Supervision`, etc.) y detalles de ejemplo
   incompletos. Se reescribieron en español natural y con datos dinámicos de
   la instancia.

### Fuera de alcance / limitaciones conocidas

- `src/lib/openapi-document.ts`, `README.md` y los handlers de API conservan
  sus afirmaciones o carencias previas (`X-Request-Id` no emitido por rutas,
  gating no coincidente en README). No se modificaron por la restricción de
  tocar solo `/developers` y componentes exclusivos y no cambiar API/permisos.
- `/developers` sigue siendo solo español según `TRANSLATED_ROUTE_PATTERNS` y
  `docs/i18n/english-version.md`; no se añadió `/en/developers` ni se tocaron
  diccionarios compartidos. Cabecera, pie y buscador mantienen su i18n.
- No se ejecutó build global, E2E con navegador ni capturas en esta entrega;
  la comprobación fue de unidad/DOM, tipos dirigidos y lint.

## 2. Cambios realizados

### Módulo propio de contenido

`src/app/developers/_components/developers-content.ts` concentra:

- `DEVELOPER_ANCHORS` con anclas estables (`#accesos`, `#primeros-pasos`,
  `#descargas`, `#acceso`, `#register-api`, `#endpoints`,
  `#rebalancing-api`, `#metodologia`, `#versiones`, `#usos-academicos`).
- `DEVELOPER_ENDPOINT_GROUPS` / `DEVELOPER_ENDPOINTS`: catálogo real de 33
  entradas con método, ruta, parámetros, auth, límite y notas; generador de
  id `endpoint-<metodo>-<ruta>`.
- `getDeveloperAccessPaths()`: accesos **Investigar**, **Desarrollar**,
  **Visualizar** con enlaces a metodología, informes, descargas, primeros
  pasos, endpoints, registro de clave, mapa avanzado, estadísticas y estado.
- `getDeveloperCodeExamples(siteUrl)`: ejemplos cURL, Python y JavaScript
  ejecutables contra `/api/status` de la instancia actual.
- `getDeveloperCsvDownloads()`: estado de estaciones, ranking de fricción,
  resumen del sistema, histórico diario y historial de alertas (público hasta
  500 filas).
- `getDeveloperResourceLinks()`: OpenAPI, metodología con ancla
  `#registro-metricas`, `/api/app-versions` y `/api/version`.
- `getDeveloperAccessPolicies()`: seis reglas contrastadas (lectura pública,
  clave personal, sesión/Bearer, operación, apps móviles, límites/cabeceras).
- `getDeveloperMethodologyLinks()`, `getDeveloperUseCases()`,
  `getDeveloperAcademicUses()`, `getDeveloperRelatedLinks()`,
  `getDeveloperChangelog()` y `getDeveloperCitation()`.

### Página

`src/app/developers.tsx` usa `InteriorHeader` y `RelatedContent` del sistema
de diseño, mantiene `PageShell`, SEO (`buildSeoHead` con ruta `/developers`),
JSON-LD (`TechArticle`, `Dataset`, `ItemList`, migas), rastreadores de vista y
evento, `DataStateNotice`, `PublicSearchForm`, `DeveloperApiRegistration` y
`TrackedLink`/`TrackedAnchor`.

- **CTAs datos y API:** «Descargar datos» (`#descargas`) y «Empezar con la
  API» (`#primeros-pasos`) en cabecera, junto a los accesos existentes
  (OpenAPI, estado, metodología, MCP).
- **Accesos:** tarjetas Investigar / Desarrollar / Visualizar.
- **Tabs de ejemplos:** componente cliente `DeveloperCodeExamples` con tabs
  accesibles Base UI (`cURL`, `Python`, `JavaScript`), botón copiar con
  fallback a `document.execCommand`, estado `role="status"` visible y eventos
  `tab_change`/`copy_action`.
- **Descargas, metodología, versiones y usos académicos:** secciones con
  anclas estables; descargas CSV directas; recursos de especificación,
  metodología y versiones; versiones/novedades; cita sugerida con botón
  `DeveloperCopyButton`; usos académicos; casos de uso.
- **Datos y apariencia:** `cityName`, `systemName`, `brandName`, `siteUrl`,
  versión de datos y fuente salen de la configuración y del loader; los
  colores usan tokens semánticos (`--foreground`, `--muted`, `--border`,
  `--card`, `--secondary`, `--primary`, `--danger`) y utilidades `.ui-*`. Las
  claves de ejemplo y los textos visibles no contienen `BiziDashboard`.
- **Teclado:** tabs Base UI con foco gestionado; enlaces y botones nativos con
  `focus-visible` global; botones con `min-h-11`; `details` nativo en
  metodología (fuera de esta página) y controles de copia enfocables.

### Registro de claves

`DeveloperApiRegistration` conserva login, creación, listado, revocación y
cierre de sesión. Se actualizó el copy (clave mostrada una vez, hash, máximo 5
claves activas), se añadió `siteUrl` para el ejemplo `curl` con una ruta que
realmente exige clave (`/api/rebalancing-report?format=csv&days=15`), y se
sustituyeron colores literales por tokens y `role="alert"` en errores.

## 3. Pruebas y verificación

Comandos ejecutados (sin build global):

```bash
bunx vitest run tests/developers-redesign.test.tsx \
  tests/public-ux-regressions.test.ts \
  tests/seo-page-contract.test.ts \
  tests/interior-layout.test.tsx
bunx oxlint src/app/developers.tsx src/server-functions/developers.ts \
  src/app/developers/_components/developers-content.ts \
  src/app/developers/_components/DeveloperCodeExamples.tsx \
  src/app/developers/_components/DeveloperCopyButton.tsx \
  src/app/_components/DeveloperApiRegistration.tsx
bunx tsc --noEmit  (filtrado a los archivos tocados y la prueba propia)
```

Resultados:

- **87 pruebas superadas** en los 4 archivos (incluidas las 11 nuevas de
  `tests/developers-redesign.test.tsx`), sin fallos.
- `oxlint` sin avisos en los archivos de la entrega.
- `tsc --noEmit` sin errores en `src/app/developers*`,
  `src/server-functions/developers.ts`,
  `src/app/_components/DeveloperApiRegistration.tsx` ni la prueba propia.
- No se ejecutó build global ni Playwright; queda pendiente la comprobación
  visual en navegador de 390/768/1440 y tema oscuro si la integración final
  la requiere.

La prueba propia cubre: catálogo de endpoints y contraste con la fuente de
gating (`history`, `mobility`, `alerts/history`, `rebalancing-report`);
ausencia de afirmaciones obsoletas (`X-Request-Id`, HMAC, `BiziDashboard`);
ejemplos ejecutables por lenguaje; accesos, descargas, recursos, metodología,
versiones, citación, usos académicos y enlaces relacionados; loader del
servidor con instancia dinámica; interacción real de tabs y copia al
portapapeles con éxito y fallo visible; y presencia de `InteriorHeader`,
`RelatedContent`, SEO y tokens sin colores literales en la página.
