/**
 * Configuracion del agente social, leida del entorno y de la instancia.
 *
 * `parseSocialConfig` es puro y no se ejecuta al importar el modulo. El getter
 * memoizado valida cuando alguien lo usa, para que un despliegue con una
 * variable mal escrita falle con un mensaje claro en el arranque del job y no
 * durante la carga de modulos (Vitest, build, rutas publicas).
 */

import { getSiteUrl } from '@/lib/site';
import { parseInstanceConfig, getInstanceConfig } from '@/lib/instance-config';

export const DEFAULT_SOCIAL_STATE_DB = '/app/data/social.sqlite';
export const DEFAULT_SOCIAL_CATCHUP_MINUTES = 120;
export const DEFAULT_SOCIAL_CATCHUP_SWEEP_MINUTES = 15;
export const DEFAULT_TMPFILES_EXPIRE_SECONDS = 7200;

export type SocialConfig = {
  enabled: boolean;
  city: string;
  cityName: string;
  systemName: string;
  brandName: string;
  siteUrl: string;
  timezone: string;
  stateDbPath: string;
  dryRun: boolean;
  imageHost: string;
  bufferApiKey: string | null;
  bufferChannelId: string | null;
  tmpfilesExpireSeconds: number;
  catchupMinutes: number;
  catchupSweepMinutes: number;
  hashtags: readonly string[];
};

type SocialEnv = Readonly<Record<string, string | undefined>>;

const TRUE_VALUES = new Set(['1', 'true', 'yes', 'on']);
const FALSE_VALUES = new Set(['0', 'false', 'no', 'off', '']);

function readString(env: SocialEnv, key: string, fallback: string): string {
  const value = env[key]?.trim();
  return value ? value : fallback;
}

function readOptionalString(env: SocialEnv, key: string): string | null {
  const value = env[key]?.trim();
  return value ? value : null;
}

function readBoolean(env: SocialEnv, key: string, fallback: boolean): boolean {
  const raw = env[key];
  if (raw === undefined) {
    return fallback;
  }

  const value = raw.trim().toLowerCase();
  if (value === '') {
    return fallback;
  }

  if (TRUE_VALUES.has(value)) {
    return true;
  }

  if (FALSE_VALUES.has(value)) {
    return false;
  }

  throw new Error(`${key} must be a boolean (1/0, true/false, yes/no, on/off)`);
}

function readInteger(
  env: SocialEnv,
  key: string,
  fallback: number,
  options: { min: number; max: number }
): number {
  const raw = env[key]?.trim();
  if (!raw) {
    return fallback;
  }

  const value = Number(raw);
  if (!Number.isInteger(value) || value < options.min || value > options.max) {
    throw new Error(
      `${key} must be an integer between ${options.min} and ${options.max}`
    );
  }

  return value;
}

function assertTimezone(timezone: string): void {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: timezone }).format(new Date());
  } catch {
    throw new Error(`SOCIAL_TIMEZONE is not a valid IANA timezone: ${timezone}`);
  }
}

function buildDefaultHashtags(config: {
  cityName: string;
  systemName: string;
}): string[] {
  const slug = (value: string) =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/gu, '')
      .replace(/[^a-zA-Z0-9]+/gu, '')
      .trim();
  const tags = [
    '#MovilidadSostenible',
    '#Bicicleta',
    '#DatosAbiertos',
    slug(config.cityName) ? `#${slug(config.cityName)}` : '',
    slug(config.systemName) ? `#${slug(config.systemName)}` : '',
  ].filter(Boolean);
  return Array.from(new Set(tags)).slice(0, 5);
}

function parseHashtags(env: SocialEnv, fallback: readonly string[]): readonly string[] {
  const raw = env.SOCIAL_HASHTAGS?.trim();
  if (!raw) {
    return fallback;
  }
  const tags = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => (entry.startsWith('#') ? entry : `#${entry}`));
  return tags.length > 0 ? Array.from(new Set(tags)).slice(0, 5) : fallback;
}

