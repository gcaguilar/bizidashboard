import { appRoutes } from '@/lib/routes';

/**
 * Contenido y catálogo propios de `/developers`.
 *
 * El catálogo replica la implementación real de `src/app/api/**`: métodos,
 * parámetros, autenticación y límites. No modifica rutas ni permisos; cuando
 * cambie una ruta de la API, actualizar este módulo y
 * `tests/developers-redesign.test.tsx`.
 */

export const DEVELOPER_ANCHORS = {
  access: 'accesos',
  start: 'primeros-pasos',
  downloads: 'descargas',
  policies: 'acceso',
  register: 'register-api',
  endpoints: 'endpoints',
  rebalancing: 'rebalancing-api',
  methodology: 'metodologia',
  versions: 'versiones',
  academic: 'usos-academicos',
} as const;

export type DeveloperEndpointGroupId =
  | 'public-data'
  | 'public-meta'
  | 'developer'
  | 'mobile'
  | 'ops';

export type DeveloperEndpointDoc = {
  method: string;
  path: string;
  group: DeveloperEndpointGroupId;
  summary: string;
  params: string[];
  auth: string;
  rateLimit: string;
  notes?: string;
};

export type DeveloperEndpointGroup = {
  id: DeveloperEndpointGroupId;
  title: string;
  description: string;
  endpoints: DeveloperEndpointDoc[];
};

