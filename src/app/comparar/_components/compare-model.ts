import { z } from 'zod';
import type {
  InteractiveComparisonData,
  InteractiveComparisonDimension,
  InteractiveComparisonOption,
  InteractiveComparisonScope,
} from '@/lib/comparison-hub';

export type CompareSearchParams = {
  dimension?: string;
  left?: string;
  right?: string;
  scope?: string;
};

function readSearchParam(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const parsed = readSearchParam(item);
      if (parsed) {
        return parsed;
      }
    }
  }
  return undefined;
}

const compareParamSchema = z.preprocess(
  (value) => readSearchParam(value),
  z.string().optional(),
);

/**
 * Validación robusta de la URL del comparador. El router puede convertir
 * `left=101` en el número 101; aquí se normaliza siempre a string y los
 * valores no representables se descartan sin lanzar un 500.
 */
export const compareSearchSchema = z.object({
  dimension: compareParamSchema,
  left: compareParamSchema,
  right: compareParamSchema,
  scope: compareParamSchema,
});

export function parseCompareSearch(search: unknown): CompareSearchParams {
  const record =
    search && typeof search === 'object' && !Array.isArray(search)
      ? (search as Record<string, unknown>)
      : {};
  const parsed = compareSearchSchema.parse({
    dimension: record.dimension,
    left: record.left,
    right: record.right,
    scope: record.scope,
  });
  const result: CompareSearchParams = {};
  if (parsed.dimension) result.dimension = parsed.dimension;
  if (parsed.left) result.left = parsed.left;
  if (parsed.right) result.right = parsed.right;
  if (parsed.scope) result.scope = parsed.scope;
  return result;
}

export function normalizeCompareText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();
}

/** Quita el sufijo `(id)` que algunas etiquetas de estación añaden al nombre. */
function baseOptionLabel(label: string): string {
  return label.replace(/\s*\([^)]*\)\s*$/u, '').trim();
}

export function resolveCompareDimension(
  data: InteractiveComparisonData,
  requestedId: string | number | null | undefined,
): InteractiveComparisonDimension | null {
  if (requestedId !== null && requestedId !== undefined) {
    const requested = String(requestedId).trim();
    const exact = data.dimensions.find((dimension) => dimension.id === requested);
    if (exact) {
      return exact;
    }
    const normalized = normalizeCompareText(requested);
    const byLabel = data.dimensions.find(
      (dimension) => normalizeCompareText(dimension.label) === normalized,
    );
    if (byLabel) {
      return byLabel;
    }
  }

  return (
    data.dimensions.find((dimension) => dimension.id === data.defaultDimensionId) ??
    data.dimensions[0] ??
    null
  );
}

export function resolveCompareScope(
  dimension: InteractiveComparisonDimension,
  requestedScope: string | number | null | undefined,
): InteractiveComparisonScope | null {
  const scopes = dimension.scopes ?? [];
  if (scopes.length === 0) {
    return null;
  }

  if (requestedScope !== null && requestedScope !== undefined) {
    const requested = String(requestedScope).trim();
    const exact = scopes.find((scope) => scope.id === requested);
    if (exact) {
      return exact;
    }
    const normalized = normalizeCompareText(requested);
    const byLabel = scopes.find((scope) => normalizeCompareText(scope.label) === normalized);
    if (byLabel) {
      return byLabel;
    }
  }

  return scopes[0] ?? null;
}

/**
 * Resuelve una opción por id, id antigua, nombre visible o slug/nombre sin
 * acentos. Si el parámetro no es válido aplica el fallback posicional.
 */
export function resolveCompareOption(
  options: readonly InteractiveComparisonOption[],
  requested: string | number | null | undefined,
  fallbackIndex: number,
): InteractiveComparisonOption | null {
  if (requested !== null && requested !== undefined) {
    const raw = String(requested).trim();
    if (raw.length > 0) {
      const exactId = options.find((option) => option.id === raw);
      if (exactId) {
        return exactId;
      }

      const normalized = normalizeCompareText(raw);
      const caseInsensitiveId = options.find(
        (option) => normalizeCompareText(option.id) === normalized,
      );
      if (caseInsensitiveId) {
        return caseInsensitiveId;
      }

      const exactLabel = options.find((option) => normalizeCompareText(option.label) === normalized);
      if (exactLabel) {
        return exactLabel;
      }

      const baseLabel = options.find(
        (option) => normalizeCompareText(baseOptionLabel(option.label)) === normalized,
      );
      if (baseLabel) {
        return baseLabel;
      }

      const partialMatches = options.filter((option) => {
        const label = normalizeCompareText(baseOptionLabel(option.label));
        return label.includes(normalized) || normalized.includes(label);
      });
      if (partialMatches.length === 1) {
        return partialMatches[0] ?? null;
      }
    }
  }

  return options[fallbackIndex] ?? options[0] ?? null;
}

export type CompareSelection = {
  leftId: string;
  rightId: string;
};

export type CompareSelectionState = Record<string, CompareSelection>;

export type InitialCompareState = {
  activeDimensionId: string;
  selectionState: CompareSelectionState;
  scopeId: string | null;
};

export function buildInitialCompareState(
  data: InteractiveComparisonData,
  initialQuery?: {
    dimensionId?: string | number | null;
    leftId?: string | number | null;
    rightId?: string | number | null;
    scopeId?: string | number | null;
  },
): InitialCompareState {
  const activeDimension = resolveCompareDimension(data, initialQuery?.dimensionId);
  const activeScope = activeDimension ? resolveCompareScope(activeDimension, initialQuery?.scopeId) : null;
  const optionPool = activeScope?.options ?? activeDimension?.options ?? [];

  const selectionState = data.dimensions.reduce<CompareSelectionState>((accumulator, dimension) => {
    accumulator[dimension.id] = {
      leftId: dimension.defaultLeftId ?? dimension.options[0]?.id ?? '',
      rightId:
        dimension.defaultRightId ??
        dimension.options[1]?.id ??
        dimension.options[0]?.id ??
        '',
    };
    return accumulator;
  }, {});

  if (!activeDimension) {
    return {
      activeDimensionId: '',
      selectionState,
      scopeId: null,
    };
  }

  const requestedLeft = resolveCompareOption(optionPool, initialQuery?.leftId, 0)?.id;
  const requestedRight = resolveCompareOption(optionPool, initialQuery?.rightId, 1)?.id;
  const nextSelection: CompareSelection = {
    leftId:
      requestedLeft ??
      selectionState[activeDimension.id]?.leftId ??
      optionPool[0]?.id ??
      '',
    rightId:
      requestedRight ??
      selectionState[activeDimension.id]?.rightId ??
      optionPool[1]?.id ??
      optionPool[0]?.id ??
      '',
  };

  return {
    activeDimensionId: activeDimension.id,
    selectionState: {
      ...selectionState,
      [activeDimension.id]: nextSelection,
    },
    scopeId: activeScope?.id ?? null,
  };
}

export function swapCompareSelection(selection: CompareSelection): CompareSelection {
  return {
    leftId: selection.rightId,
    rightId: selection.leftId,
  };
}