export function parseSocialConfig(env: SocialEnv = process.env): SocialConfig {
  const instance = parseInstanceConfig(env);
  const timezone = readString(env, 'SOCIAL_TIMEZONE', instance.timezone);
  assertTimezone(timezone);

  const enabledKey = env.FEATURE_SOCIAL?.trim() ? 'FEATURE_SOCIAL' : 'SOCIAL_ENABLED';
  const enabled = readBoolean(env, enabledKey, false);

  return {
    enabled,
    city: readString(env, 'SOCIAL_CITY', instance.id),
    cityName: instance.cityName,
    systemName: instance.systemName,
    brandName: instance.brandName,
    siteUrl: instance.siteUrl || getSiteUrl(),
    timezone,
    stateDbPath: readString(env, 'SOCIAL_STATE_DB', DEFAULT_SOCIAL_STATE_DB),
    dryRun: readBoolean(env, 'SOCIAL_DRY_RUN', false),
    imageHost: readString(env, 'SOCIAL_IMAGE_HOST', 'tmpfiles'),
    bufferApiKey: readOptionalString(env, 'BUFFER_API_KEY'),
    bufferChannelId: readOptionalString(env, 'BUFFER_CHANNEL_ID'),
    tmpfilesExpireSeconds: readInteger(
      env,
      'TMPFILES_EXPIRE_SECONDS',
      DEFAULT_TMPFILES_EXPIRE_SECONDS,
      // tmpfiles acepta como maximo 48 h (172800 s).
      { min: 60, max: 172_800 }
    ),
    catchupMinutes: readInteger(
      env,
      'SOCIAL_CATCHUP_MINUTES',
      DEFAULT_SOCIAL_CATCHUP_MINUTES,
      { min: 0, max: 1440 }
    ),
    catchupSweepMinutes: readInteger(
      env,
      'SOCIAL_CATCHUP_SWEEP_MINUTES',
      DEFAULT_SOCIAL_CATCHUP_SWEEP_MINUTES,
      { min: 1, max: 1440 }
    ),
    hashtags: parseHashtags(env, buildDefaultHashtags(instance)),
  };
}

/**
 * El schema de Prisma lo decide `CITY`, no `SOCIAL_CITY`; y las ventanas de
 * fecha dependen de la zona horaria de la instancia. Si el contenedor social se
 * configura con otra ciudad u otra zona, podria publicar datos de otra ciudad o
 * mover las ventanas de fecha. Falla antes de abrir el estado.
 */
export function validateSocialRuntimeConfig(
  config: Pick<SocialConfig, 'city' | 'timezone'>,
  env: Readonly<Record<string, string | undefined>> = process.env
): void {
  const deploymentCity = (env.CITY?.trim() || 'zaragoza').toLowerCase();
  const socialCity = config.city.trim().toLowerCase();

  if (socialCity !== deploymentCity) {
    throw new Error(
      `SOCIAL_CITY "${config.city}" does not match CITY "${deploymentCity}"; the social service must read and post the same city`
    );
  }

  const deploymentTimezone = env.TIMEZONE?.trim() || parseInstanceConfig(env).timezone;
  if (config.timezone !== deploymentTimezone) {
    throw new Error(
      `SOCIAL_TIMEZONE "${config.timezone}" must match deployment timezone ${deploymentTimezone}; analytics windows depend on it`
    );
  }
}

let cachedConfig: SocialConfig | null = null;

/** Configuracion memoizada; se valida en el primer uso real. */
export function getSocialConfig(): SocialConfig {
  if (!cachedConfig) {
    cachedConfig = parseSocialConfig(process.env);
  }

  return cachedConfig;
}

/** Solo para tests o para releer el entorno tras un cambio controlado. */
export function resetSocialConfig(): void {
  cachedConfig = null;
}

export { getInstanceConfig };