export const DEVELOPER_ENDPOINT_GROUPS: DeveloperEndpointGroup[] = [
  {
    id: 'public-data',
    title: 'Datos públicos y exportaciones',
    description:
      'Lecturas abiertas con límite por IP. Una clave personal válida es opcional y sustituye el cupo anónimo por el de la clave.',
    endpoints: [
      {
        method: 'GET',
        path: '/api/status',
        group: 'public-data',
        summary: 'Estado del pipeline, frescura, volumen y operaciones recientes.',
        params: ['format'],
        auth: 'Público',
        rateLimit: '40/min por IP',
        notes: '`format=csv` devuelve una fila de resumen.',
      },
      {
        method: 'GET',
        path: '/api/stations',
        group: 'public-data',
        summary: 'Snapshot actual de estaciones con bicis, anclajes y capacidad.',
        params: ['format'],
        auth: 'Público',
        rateLimit: '40/min por IP',
        notes: '`format=csv` exporta las estaciones actuales.',
      },
      {
        method: 'GET',
        path: '/api/rankings',
        group: 'public-data',
        summary: 'Rankings de rotación o de disponibilidad por estación.',
        params: ['type', 'limit', 'format'],
        auth: 'Público',
        rateLimit: '40/min por IP',
        notes:
          '`type=turnover|availability` (por defecto `turnover`); `limit` 1–200 (por defecto 20); `format=csv`.',
      },
      {
        method: 'GET',
        path: '/api/alerts',
        group: 'public-data',
        summary: 'Alertas activas de la red.',
        params: ['limit'],
        auth: 'Público',
        rateLimit: '40/min por IP',
        notes: '`limit` 1–200 (por defecto 50).',
      },
      {
        method: 'GET',
        path: '/api/alerts/history',
        group: 'public-data',
        summary: 'Historial de alertas con filtros, paginación y exportación CSV.',
        params: [
          'state',
          'stationId',
          'alertType',
          'severity',
          'from',
          'to',
          'limit',
          'offset',
          'format',
        ],
        auth: 'Público; clave solo si limit > 500',
        rateLimit: '20/min por IP o clave',
        notes:
          '`limit` 1–2000 (por defecto 200). `x-api-key` (o sesión/Bearer con `read:exports`) solo cuando `limit > 500`; el CSV con el límite por defecto es público.',
      },
      {
        method: 'GET',
        path: '/api/patterns',
        group: 'public-data',
        summary: 'Patrones horarios por estación en laborables y fin de semana.',
        params: ['stationId'],
        auth: 'Público',
        rateLimit: '30/min por IP',
        notes: '`stationId` obligatorio (1–64 caracteres).',
      },
      {
        method: 'GET',
        path: '/api/heatmap',
        group: 'public-data',
        summary: 'Mapa de calor de ocupación por estación.',
        params: ['stationId'],
        auth: 'Público',
        rateLimit: '30/min por IP',
        notes: '`stationId` obligatorio (1–64 caracteres).',
      },
      {
        method: 'GET',
        path: '/api/mobility',
        group: 'public-data',
        summary: 'Señales de movilidad, curva de demanda e impacto de transporte.',
        params: ['mobilityDays', 'demandDays', 'month'],
        auth: 'Público',
        rateLimit: '30/min por IP',
        notes:
          'Ventanas 1–365 (por defecto 14 y 30 días); `month=YYYY-MM` opcional; siempre público, sin clave.',
      },
      {
        method: 'GET',
        path: '/api/history',
        group: 'public-data',
        summary: 'Serie histórica diaria de demanda, ocupación y balance.',
        params: ['days', 'format'],
        auth: 'Público',
        rateLimit: '40/min por IP',
        notes: '`days` 1–365 (opcional); `format=csv` es público y no requiere clave.',
      },
      {
        method: 'GET',
        path: '/api/predictions',
        group: 'public-data',
        summary: 'Predicción de disponibilidad para una estación.',
        params: ['stationId'],
        auth: 'Público',
        rateLimit: '15/min por IP',
        notes:
          '`stationId` obligatorio (1–64 caracteres); 404 si la estación no existe. No figura en la especificación OpenAPI 0.5.0.',
      },
      {
        method: 'GET',
        path: '/api/reports',
        group: 'public-data',
        summary: 'Informe mensual en JSON, CSV o PDF.',
        params: ['month', 'format', 'section', 'locale'],
        auth: 'Público',
        rateLimit: '30/min por IP',
        notes:
          '`month=YYYY-MM` obligatorio; `format=json|csv|pdf`; `section` solo para CSV; `locale=en` opcional (o `X-Report-Locale`); el PDF puede degradar a tablas si falla el render.',
      },
      {
        method: 'GET',
        path: '/api/rebalancing-report',
        group: 'public-data',
        summary: 'Diagnóstico de reequilibrio con clasificación A–F y transferencias.',
        params: ['district', 'days', 'format', 'view'],
        auth: 'Público; clave con CSV o ventana > 30 días',
        rateLimit: '20/min por IP o clave',
        notes:
          '`days` se redondea al preset inferior (1, 7, 15, 30, 60, 90; por defecto 15); `view=full|compact`. `format=csv` o ventanas efectivas de 60/90 días requieren `x-api-key` (o sesión/Bearer con `read:exports`).',
      },
    ],
  },
  {
    id: 'public-meta',
    title: 'Especificación, versiones y salud',
    description:
      'Recursos públicos de apoyo. La especificación OpenAPI publicada es un subconjunto; esta página documenta además el resto de endpoints reales.',
    endpoints: [
      {
        method: 'GET',
        path: '/api/openapi.json',
        group: 'public-meta',
        summary: 'Documento OpenAPI 3.1 de la API.',
        params: [],
        auth: 'Público',
        rateLimit: '20/min por IP',
        notes:
          'Especificación `0.5.0`; incluye 16 paths y no documenta predictions, versiones, auth, developer, móvil ni OG.',
      },
      {
        method: 'GET',
        path: '/api/app-versions',
        group: 'public-meta',
        summary: 'Versión mínima y máxima permitidas para apps móviles.',
        params: [],
        auth: 'Público',
        rateLimit: '30/min por IP',
        notes:
          'Configurable con `APP_VERSIONS`; fallback 1.0.0 / 999.999.999.',
      },
      {
        method: 'GET',
        path: '/api/version',
        group: 'public-meta',
        summary: 'Versión desplegada, git SHA, fecha de build y timestamp.',
        params: [],
        auth: 'Público',
        rateLimit: 'Sin límite específico',
        notes:
          'Usa `IMAGE_TAG`/`GIT_SHA`/`BUILD_DATE`; si faltan puede ejecutar `git rev-parse` en el servidor.',
      },
      {
        method: 'GET',
        path: '/api/health/live',
        group: 'public-meta',
        summary: 'Sonda de liveness sin dependencias.',
        params: [],
        auth: 'Público',
        rateLimit: 'Sin límite específico',
        notes: 'Pensada para orquestación.',
      },
      {
        method: 'GET',
        path: '/api/health/ready',
        group: 'public-meta',
        summary: 'Sonda de readiness: base de datos y frescura del pipeline.',
        params: [],
        auth: 'Público',
        rateLimit: '20 cada 30 s por IP',
        notes: 'Comprueba la base de datos y que la última muestra tenga menos de 5 minutos; devuelve 503 si falla.',
      },
    ],
  },
  {
    id: 'developer',
    title: 'Portal de desarrollador y autenticación',
    description:
      'Login con Auth0 (Authorization Code), sesión HttpOnly de una hora, claves personales hasheadas y máximo de 5 claves activas por cuenta.',
    endpoints: [
      {
        method: 'GET',
        path: '/api/auth/session',
        group: 'developer',
        summary: 'Estado de la sesión actual y si el login está configurado.',
        params: [],
        auth: 'Público (cookie de sesión)',
        rateLimit: 'Sin límite específico',
        notes: '`Cache-Control: no-store`, `Vary: Cookie`.',
      },
      {
        method: 'GET',
        path: '/api/auth/login',
        group: 'developer',
        summary: 'Inicia sesión con Auth0 y redirige al proveedor.',
        params: ['returnTo'],
        auth: 'Público',
        rateLimit: 'Sin límite específico',
        notes:
          'Devuelve 503 si falta configuración; `returnTo` debe ser una ruta interna segura; cookies de estado con 10 minutos de validez.',
      },
      {
        method: 'GET',
        path: '/api/auth/callback',
        group: 'developer',
        summary: 'Intercambia el código, verifica la identidad y crea la sesión.',
        params: ['code', 'state'],
        auth: 'Público (flujo Auth0)',
        rateLimit: '20/min por IP',
        notes: 'Puede responder 400, 401, 429 o 500; redirige a `/developers` o al `returnTo` seguro.',
      },
      {
        method: 'POST',
        path: '/api/auth/logout',
        group: 'developer',
        summary: 'Cierra la sesión local y redirige al logout de Auth0.',
        params: [],
        auth: 'Público (mismo origen)',
        rateLimit: 'Sin límite específico',
        notes: 'Rechaza origen cruzado (403); GET responde 405.',
      },
      {
        method: 'GET',
        path: '/api/auth/access-token',
        group: 'developer',
        summary: 'Devuelve el access token Auth0 de la sesión si sigue vigente.',
        params: [],
        auth: 'Sesión',
        rateLimit: 'Sin límite específico',
        notes: 'Rechaza origen cruzado y cuentas revocadas; `Cache-Control: no-store`.',
      },
      {
        method: 'GET',
        path: '/api/developer/keys',
        group: 'developer',
        summary: 'Lista las claves activas del usuario (prefijo y uso, nunca el secreto).',
        params: [],
        auth: 'Sesión',
        rateLimit: 'Sin límite específico',
        notes: 'Devuelve `maxKeys=5`; 401 sin sesión y 503 si el login no está configurado.',
      },
      {
        method: 'POST',
        path: '/api/developer/register',
        group: 'developer',
        summary: 'Crea una clave personal; el secreto se muestra una sola vez.',
        params: ['name'],
        auth: 'Sesión + mismo origen',
        rateLimit: '5/hora por IP',
        notes:
          '`name` de 2–100 caracteres; 201 con la clave y su límite (100/min por defecto, personalizable); 409 al alcanzar 5 claves activas.',
      },
      {
        method: 'POST',
        path: '/api/developer/revoke',
        group: 'developer',
        summary: 'Revoca una clave propia por `keyId`.',
        params: ['keyId'],
        auth: 'Sesión + mismo origen',
        rateLimit: '5/hora por IP',
        notes: '404 si la clave no existe o no pertenece a la cuenta; 400 si el payload no es válido.',
      },
    ],
  },
  {
    id: 'mobile',
    title: 'Apps móviles',
    description:
      'Autenticación propia de la app: alta con prueba Ed25519, access token de 15 minutos con refresh rotado y geocodificación firmada. CORS restringido a orígenes permitidos.',
    endpoints: [
      {
        method: 'POST',
        path: '/api/install/register',
        group: 'mobile',
        summary: 'Registra una instalación y emite un refresh token.',
        params: ['platform', 'appVersion', 'osVersion', 'publicKey', 'challenge', 'signature'],
        auth: 'Prueba de posesión Ed25519',
        rateLimit: '10 cada 5 min por IP y dispositivo',
        notes:
          'Cuerpo máximo de 64 KiB; 201 en alta nueva y 200 en reregistro; 403 si la instalación está revocada.',
      },
      {
        method: 'POST',
        path: '/api/token/refresh',
        group: 'mobile',
        summary: 'Rota el refresh token y emite un access token de 15 minutos.',
        params: ['refreshToken'],
        auth: 'Refresh token',
        rateLimit: '30 cada 5 min por IP y token',
        notes:
          'La reutilización fuera de la ventana de gracia revoca la instalación; cuerpo máximo de 64 KiB.',
      },
      {
        method: 'POST',
        path: '/api/geo/search',
        group: 'mobile',
        summary: 'Busca lugares con Nominatim para la app móvil.',
        params: ['query', 'limit', 'timestamp', 'signature'],
        auth: 'Bearer + X-Installation-Id + firma Ed25519',
        rateLimit: '60/min por IP e instalación',
        notes:
          'La firma cubre `timestamp + "." + JSON.stringify(body sin signature)`; GET responde 405 JSON y OPTIONS gestiona CORS.',
      },
      {
        method: 'POST',
        path: '/api/geo/reverse',
        group: 'mobile',
        summary: 'Geocodificación inversa con Nominatim.',
        params: ['lat', 'lon', 'timestamp', 'signature'],
        auth: 'Bearer + X-Installation-Id + firma Ed25519',
        rateLimit: '60/min por IP e instalación',
        notes: 'Misma firma Ed25519 y CORS que geo search; GET responde 405 JSON.',
      },
    ],
  },
  {
    id: 'ops',
    title: 'Operación y telemetría',
    description:
      'Rutas internas o de infraestructura. No son API de datos para consumo general.',
    endpoints: [
      {
        method: 'GET',
        path: '/api/collect',
        group: 'ops',
        summary: 'Consulta el estado del job de recogida.',
        params: [],
        auth: 'x-ops-api-key (o COLLECT_API_KEY)',
        rateLimit: '6/min por IP y clave',
        notes:
          '503 si falta `OPS_API_KEY`/`COLLECT_API_KEY`; 401 con clave inválida; `COLLECT_RATE_LIMIT_MAX` permite ajustar el cupo.',
      },
      {
        method: 'POST',
        path: '/api/collect',
        group: 'ops',
        summary: 'Lanza una recogida manual y devuelve el resultado.',
        params: [],
        auth: 'x-ops-api-key (o COLLECT_API_KEY)',
        rateLimit: '6/min por IP y clave',
        notes: 'Misma protección que GET; registra evento de seguridad y puede responder 500 si la recogida falla.',
      },
      {
        method: 'POST',
        path: '/api/ops/sentry-test',
        group: 'ops',
        summary: 'Emite un error de prueba a Sentry.',
        params: [],
        auth: 'x-ops-api-key (o COLLECT_API_KEY)',
        rateLimit: '6/min por IP y clave',
        notes: '503 si faltan DSN o secreto operativo; 202 si el evento se envía.',
      },
      {
        method: 'POST',
        path: '/api/relay',
        group: 'ops',
        summary: 'Túnel de telemetría del navegador hacia Sentry.',
        params: [],
        auth: 'Público (solo POST)',
        rateLimit: '20/min por IP',
        notes: 'Otros métodos responden 405; no es una API de datos.',
      },
    ],
  },
];

