/**
 * Utilidades ligeras (importables desde cliente) para las tarjetas OG de las
 * superficies de crecimiento. No importan Resvg, datos ni módulos de servidor.
 */

export const GROWTH_OG_KINDS = [
  'district',
  'report',
  'insight',
  'destination',
  'event',
] as const;

export type GrowthOgKind = (typeof GROWTH_OG_KINDS)[number];

const SLUG_MAX_LENGTH = 160;
const SIMPLE_SLUG_MAX_LENGTH = 96;
const KEY_MAX_LENGTH = 220;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/u;
const INSIGHT_KEY_PATTERN = /^(\d{4})\/(0[1-9]|1[0-2])\/([a-z0-9]+(?:-[a-z0-9]+)*)$/u;
const EVENT_KEY_PATTERN = /^(\d{4})\/([a-z0-9]+(?:-[a-z0-9]+)*)$/u;

export type GrowthOgTarget =
  | { kind: 'district'; slug: string }
  | { kind: 'report'; monthKey: string }
  | {
      kind: 'insight';
      year: string;
      month: string;
      monthKey: string;
      slug: string;
    }
  | { kind: 'destination'; slug: string }
  | { kind: 'event'; year: number; yearKey: string; slug: string };

export function isGrowthOgKind(value: unknown): value is GrowthOgKind {
  return (
    typeof value === 'string' &&
    (GROWTH_OG_KINDS as readonly string[]).includes(value)
  );
}

function isValidSlug(value: string, maxLength: number): boolean {
  return value.length > 0 && value.length <= maxLength && SLUG_PATTERN.test(value);
}

/**
 * Valida el `kind` y la `key` con formatos estrictos (nunca texto libre) y
 * devuelve los segmentos ya normalizados para resolver el recurso público.
 */
export function parseGrowthOgTarget(
  kind: unknown,
  rawKey: unknown,
): GrowthOgTarget | null {
  if (!isGrowthOgKind(kind) || typeof rawKey !== 'string') {
    return null;
  }

  const key = rawKey.trim();
  if (key.length === 0 || key.length > KEY_MAX_LENGTH) {
    return null;
  }

  switch (kind) {
    case 'district':
      return isValidSlug(key, SIMPLE_SLUG_MAX_LENGTH) ? { kind, slug: key } : null;

    case 'destination':
      return isValidSlug(key, SIMPLE_SLUG_MAX_LENGTH) ? { kind, slug: key } : null;

    case 'report':
      return MONTH_PATTERN.test(key) ? { kind, monthKey: key } : null;

    case 'insight': {
      const match = INSIGHT_KEY_PATTERN.exec(key);
      const slug = match?.[3] ?? '';
      if (!match || !isValidSlug(slug, SLUG_MAX_LENGTH)) {
        return null;
      }
      const year = match[1]!;
      const month = match[2]!;
      return {
        kind,
        year,
        month,
        monthKey: `${year}-${month}`,
        slug,
      };
    }

    case 'event': {
      const match = EVENT_KEY_PATTERN.exec(key);
      const slug = match?.[2] ?? '';
      if (!match || !isValidSlug(slug, SLUG_MAX_LENGTH)) {
        return null;
      }
      const yearKey = match[1]!;
      return {
        kind,
        year: Number.parseInt(yearKey, 10),
        yearKey,
        slug,
      };
    }
  }
}

/**
 * Ruta relativa de la tarjeta OG de una entidad. Pensada para `head()`:
 * `socialImagePath: growthOgPath('destination', slug)`.
 */
export function growthOgPath(kind: GrowthOgKind, key: string): string {
  return `/api/og/growth?kind=${encodeURIComponent(kind)}&key=${encodeURIComponent(key.trim())}`;
}
