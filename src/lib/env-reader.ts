/**
 * Shared env parsing helpers for instance and feature configuration. Pure
 * functions over an env record so callers stay testable without mutating
 * `process.env`.
 */

export type EnvRecord = Readonly<Record<string, string | undefined>>;

const TRUE_VALUES = new Set(['1', 'true', 'yes', 'on']);
const FALSE_VALUES = new Set(['0', 'false', 'no', 'off', '']);

export function readString(env: EnvRecord, key: string): string | undefined {
  const value = env[key]?.trim();
  return value ? value : undefined;
}

export function readOptionalString(env: EnvRecord, key: string): string | null {
  return readString(env, key) ?? null;
}

export function readBoolean(env: EnvRecord, key: string, fallback: boolean): boolean {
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

export function readNumber(
  env: EnvRecord,
  key: string,
  fallback: number,
  options: { min: number; max: number }
): number {
  const raw = readString(env, key);
  if (!raw) {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value < options.min || value > options.max) {
    throw new Error(`${key} must be a number between ${options.min} and ${options.max}`);
  }
  return value;
}

export function readInteger(
  env: EnvRecord,
  key: string,
  fallback: number,
  options: { min: number; max: number }
): number {
  const raw = readString(env, key);
  if (!raw) {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < options.min || value > options.max) {
    throw new Error(`${key} must be an integer between ${options.min} and ${options.max}`);
  }
  return value;
}

export function assertTimezone(timezone: string, name = 'TIMEZONE'): void {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: timezone }).format(new Date());
  } catch {
    throw new Error(`${name} is not a valid IANA timezone: ${timezone}`);
  }
}