export const DEVELOPER_ENDPOINTS: DeveloperEndpointDoc[] = DEVELOPER_ENDPOINT_GROUPS.flatMap(
  (group) => group.endpoints,
);

export function getDeveloperEndpointAnchorId(path: string, method: string): string {
  const normalized = `${method}-${path}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '-')
    .replace(/^-+|-+$/gu, '');

  return `endpoint-${normalized}`;
}

export type DeveloperAccessPath = {
  id: 'investigar' | 'desarrollar' | 'visualizar';
  title: string;
  description: string;
  links: Array<{ label: string; href: string }>;
};

export function getDeveloperAccessPaths(): DeveloperAccessPath[] {
  return [
    {
      id: 'investigar',
      title: 'Investigar',
      description:
        'Metodología, informes mensuales y series históricas con fecha de consulta y límites explícitos.',
      links: [
        { label: 'Metodología', href: appRoutes.methodology() },
        { label: 'Informes mensuales', href: appRoutes.reports() },
        { label: 'Serie histórica (CSV)', href: `#${DEVELOPER_ANCHORS.downloads}` },
      ],
    },
    {
      id: 'desarrollar',
      title: 'Desarrollar',
      description:
        'API pública, especificación OpenAPI, claves personales y ejemplos listos para copiar y ejecutar.',
      links: [
        { label: 'Primeros pasos', href: `#${DEVELOPER_ANCHORS.start}` },
        { label: 'Endpoints públicos', href: `#${DEVELOPER_ANCHORS.endpoints}` },
        { label: 'Crear una clave', href: `#${DEVELOPER_ANCHORS.register}` },
      ],
    },
    {
      id: 'visualizar',
      title: 'Visualizar',
      description:
        'Mapa avanzado, estadísticas públicas e informes para explorar la red y comunicar los datos.',
      links: [
        { label: 'Mapa avanzado', href: appRoutes.dashboard() },
        { label: 'Estadísticas', href: appRoutes.statsHub() },
        { label: 'Estado de los datos', href: appRoutes.status() },
      ],
    },
  ];
}

