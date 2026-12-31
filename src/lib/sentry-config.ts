/**
 * Ruta del tunel de Sentry (`src/app/api/relay.ts`): el navegador envia ahi
 * sus eventos y el servidor los reenvia al DSN.
 */
export const SENTRY_TUNNEL_PATH = '/api/relay'

/**
 * Sentry v11 replaced `sendDefaultPii` with the per-category `dataCollection`
 * option and made its defaults far more permissive: by default it now attaches
 * user info, cookies, request/response bodies and DB query data.
 *
 * These values reproduce the restrictive Sentry v10 defaults (`sendDefaultPii:
 * false`) so the app keeps never sending raw PII.
 *
 * @see https://docs.sentry.io/platforms/javascript/migration/v10-to-v11/#data-collection
 */
export const SENTRY_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: {
    request: { deny: ['forwarded', '-ip', 'remote-', 'via', '-user'] },
    response: { deny: ['forwarded', '-ip', 'remote-', 'via', '-user'] },
  },
  httpBodies: [],
  urlQueryParams: { deny: ['forwarded', '-ip', 'remote-', 'via', '-user'] },
  genAI: { inputs: false, outputs: false },
  databaseQueryData: false,
};

export function parseSentrySampleRate(
  value: string | undefined,
  fallback: number
): number {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
    return fallback;
  }

  return parsed;
}

const TRUTHY_FLAG_VALUES = new Set(['1', 'true', 'yes', 'on'])
const FALSY_FLAG_VALUES = new Set(['0', 'false', 'no', 'off'])
const LOCAL_APP_ENVS = new Set(['local', 'localhost', 'dev', 'development'])

/**
 * Lee un flag booleano explicito de entorno. Devuelve `undefined` cuando la
 * variable no esta definida o no es reconocible, para distinguir "sin
 * configurar" de un opt-in/opt-out deliberado.
 */
export function parseOptionalBooleanEnv(value: string | undefined): boolean | undefined {
  if (value === undefined) {
    return undefined
  }

  const normalized = value.trim().toLowerCase()

  if (!normalized) {
    return undefined
  }

  if (TRUTHY_FLAG_VALUES.has(normalized)) {
    return true
  }

  if (FALSY_FLAG_VALUES.has(normalized)) {
    return false
  }

  return undefined
}

/**
 * Entornos de aplicacion que representan una ejecucion local explicita. No se
 * infiere por URL ni por IP: en produccion los jobs y las peticiones internas
 * tambien usan loopback y deben seguir reportando.
 */
export function isLocalSentryEnvironment(appEnv: string | undefined): boolean {
  if (!appEnv) {
    return false
  }

  return LOCAL_APP_ENVS.has(appEnv.trim().toLowerCase())
}

function isLoopbackIpv4(hostname: string): boolean {
  const parts = hostname.split('.')

  if (parts.length !== 4 || parts[0] !== '127') {
    return false
  }

  return parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255)
}

function isLoopbackIpv6(hostname: string): boolean {
  if (hostname === '::1') {
    return true
  }

  const groups = hostname.split(':')

  if (groups.length !== 8) {
    return false
  }

  return groups.every((group, index) => {
    if (!/^[0-9a-f]{1,4}$/.test(group)) {
      return false
    }

    const value = Number.parseInt(group, 16)
    return index === groups.length - 1 ? value === 1 : value === 0
  })
}

/**
 * Detecta hosts loopback que nunca deben enviar telemetria de navegador,
 * incluidos builds de produccion servidos en local.
 */
export function isLoopbackHostname(hostname: string | undefined | null): boolean {
  if (!hostname) {
    return false
  }

  let normalized = hostname.trim().toLowerCase()

  if (normalized.startsWith('[') && normalized.endsWith(']')) {
    normalized = normalized.slice(1, -1)
  }

  if (normalized.endsWith('.')) {
    normalized = normalized.slice(0, -1)
  }

  if (!normalized) {
    return false
  }

  if (normalized === 'localhost' || normalized.endsWith('.localhost')) {
    return true
  }

  if (normalized.startsWith('::ffff:')) {
    return isLoopbackIpv4(normalized.slice(7))
  }

  if (isLoopbackIpv4(normalized)) {
    return true
  }

  return isLoopbackIpv6(normalized)
}

export type ClientSentryConfigInput = {
  dsn?: string
  isDev?: boolean
  hostname?: string | null
  appEnv?: string
  enabledFlag?: string
}

/**
 * Decide si Sentry debe inicializarse en el navegador.
 *
 * - Sin DSN nunca se activa.
 * - Desarrollo (Vite dev) se desactiva por defecto.
 * - Hosts loopback se excluyen incluso en builds de produccion.
 * - `VITE_SENTRY_ENABLED=true` es el opt-in explicito para ambos casos;
 *   `false` lo desactiva incluso en produccion.
 */
export function shouldEnableSentryClient(input: ClientSentryConfigInput): boolean {
  if (!input.dsn?.trim()) {
    return false
  }

  const explicitFlag = parseOptionalBooleanEnv(input.enabledFlag)

  if (explicitFlag !== undefined) {
    return explicitFlag
  }

  if (input.isDev) {
    return false
  }

  if (isLoopbackHostname(input.hostname)) {
    return false
  }

  if (isLocalSentryEnvironment(input.appEnv)) {
    return false
  }

  return true
}

export type ServerSentryConfigInput = {
  dsn?: string
  nodeEnv?: string
  appEnv?: string
  enabledFlag?: string
}

/**
 * Decide si Sentry debe inicializarse en servidor y jobs.
 *
 * - Solo produccion se activa por defecto (desarrollo y tests quedan fuera).
 * - Un `APP_ENV` local explicito desactiva tambien builds locales con
 *   `NODE_ENV=production`, sin mirar URLs/IPs para no silenciar jobs ni
 *   peticiones internas en produccion.
 * - `SENTRY_ENABLED=true` fuerza el opt-in explicito; `false` lo desactiva.
 */
export function shouldEnableSentryServer(input: ServerSentryConfigInput): boolean {
  if (!input.dsn?.trim()) {
    return false
  }

  const explicitFlag = parseOptionalBooleanEnv(input.enabledFlag)

  if (explicitFlag !== undefined) {
    return explicitFlag
  }

  if (input.nodeEnv?.trim() !== 'production') {
    return false
  }

  if (isLocalSentryEnvironment(input.appEnv)) {
    return false
  }

  return true
}
