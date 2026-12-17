/**
 * Validacion fail-fast de entorno en produccion, sin dependencias.
 * Espejo intencional de `src/lib/security/config.ts#validateRuntimeConfiguration`
 * para los entrypoints `ops/` (que no pueden importar con alias `@/`).
 * Si se anade un chequeo aqui, anadirlo tambien en config.ts y viceversa.
 */

const KNOWN_INSECURE_EXACT = new Set(['dev-secret-do-not-use-in-production']);

const KNOWN_INSECURE_SUBSTRINGS = ['change-me', 'changeme', 'example', 'placeholder'];

function isKnownInsecureSecret(value) {
  if (!value) {
    return false;
  }
  const normalized = String(value).trim().toLowerCase();
  if (KNOWN_INSECURE_EXACT.has(normalized)) {
    return true;
  }
  return KNOWN_INSECURE_SUBSTRINGS.some((part) => normalized.includes(part));
}

export function validateProductionEnv(env = process.env) {
  if (env.NODE_ENV !== 'production') {
    return;
  }

  const problems = [];
  const opsApiKey = (env.OPS_API_KEY ?? env.COLLECT_API_KEY ?? '').trim();

  if (!env.JWT_SECRET || isKnownInsecureSecret(env.JWT_SECRET)) {
    problems.push('JWT_SECRET must be configured with a non-default value in production.');
  }
  if (!env.SIGNATURE_SECRET || isKnownInsecureSecret(env.SIGNATURE_SECRET)) {
    problems.push('SIGNATURE_SECRET must be configured with a non-default value in production.');
  }
  if (!opsApiKey || isKnownInsecureSecret(opsApiKey)) {
    problems.push('OPS_API_KEY or COLLECT_API_KEY must be configured with a non-default value in production.');
  }
  if (!env.REDIS_URL?.trim()) {
    problems.push('REDIS_URL is required in production for shared rate limiting and cache coordination.');
  }
  const appUrl = env.APP_URL?.trim();
  if (!appUrl) {
    problems.push('APP_URL is required in production.');
  } else {
    try {
      const parsed = new URL(appUrl);
      if (parsed.protocol !== 'https:') {
        problems.push('APP_URL must use https in production.');
      }
    } catch {
      problems.push('APP_URL must be a valid absolute URL in production.');
    }
  }
  const city = (env.CITY ?? 'zaragoza').trim().toLowerCase();
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(city)) {
    problems.push('CITY must be a lowercase PostgreSQL identifier.');
  }
  if (env.TIMEZONE?.trim()) {
    try {
      new Intl.DateTimeFormat('en-GB', { timeZone: env.TIMEZONE.trim() }).format(new Date());
    } catch {
      problems.push(`TIMEZONE is not a valid IANA timezone: ${env.TIMEZONE}`);
    }
  }
  for (const [key, min, max] of [['MAP_CENTER_LAT', -90, 90], ['MAP_CENTER_LNG', -180, 180], ['MAP_ZOOM', 0, 22]]) {
    const raw = env[key]?.trim();
    if (raw) {
      const value = Number(raw);
      if (!Number.isFinite(value) || value < min || value > max) {
        problems.push(`${key} must be a number between ${min} and ${max}.`);
      }
    }
  }
  for (const key of ['FEATURE_BICIRADAR_PROMO', 'FEATURE_WRAPPED', 'FEATURE_MCP', 'FEATURE_FEEDBACK', 'FEATURE_SOCIAL', 'SOCIAL_ENABLED']) {
    const raw = env[key]?.trim().toLowerCase();
    if (raw && !['1', '0', 'true', 'false', 'yes', 'no', 'on', 'off'].includes(raw)) {
      problems.push(`${key} must be a boolean.`);
    }
  }

  if (problems.length > 0) {
    throw new Error(`Invalid runtime configuration: ${problems.join(' ')}`);
  }
}