export type DeveloperDownload = {
  label: string;
  href: string;
  detail: string;
};

export function getDeveloperCsvDownloads(): DeveloperDownload[] {
  return [
    {
      label: 'Estado actual de estaciones',
      href: appRoutes.api.stations({ format: 'csv' }),
      detail: 'Snapshot actual con bicis, anclajes y capacidad. Público; 40/min por IP.',
    },
    {
      label: 'Ranking de fricción',
      href: appRoutes.api.rankings({ type: 'availability', limit: 200, format: 'csv' }),
      detail: 'Horas problema y riesgo de disponibilidad por estación. Público; 40/min por IP.',
    },
    {
      label: 'Resumen del sistema',
      href: appRoutes.api.status({ format: 'csv' }),
      detail: 'Estado del pipeline, frescura y volumen reciente. Público; 40/min por IP.',
    },
    {
      label: 'Histórico diario',
      href: appRoutes.api.historyCsv(),
      detail: 'Demanda, ocupación media, balance y muestras por día. Público; el CSV no requiere clave.',
    },
    {
      label: 'Historial de alertas',
      href: appRoutes.api.alertsHistory({ format: 'csv', state: 'all', limit: 500 }),
      detail:
        'Alertas con estado, severidad y estación. Público hasta 500 filas; por encima requiere x-api-key.',
    },
  ];
}

