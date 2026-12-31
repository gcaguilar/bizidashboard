import { z } from 'zod';

/**
 * TanStack Router parsea los valores de la query como JSON cuando puede:
 * `?q=101` llega como número 101, `?onlyWithBikes=1` como número 1 y
 * `?onlyWithAnchors=true` como booleano. Estos helpers normalizan esos escalares
 * antes de validar con Zod, sin aceptar objetos ni arrays.
 */
export function normalizeRouterScalar(value: unknown): unknown {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }

  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }

  return value;
}

export function routerStringSchema(maxLength: number, pattern?: RegExp) {
  const stringSchema = z.string().trim().max(maxLength);
  return z.preprocess(normalizeRouterScalar, pattern ? stringSchema.regex(pattern) : stringSchema);
}

function normalizeBooleanFlag(value: unknown): unknown {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }

  if (value === 1 || value === true || value === '1' || value === 'true') {
    return '1';
  }

  if (value === 0 || value === false || value === '0' || value === 'false') {
    return undefined;
  }

  return value;
}

/** Flag booleano serializado por el router (`1`, `true`, `'1'`, `'true'`). */
export function routerBooleanFlagSchema() {
  return z.preprocess(normalizeBooleanFlag, z.enum(['1', 'true']).optional());
}

/** Flag de presencia tipo `rankingShowAll=1` que normaliza a `'1'`. */
export function routerPresenceFlagSchema() {
  return z.preprocess(
    (value) => {
      const normalized = normalizeBooleanFlag(value);
      return normalized === 'true' ? '1' : normalized;
    },
    z.enum(['1']).optional()
  );
}

/** Número de query serializado por el router (`page=2` o `page="2"`). */
export function routerNumberSchema() {
  return z.preprocess(
    (value) => {
      if (typeof value === 'string' && value.trim() !== '') {
        return Number(value);
      }
      return value;
    },
    z.number().finite()
  );
}
