/**
 * Configuracion del agente social, leida del entorno y de la instancia.
 *
 * `parseSocialConfig` es puro y no se ejecuta al importar el modulo. El getter
 * memoizado valida cuando alguien lo usa, para que un despliegue con una
 * variable mal escrita falle con un mensaje claro en el arranque del job y no
 * durante la carga de modulos (Vitest, build, rutas publicas).
 */

import { getSiteUrl } from '@/lib/site';
import { parseInstanceConfig } from '@/lib/instance-config';
import {
  assertTimezone,
  readBoolean,
  readInteger,
  readOptionalString,
  readString,
  type EnvRecord,
} from '@/lib/env-reader';
import { buildDefaultHashtags, parseHashtags } from '@/lib/social/hashtags';

export const DEFAULT_SOCIAL_STATE_DB = '/app/data/social.sqlite';
export const DEFAULT_SOCIAL_CATCHUP_MINUTES = 120;
export const DEFAULT_SOCIAL_CATCHUP_SWEEP_MINUTES = 15;
export const DEFAULT_TMPFILES_EXPIRE_SECONDS = 7200;
export const DEFAULT_BUFFER_TIMEOUT_MS = 60_000;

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
  bufferTimeoutMs: number;
  tmpfilesExpireSeconds: number;
  catchupMinutes: number;
  catchupSweepMinutes: number;
  hashtags: readonly string[];
};

type SocialEnv = EnvRecord;

export function parseSocialConfig(env: SocialEnv = process.env): SocialConfig {
  const instance = parseInstanceConfig(env);
  const timezone = readString(env, 'SOCIAL_TIMEZONE') ?? instance.timezone;
  assertTimezone(timezone, 'SOCIAL_TIMEZONE');

  const enabledKey = env.FEATURE_SOCIAL?.trim() ? 'FEATURE_SOCIAL' : 'SOCIAL_ENABLED';
  const enabled = readBoolean(env, enabledKey, false);

  return {
    enabled,
    city: readString(env, 'SOCIAL_CITY') ?? instance.id,
    cityName: instance.cityName,
    systemName: instance.systemName,
    brandName: instance.brandName,
    siteUrl: instance.siteUrl || getSiteUrl(),
    timezone,
    stateDbPath: readString(env, 'SOCIAL_STATE_DB') ?? DEFAULT_SOCIAL_STATE_DB,
    dryRun: readBoolean(env, 'SOCIAL_DRY_RUN', false),
    imageHost: readString(env, 'SOCIAL_IMAGE_HOST') ?? 'tmpfiles',
    bufferApiKey: readOptionalString(env, 'BUFFER_API_KEY'),
    bufferChannelId: readOptionalString(env, 'BUFFER_CHANNEL_ID'),
    bufferTimeoutMs: readInteger(
      env,
      'BUFFER_TIMEOUT_MS',
      DEFAULT_BUFFER_TIMEOUT_MS,
      { min: 1_000, max: 600_000 }
    ),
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
    hashtags: parseHashtags(env.SOCIAL_HASHTAGS, buildDefaultHashtags(instance)),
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