export function getDeveloperResourceLinks(): DeveloperDownload[] {
  return [
    {
      label: 'Especificación OpenAPI',
      href: appRoutes.api.openApi(),
      detail: 'Documento OpenAPI 3.1 v0.5.0; documenta un subconjunto de endpoints.',
    },
    {
      label: 'Metodología y registro de métricas',
      href: `${appRoutes.methodology()}#registro-metricas`,
      detail: 'Definiciones, fuentes, ventanas, cobertura y límites de interpretación.',
    },
    {
      label: 'Versiones de la app móvil',
      href: '/api/app-versions',
      detail: 'Versión mínima y máxima permitidas y allowlist configurada.',
    },
    {
      label: 'Versión desplegada',
      href: '/api/version',
      detail: 'Tag de imagen, git SHA y fecha de build del servidor.',
    },
  ];
}

export type DeveloperAccessPolicy = {
  label: string;
  title: string;
  detail: string;
};

export function getDeveloperAccessPolicies(): DeveloperAccessPolicy[] {
  return [
    {
      label: 'Lectura pública',
      title: 'Las lecturas abiertas se limitan por IP',
      detail:
        'Estado, estaciones, rankings, alertas, patrones, heatmap, movilidad, histórico, predicciones, informes y OpenAPI no requieren clave. El cupo anónimo va de 15 a 60 peticiones por minuto según la ruta.',
    },
    {
      label: 'Clave personal',
      title: '`x-api-key` solo en exportaciones y ventanas concretas',
      detail:
        'Se exige en `/api/alerts/history` cuando `limit > 500` y en `/api/rebalancing-report` cuando `format=csv` o la ventana efectiva es de 60/90 días. El histórico CSV y la movilidad extendida son públicos. En el resto de rutas públicas la clave válida es opcional y usa su propio cupo (100/min por defecto).',
    },
    {
      label: 'Sesión o Bearer',
      title: 'Sesión de desarrollador o token Auth0 en rutas elevadas',
      detail:
        'Las rutas elevadas aceptan la sesión HttpOnly tras iniciar sesión o un token Bearer de Auth0 (scope `read:dashboard`; `read:exports` en rutas elevadas). Sin scope suficiente responden 403; sin credenciales, 401.',
    },
    {
      label: 'Operación',
      title: '`GET/POST /api/collect` requiere `x-ops-api-key`',
      detail:
        'Cabecera operativa con límite de 6 solicitudes por minuto por IP y clave. Si falta `OPS_API_KEY` o `COLLECT_API_KEY`, responde 503. `POST /api/ops/sentry-test` comparte la misma protección.',
    },
    {
      label: 'Apps móviles',
      title: 'Bearer + X-Installation-Id + firma Ed25519',
      detail:
        'Alta en `/api/install/register` con prueba de posesión Ed25519 (10 cada 5 minutos); refresco en `/api/token/refresh` (30 cada 5 minutos); `POST /api/geo/*` exige cuerpo firmado Ed25519 con `timestamp` y `signature` (60/min por IP e instalación).',
    },
    {
      label: 'Límites y respuestas',
      title: 'Cabeceras de límite, Retry-After y ETag/304',
      detail:
        'Las rutas con `withPublicApiRoute` devuelven `X-RateLimit-Limit`, `X-RateLimit-Remaining` y `X-RateLimit-Reset`; los 429 incluyen `Retry-After`. Sus lecturas GET 200 JSON/CSV soportan `ETag` e `If-None-Match` (304). El alta y revocación de claves se limita a 5 intentos por hora e IP.',
    },
  ];
}

export type DeveloperMethodologyLink = {
  label: string;
  title: string;
  detail: string;
  href: string;
};

export function getDeveloperMethodologyLinks(): DeveloperMethodologyLink[] {
  return [
    {
      label: 'Definiciones',
      title: 'Registro de métricas',
      detail:
        'Cada cifra tiene definición, unidad, fórmula, fuente, ventana, cobertura y límites.',
      href: `${appRoutes.methodology()}#registro-metricas`,
    },
    {
      label: 'Cobertura',
      title: 'Estados de los datos',
      detail:
        'Los estados parcial, provisional, insuficiente o sin datos no se interpretan como cero.',
      href: `${appRoutes.methodology()}#estados-cobertura`,
    },
    {
      label: 'Vocabulario',
      title: 'Estimación no es viaje oficial',
      detail:
        'El índice de actividad mide cambios en bicis y anclajes; no cuenta viajes ni ingresos.',
      href: `${appRoutes.methodology()}#vocabulario`,
    },
    {
      label: 'Trazabilidad',
      title: 'Versiones y cambios',
      detail:
        'Consulta la versión de datos, la especificación API y el estado del pipeline antes de citar.',
      href: `#${DEVELOPER_ANCHORS.versions}`,
    },
  ];
}

export function getDeveloperUseCases(): string[] {
  return [
    'Supervisión operativa del sistema y cuadros de mando internos.',
    'Periodismo de datos y narración sobre movilidad urbana.',
    'Investigación sobre demanda, equilibrio y comportamiento horario.',
    'Integraciones con apps móviles, paneles de ciudad o herramientas GIS.',
  ];
}

export function getDeveloperAcademicUses(): string[] {
  return [
    'Trabajos académicos y tesis: cita la versión del dataset y la fecha de consulta.',
    'Docencia y talleres: explica la metodología y sus límites con series reproducibles.',
    'Análisis reproducible: descarga CSV o consulta la API indicando ventana y cobertura.',
    'Periodismo de datos: contrasta las cifras con el estado del pipeline y la metodología.',
  ];
}

export function getDeveloperRelatedLinks(): Array<{
  href: string;
  label: string;
  description: string;
}> {
  return [
    {
      href: appRoutes.methodology(),
      label: 'Metodología y definiciones',
      description: 'Fuente, cobertura, métricas y límites de interpretación.',
    },
    {
      href: appRoutes.status(),
      label: 'Estado del sistema',
      description: 'Frescura, pipeline, incidencias y versiones en vivo.',
    },
    {
      href: appRoutes.reports(),
      label: 'Informes mensuales',
      description: 'Archivo mensual con exportaciones PDF, CSV y JSON.',
    },
    {
      href: appRoutes.mcp(),
      label: 'Conectar un asistente (MCP)',
      description: 'Guía del conector MCP cuando la instancia lo tiene activo.',
    },
  ];
}

export type DeveloperCodeExamples = {
  curl: string;
  python: string;
  javascript: string;
};

export function getDeveloperCodeExamples(siteUrl: string): DeveloperCodeExamples {
  const statusUrl = `${siteUrl}${appRoutes.api.status()}`;

  return {
    curl: `curl -sS "${statusUrl}" \\\n  -H "Accept: application/json"`,
    python: `import requests\n\nurl = "${statusUrl}"\nresponse = requests.get(url, timeout=15)\nresponse.raise_for_status()\npayload = response.json()\nprint(payload.get("pipeline", {}).get("healthStatus", payload.get("dataState")))`,
    javascript: `const response = await fetch("${statusUrl}");\nif (!response.ok) throw new Error(\`HTTP \${response.status}\`);\nconst payload = await response.json();\nconsole.log(payload.pipeline?.healthStatus ?? payload.dataState);`,
  };
}

export function getDeveloperChangelog(input: {
  apiVersion: string;
  datasetVersion: string;
  totalDays: number;
  totalSamples: number;
}): string[] {
  return [
    `v${input.apiVersion}: especificación OpenAPI 3.1 publicada; esta página documenta además los endpoints públicos ausentes de la especificación.`,
    'Autenticación: login con Auth0, sesión HttpOnly de una hora, claves personales hasheadas (máximo 5 activas) y tokens Bearer para clientes.',
    'Límites: cupos por IP, clave o cuenta; solo las exportaciones y ventanas indicadas en las reglas de acceso requieren x-api-key.',
    `Dataset ${input.datasetVersion}: cobertura de ${input.totalDays} días y ${input.totalSamples} muestras agregadas.`,
  ];
}

export function getDeveloperCitation(input: {
  brandName: string;
  cityName: string;
  datasetVersion: string;
  consultedAtLabel: string;
  sourceUrl: string;
}): string {
  return `${input.brandName} ${input.cityName}, datos históricos agregados (versión ${input.datasetVersion}), consultado el ${input.consultedAtLabel}. Fuente primaria: ${input.sourceUrl}`;
}
