/**
 * Archivo persistente de descubrimientos publicados.
 *
 * Usa el Redis compartido (sin TTL) para conservar instantáneas versionadas y
 * acotadas por instancia, mes y slug. No sustituye a una copia de seguridad:
 * Redis puede reiniciarse, evacuar claves o perder el nodo; el archivo solo
 * garantiza permanencia mientras esas claves sigan almacenadas.
 */

import { z } from 'zod';
import { getRedisClient } from '@/lib/cache/redis';
import { getInstanceConfig } from '@/lib/instance-config';
import { logger } from '@/lib/logger';
import { isReportMonthSealable, isValidMonthKey } from '@/lib/months';
import {
  isInsightTypeEnabled,
  parseInsightsConfig,
  type InsightsConfig,
} from './config';
import { hashString } from './math';
import {
  INSIGHT_ENTITY_TYPES,
  INSIGHT_TYPES,
  type Insight,
  type InsightType,
  type InsightsCatalog,
} from './types';

export const INSIGHTS_ARCHIVE_KEY_VERSION = 'v1';
export const INSIGHTS_ARCHIVE_SCHEMA_VERSION = 1;
/** Máximo de versiones de contenido conservadas por slug. */
export const INSIGHT_ARCHIVE_MAX_VERSIONS = 5;
/** Máximo de slugs archivados por instancia y mes (incluye retirados). */
export const INSIGHT_ARCHIVE_MAX_ENTRIES_PER_MONTH = 128;
const MAX_SLUG_LENGTH = 160;
const MAX_RETIREMENT_REASON_LENGTH = 240;

const insightTypeSchema = z.enum(INSIGHT_TYPES);
const entityTypeSchema = z.enum(INSIGHT_ENTITY_TYPES);
const variationKindSchema = z.enum(['ratio', 'percentage_points', 'absolute']);
const statusSchema = z.enum(['published', 'draft', 'archived']);
const unitSchema = z.enum(['index', 'ratio', 'minutes', 'hour', 'count']);
const finiteNumber = z.number().refine((value) => Number.isFinite(value), {
  message: 'Expected a finite number',
});
const nonEmptyText = z.string().min(1);
const nullableText = z.string().nullable();

const chartPointSchema = z
  .object({
    label: z.string(),
    labelEn: z.string().optional(),
    value: finiteNumber,
    baseline: finiteNumber.nullable().optional(),
  })
  .strict();

const chartSchema = z
  .object({
    kind: z.enum(['bar', 'line']),
    title: z.string(),
    titleEn: z.string().optional(),
    unit: unitSchema.optional(),
    points: z.array(chartPointSchema),
  })
  .strict();

const relatedSchema = z
  .object({
    kind: z.enum(['station', 'district', 'report']),
    id: nonEmptyText,
    label: z.string(),
    labelEn: z.string().optional(),
  })
  .strict();

const coverageSchema = z
  .object({
    coveredDays: finiteNumber,
    expectedDays: finiteNumber,
    sampleCount: finiteNumber,
    isComplete: z.boolean(),
    label: z.string(),
    labelEn: z.string().optional(),
  })
  .strict();

const englishCopySchema = z
  .object({
    title: z.string(),
    summary: z.string(),
    interpretation: z.string(),
    methodology: z.string(),
    windowLabel: z.string().nullable().optional(),
  })
  .strict();

/** Esquema estricto de un hallazgo público; también se usa al escribir. */
const insightSchema = z
  .object({
    id: nonEmptyText,
    cityId: nonEmptyText,
    slug: z.string().min(1).max(MAX_SLUG_LENGTH),
    type: insightTypeSchema,
    title: z.string(),
    summary: z.string(),
    interpretation: z.string(),
    methodology: z.string(),
    entityType: entityTypeSchema,
    entityId: nonEmptyText,
    entityName: z.string(),
    districtSlug: nullableText,
    metric: nonEmptyText,
    value: finiteNumber,
    baselineValue: finiteNumber.nullable(),
    variation: finiteNumber.nullable(),
    variationKind: variationKindSchema,
    unit: unitSchema,
    periodStart: nonEmptyText,
    periodEnd: nonEmptyText,
    comparisonStart: nullableText,
    comparisonEnd: nullableText,
    coverage: coverageSchema,
    relevanceScore: finiteNumber,
    noveltyScore: finiteNumber,
    magnitudeScore: finiteNumber,
    methodologyVersion: nonEmptyText,
    dataVersion: z.string(),
    status: statusSchema,
    generatedAt: nonEmptyText,
    publishedAt: nonEmptyText,
    updatedAt: nonEmptyText,
    indexable: z.boolean(),
    chart: chartSchema.nullable(),
    related: z.array(relatedSchema),
    windowLabel: nullableText,
    copyEn: englishCopySchema.optional(),
  })
  .strict();

const archiveVersionSchema = z
  .object({
    version: z.number().int().positive(),
    contentHash: nonEmptyText,
    archivedAt: nonEmptyText,
    insight: insightSchema,
  })
  .strict();

const archiveRecordSchema = z
  .object({
    schemaVersion: z.literal(INSIGHTS_ARCHIVE_SCHEMA_VERSION),
    cityId: nonEmptyText,
    monthKey: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/u),
    slug: z.string().min(1).max(MAX_SLUG_LENGTH),
    status: z.enum(['active', 'retired']),
    createdAt: nonEmptyText,
    updatedAt: nonEmptyText,
    retiredAt: nullableText,
    retirementReason: z.string().max(MAX_RETIREMENT_REASON_LENGTH).nullable(),
    latestVersion: z.number().int().nonnegative(),
    versions: z.array(archiveVersionSchema).max(INSIGHT_ARCHIVE_MAX_VERSIONS),
  })
  .strict()
  .superRefine((record, context) => {
    if (record.status === 'retired' && !record.retiredAt) {
      context.addIssue({
        code: 'custom',
        path: ['retiredAt'],
        message: 'Retired records require retiredAt',
      });
    }
    if (record.versions.length === 0) {
      if (record.latestVersion !== 0) {
        context.addIssue({
          code: 'custom',
          path: ['latestVersion'],
          message: 'Empty archive record must have latestVersion 0',
        });
      }
    } else {
      const latest = record.versions[record.versions.length - 1];
      if (!latest || latest.version !== record.latestVersion) {
        context.addIssue({
          code: 'custom',
          path: ['latestVersion'],
          message: 'latestVersion must match the last snapshot',
        });
      }
      for (let index = 1; index < record.versions.length; index += 1) {
        const previous = record.versions[index - 1];
        const current = record.versions[index];
        if (!previous || !current || current.version <= previous.version) {
          context.addIssue({
            code: 'custom',
            path: ['versions', index],
            message: 'Versions must increase monotonically',
          });
        }
      }
    }
  });

const archiveIndexEntrySchema = z
  .object({
    slug: z.string().min(1).max(MAX_SLUG_LENGTH),
    type: insightTypeSchema.nullable(),
    status: z.enum(['active', 'retired']),
    latestVersion: z.number().int().nonnegative(),
    updatedAt: nonEmptyText,
  })
  .strict();

const archiveIndexSchema = z
  .object({
    schemaVersion: z.literal(INSIGHTS_ARCHIVE_SCHEMA_VERSION),
    cityId: nonEmptyText,
    monthKey: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/u),
    updatedAt: nonEmptyText,
    entries: z
      .array(archiveIndexEntrySchema)
      .max(INSIGHT_ARCHIVE_MAX_ENTRIES_PER_MONTH),
  })
  .strict();

export type InsightArchiveVersion = {
  version: number;
  contentHash: string;
  archivedAt: string;
  insight: Insight;
};

export type InsightArchiveRecord = {
  schemaVersion: number;
  cityId: string;
  monthKey: string;
  slug: string;
  status: 'active' | 'retired';
  createdAt: string;
  updatedAt: string;
  retiredAt: string | null;
  retirementReason: string | null;
  latestVersion: number;
  versions: InsightArchiveVersion[];
};

export type InsightArchiveIndexEntry = {
  slug: string;
  type: InsightType | null;
  status: 'active' | 'retired';
  latestVersion: number;
  updatedAt: string;
};

export type InsightArchiveIndex = {
  schemaVersion: number;
  cityId: string;
  monthKey: string;
  updatedAt: string;
  entries: InsightArchiveIndexEntry[];
};

export type ArchivedInsightLookup =
  | {
      status: 'found';
      insight: Insight;
      record: InsightArchiveRecord;
      version: number;
    }
  | { status: 'not_found' }
  | { status: 'retired'; retiredAt: string; reason: string | null }
  | { status: 'disabled'; type: InsightType }
  | { status: 'invalid'; reason: string }
  | { status: 'unavailable'; reason: string };

export type PublishInsightsArchiveResult = {
  status:
    | 'published'
    | 'skipped_degraded'
    | 'invalid_catalog'
    | 'unavailable';
  total: number;
  written: number;
  unchanged: number;
  skippedDisabled: number;
  skippedInvalid: number;
  skippedCapped: number;
  retiredSlugs: string[];
  reason?: string;
};

export type PublishInsightsArchiveOptions = {
  cityId?: string;
  config?: InsightsConfig;
  nowIso?: string;
  maxVersions?: number;
  maxEntriesPerMonth?: number;
};

export type RetireArchivedInsightOptions = {
  cityId?: string;
  monthKey: string;
  slug: string;
  reason?: string | null;
  nowIso?: string;
};

export type RetireArchivedInsightResult = {
  status: 'retired' | 'already_retired' | 'capped' | 'invalid' | 'unavailable';
  changed: boolean;
  record?: InsightArchiveRecord;
  reason?: string;
};

export type ListArchivedInsightsOptions = {
  cityId?: string;
  monthKey: string;
  config?: InsightsConfig;
};

export type ListArchivedInsightsResult =
  | { status: 'ok'; insights: Insight[]; total: number }
  | { status: 'invalid'; reason: string }
  | { status: 'unavailable'; reason: string };

export type GetArchivedInsightOptions = {
  cityId?: string;
  monthKey: string;
  slug: string;
  config?: InsightsConfig;
};

// ── Claves y acceso a Redis ────────────────────────────────────────────────

function resolveCityId(explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim();
  try {
    return getInstanceConfig().id;
  } catch {
    return process.env.CITY?.trim() || 'default';
  }
}

function namespace(): string {
  return process.env.CITY ?? 'default';
}

function assertCityId(cityId: string): boolean {
  return cityId.trim().length > 0 && cityId.length <= 120;
}

function isValidSlug(slug: string): boolean {
  return slug.trim().length > 0 && slug.length <= MAX_SLUG_LENGTH;
}

export function insightsArchiveKey(
  cityId: string,
  monthKey: string,
  slug: string
): string {
  return `${namespace()}:insights:archive:${INSIGHTS_ARCHIVE_KEY_VERSION}:${INSIGHTS_ARCHIVE_SCHEMA_VERSION}:${encodeURIComponent(
    cityId
  )}:${monthKey}:${encodeURIComponent(slug)}`;
}

export function insightsArchiveIndexKey(cityId: string, monthKey: string): string {
  return `${namespace()}:insights:archive:index:${INSIGHTS_ARCHIVE_KEY_VERSION}:${INSIGHTS_ARCHIVE_SCHEMA_VERSION}:${encodeURIComponent(
    cityId
  )}:${monthKey}`;
}

function insightsArchiveIndexBackupKey(cityId: string, monthKey: string): string {
  return `${namespace()}:insights:archive:index-backup:${INSIGHTS_ARCHIVE_KEY_VERSION}:${INSIGHTS_ARCHIVE_SCHEMA_VERSION}:${encodeURIComponent(
    cityId
  )}:${monthKey}`;
}

type RawRead =
  | { status: 'ok'; raw: string | null }
  | { status: 'unconfigured' }
  | { status: 'unavailable'; reason: string };

type CompareAndSetResult =
  | { status: 'ok' }
  | { status: 'conflict' }
  | { status: 'unconfigured' }
  | { status: 'unavailable'; reason: string };

const CAS_NIL_SENTINEL = '__INSIGHTS_ARCHIVE_NIL__';
const CAS_LUA_SCRIPT = `
local current = redis.call('GET', KEYS[1])
if not current then current = ARGV[3] end
if current ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[2])
return 1
`;

const localKeyLocks = new Map<string, Promise<void>>();

async function withLocalKeyLock<T>(key: string, run: () => Promise<T>): Promise<T> {
  const previous = localKeyLocks.get(key) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const tail = previous.catch(() => {}).then(() => current);
  localKeyLocks.set(key, tail);
  await previous.catch(() => {});
  try {
    return await run();
  } finally {
    release();
    if (localKeyLocks.get(key) === tail) {
      localKeyLocks.delete(key);
    }
  }
}

async function getRawClient(): Promise<
  | { status: 'ok'; client: NonNullable<Awaited<ReturnType<typeof getRedisClient>>> }
  | { status: 'unconfigured' }
  | { status: 'unavailable'; reason: string }
> {
  let client;
  try {
    client = await getRedisClient();
  } catch (error) {
    logger.warn('insights.archive_redis_unavailable', { error });
    return { status: 'unavailable', reason: 'redis_client_failed' };
  }
  if (!client) {
    if (!process.env.REDIS_URL?.trim()) return { status: 'unconfigured' };
    return { status: 'unavailable', reason: 'redis_unavailable' };
  }
  return { status: 'ok', client };
}

async function readRaw(key: string): Promise<RawRead> {
  const acquired = await getRawClient();
  if (acquired.status !== 'ok') {
    if (acquired.status === 'unavailable') {
      logger.warn('insights.archive_redis_unavailable', { key, reason: acquired.reason });
    }
    return acquired;
  }
  try {
    const raw = await acquired.client.get(key);
    return { status: 'ok', raw: raw ?? null };
  } catch (error) {
    logger.warn('insights.archive_redis_read_failed', { key, error });
    return { status: 'unavailable', reason: 'redis_read_failed' };
  }
}

type WatchableRedis = {
  watch?: (key: string) => Promise<unknown>;
  unwatch?: () => Promise<unknown>;
  multi?: () => { set: (key: string, value: string) => unknown; exec: () => Promise<unknown> };
  eval?: (...args: unknown[]) => Promise<unknown>;
};

/**
 * Escritura compare-and-set: usa WATCH/MULTI (o Lua si el cliente no expone
 * transacciones). Si el cliente de pruebas no implementa ninguna de las dos,
 * la exclusión local por clave evita carreras dentro del proceso.
 */
async function compareAndSetRaw(
  key: string,
  expectedRaw: string | null,
  value: unknown
): Promise<CompareAndSetResult> {
  const acquired = await getRawClient();
  if (acquired.status !== 'ok') return acquired;
  const client = acquired.client;
  const serialized = JSON.stringify(value);
  try {
    const watchable = client as unknown as WatchableRedis;
    if (typeof watchable.watch === 'function' && typeof watchable.multi === 'function') {
      await watchable.watch(key);
      const current = await client.get(key);
      if ((current ?? null) !== (expectedRaw ?? null)) {
        if (typeof watchable.unwatch === 'function') {
          try {
            await watchable.unwatch();
          } catch {
            // La transacción siguiente o el cierre de conexión limpia el WATCH.
          }
        }
        return { status: 'conflict' };
      }
      const tx = watchable.multi();
      tx.set(key, serialized);
      const result = await tx.exec();
      if (result === null) return { status: 'conflict' };
      return { status: 'ok' };
    }
    if (typeof watchable.eval === 'function') {
      const expected = expectedRaw ?? CAS_NIL_SENTINEL;
      let reply: unknown;
      try {
        reply = await watchable.eval(CAS_LUA_SCRIPT, {
          keys: [key],
          arguments: [expected, serialized, CAS_NIL_SENTINEL],
        });
      } catch {
        reply = await watchable.eval(CAS_LUA_SCRIPT, [key], [
          expected,
          serialized,
          CAS_NIL_SENTINEL,
        ]);
      }
      return Number(reply) === 1 ? { status: 'ok' } : { status: 'conflict' };
    }
    const current = await client.get(key);
    if ((current ?? null) !== (expectedRaw ?? null)) return { status: 'conflict' };
    await client.set(key, serialized);
    return { status: 'ok' };
  } catch (error) {
    logger.warn('insights.archive_redis_cas_failed', { key, error });
    return { status: 'unavailable', reason: 'redis_write_failed' };
  }
}

type RecordMutationDecision<T> =
  | { write: false; value: T }
  | { write: true; record: InsightArchiveRecord; value: T };

type PublishRecordOutcome =
  | { action: 'retired'; existing: InsightArchiveRecord }
  | { action: 'unchanged'; existing: InsightArchiveRecord }
  | { action: 'skipped_capped' }
  | {
      action: 'written';
      existing: InsightArchiveRecord | null;
      record: InsightArchiveRecord;
      insight: Insight;
      version: number;
    };

type RetireRecordOutcome =
  | { status: 'already_retired'; record: InsightArchiveRecord }
  | { status: 'capped'; reason: string }
  | { status: 'retired'; record: InsightArchiveRecord };

async function mutateArchiveRecord<T>(
  recordPath: string,
  identity: { cityId: string; monthKey: string; slug: string },
  mutate: (
    existing: InsightArchiveRecord | null,
    raw: string | null
  ) => RecordMutationDecision<T> | Promise<RecordMutationDecision<T>>
): Promise<
  | { status: 'ok'; value: T }
  | { status: 'unconfigured' }
  | { status: 'unavailable'; reason: string }
> {
  return withLocalKeyLock(`record:${recordPath}`, async () => {
    for (let attempt = 0; attempt < 16; attempt += 1) {
      const read = await readRaw(recordPath);
      if (read.status !== 'ok') {
        return read.status === 'unconfigured'
          ? { status: 'unconfigured' as const }
          : { status: 'unavailable' as const, reason: read.reason };
      }
      let existing: InsightArchiveRecord | null = null;
      if (read.raw) {
        try {
          const parsed = parseInsightArchiveRecord(JSON.parse(read.raw));
          if (
            parsed &&
            parsed.cityId === identity.cityId &&
            parsed.monthKey === identity.monthKey &&
            parsed.slug === identity.slug
          ) {
            existing = parsed;
          }
        } catch {
          existing = null;
        }
      }
      const decision = await mutate(existing, read.raw);
      if (!decision.write) return { status: 'ok' as const, value: decision.value };
      const cas = await compareAndSetRaw(recordPath, read.raw, decision.record);
      if (cas.status === 'conflict') continue;
      if (cas.status === 'unconfigured') return { status: 'unconfigured' as const };
      if (cas.status === 'unavailable') {
        return { status: 'unavailable' as const, reason: cas.reason };
      }
      return { status: 'ok' as const, value: decision.value };
    }
    return { status: 'unavailable' as const, reason: 'redis_cas_conflict' };
  });
}

type IndexUpdateResult =
  | { status: 'ok'; index: InsightArchiveIndex; changed: boolean }
  | { status: 'unconfigured'; reason: string }
  | { status: 'unavailable'; reason: string };

async function updateArchiveIndex(
  cityId: string,
  monthKey: string,
  nowIso: string,
  maxEntries: number,
  mutate: (entries: Map<string, InsightArchiveIndexEntry>) => boolean
): Promise<IndexUpdateResult> {
  const indexPath = insightsArchiveIndexKey(cityId, monthKey);
  return withLocalKeyLock(`index:${indexPath}`, async () => {
    for (let attempt = 0; attempt < 16; attempt += 1) {
      const read = await readRaw(indexPath);
      if (read.status === 'unconfigured') {
        return { status: 'unconfigured', reason: 'redis_unconfigured' };
      }
      if (read.status === 'unavailable') {
        return { status: 'unavailable', reason: read.reason };
      }
      let base: InsightArchiveIndex = emptyIndex(cityId, monthKey, nowIso);
      let indexHealthy = false;
      if (read.raw) {
        try {
          const parsed = parseArchiveIndex(JSON.parse(read.raw));
          if (parsed && parsed.cityId === cityId && parsed.monthKey === monthKey) {
            base = parsed;
            indexHealthy = true;
          }
        } catch {
          indexHealthy = false;
        }
      }
      if (!indexHealthy) {
        const recovered = await recoverArchiveIndexFromRedis(
          cityId,
          monthKey,
          nowIso,
          maxEntries
        );
        if (recovered) base = recovered;
      }
      const entries = new Map(base.entries.map((entry) => [entry.slug, { ...entry }]));
      const changed = mutate(entries);
      if (!changed) {
        return { status: 'ok', index: base, changed: false };
      }
      const nextIndex: InsightArchiveIndex = {
        schemaVersion: INSIGHTS_ARCHIVE_SCHEMA_VERSION,
        cityId,
        monthKey,
        updatedAt: nowIso,
        entries: Array.from(entries.values()).slice(0, maxEntries),
      };
      const cas = await compareAndSetRaw(indexPath, read.raw, nextIndex);
      if (cas.status === 'conflict') continue;
      if (cas.status === 'unconfigured') {
        return { status: 'unconfigured', reason: 'redis_unconfigured' };
      }
      if (cas.status === 'unavailable') {
        return { status: 'unavailable', reason: cas.reason };
      }
      const backup = await getRawClient();
      if (backup.status === 'ok') {
        try {
          await backup.client.set(
            insightsArchiveIndexBackupKey(cityId, monthKey),
            JSON.stringify(nextIndex)
          );
        } catch (error) {
          logger.warn('insights.archive_index_backup_failed', { cityId, monthKey, error });
        }
      }
      return { status: 'ok', index: nextIndex, changed: true };
    }
    return { status: 'unavailable', reason: 'redis_cas_conflict' };
  });
}

function archiveIndexEntryMatches(
  left: InsightArchiveIndexEntry | undefined,
  right: InsightArchiveIndexEntry
): boolean {
  return (
    Boolean(left) &&
    left?.slug === right.slug &&
    left.type === right.type &&
    left.status === right.status &&
    left.latestVersion === right.latestVersion &&
    left.updatedAt === right.updatedAt
  );
}

function applyIndexEntryChange(
  entries: Map<string, InsightArchiveIndexEntry>,
  slug: string,
  desired: InsightArchiveIndexEntry | null,
  maxEntries: number
): boolean {
  const current = entries.get(slug);
  if (desired === null) {
    if (!current) return false;
    entries.delete(slug);
    return true;
  }
  if (archiveIndexEntryMatches(current, desired)) return false;
  if (!current && entries.size >= maxEntries) return false;
  entries.set(slug, desired);
  return true;
}

async function readArchiveIndexBackup(
  client: { get: (key: string) => Promise<string | null> },
  cityId: string,
  monthKey: string
): Promise<InsightArchiveIndex | null> {
  try {
    const raw = await client.get(insightsArchiveIndexBackupKey(cityId, monthKey));
    if (!raw) return null;
    const parsed = parseArchiveIndex(JSON.parse(raw));
    if (!parsed || parsed.cityId !== cityId || parsed.monthKey !== monthKey) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function recoverArchiveIndexFromRedis(
  cityId: string,
  monthKey: string,
  nowIso: string,
  maxEntries: number
): Promise<InsightArchiveIndex | null> {
  const acquired = await getRawClient();
  if (acquired.status !== 'ok') return null;
  const client = acquired.client as unknown as {
    scanIterator?: (options?: { MATCH?: string; COUNT?: number }) => AsyncIterable<string>;
    keys?: (pattern: string) => Promise<string[]>;
  };
  const pattern = `${namespace()}:insights:archive:${INSIGHTS_ARCHIVE_KEY_VERSION}:${INSIGHTS_ARCHIVE_SCHEMA_VERSION}:${encodeURIComponent(
    cityId
  )}:${monthKey}:*`;
  let keys: string[] = [];
  try {
    if (typeof client.scanIterator === 'function') {
      for await (const key of client.scanIterator({ MATCH: pattern, COUNT: 100 })) {
        keys.push(String(key));
      }
    } else if (typeof client.keys === 'function') {
      keys = await client.keys(pattern);
    } else {
      return readArchiveIndexBackup(acquired.client, cityId, monthKey);
    }
  } catch {
    return readArchiveIndexBackup(acquired.client, cityId, monthKey);
  }
  const entries: InsightArchiveIndexEntry[] = [];
  for (const key of keys) {
    let raw: string | null;
    try {
      raw = await acquired.client.get(key);
    } catch {
      continue;
    }
    if (!raw) continue;
    try {
      const parsed = parseInsightArchiveRecord(JSON.parse(raw));
      let encodedSlug = key.split(':').pop() ?? '';
      try {
        encodedSlug = decodeURIComponent(encodedSlug);
      } catch {
        // Mantener el segmento tal cual si no es una URI válida.
      }
      if (
        !parsed ||
        parsed.cityId !== cityId ||
        parsed.monthKey !== monthKey ||
        parsed.slug !== encodedSlug
      ) {
        continue;
      }
      const latest = parsed.versions[parsed.versions.length - 1];
      entries.push({
        slug: parsed.slug,
        type: latest?.insight.type ?? null,
        status: parsed.status,
        latestVersion: parsed.latestVersion,
        updatedAt: parsed.updatedAt,
      });
    } catch {
      // Registro corrupto: no se incorpora al índice reconstruido.
    }
  }
  if (entries.length === 0) {
    const backup = await readArchiveIndexBackup(acquired.client, cityId, monthKey);
    return backup ?? emptyIndex(cityId, monthKey, nowIso);
  }
  entries.sort((left, right) => left.slug.localeCompare(right.slug));
  return {
    schemaVersion: INSIGHTS_ARCHIVE_SCHEMA_VERSION,
    cityId,
    monthKey,
    updatedAt: nowIso,
    entries: entries.slice(0, maxEntries),
  };
}

/** Reemplaza un slug retirado en cualquier catálogo público cacheado del mes. */
async function scrubRetiredSlugFromCachedCatalogs(
  cityId: string,
  monthKey: string,
  slug: string
): Promise<void> {
  const acquired = await getRawClient();
  if (acquired.status !== 'ok') return;
  const client = acquired.client;
  const scanClient = client as unknown as {
    scanIterator?: (options?: { MATCH?: string; COUNT?: number }) => AsyncIterable<string>;
    keys?: (pattern: string) => Promise<string[]>;
  };
  const pattern = `${namespace()}:insights:catalog:*:${cityId}:${monthKey}:*`;
  let keys: string[] = [];
  try {
    if (typeof scanClient.scanIterator === 'function') {
      for await (const key of scanClient.scanIterator({ MATCH: pattern, COUNT: 100 })) {
        keys.push(String(key));
      }
    } else if (typeof scanClient.keys === 'function') {
      keys = await scanClient.keys(pattern);
    } else {
      return;
    }
  } catch (error) {
    logger.warn('insights.archive_catalog_scrub_scan_failed', { pattern, error });
    return;
  }
  for (const key of keys) {
    try {
      const raw = await client.get(key);
      if (!raw) continue;
      const catalog = JSON.parse(raw) as Partial<InsightsCatalog>;
      if (
        !catalog ||
        typeof catalog !== 'object' ||
        catalog.cityId !== cityId ||
        catalog.targetMonthKey !== monthKey ||
        !Array.isArray(catalog.insights)
      ) {
        continue;
      }
      const insights = catalog.insights.filter((insight) => insight?.slug !== slug);
      if (insights.length === catalog.insights.length) continue;
      const byType: Partial<Record<InsightType, number>> = {};
      for (const insight of insights) {
        byType[insight.type] = (byType[insight.type] ?? 0) + 1;
      }
      const updated = {
        ...catalog,
        insights,
        stats: {
          total: insights.length,
          indexable: insights.filter((insight) => insight.indexable).length,
          byType,
        },
      };
      try {
        await client.set(key, JSON.stringify(updated), { KEEPTTL: true });
      } catch {
        await client.set(key, JSON.stringify(updated));
      }
    } catch (error) {
      logger.warn('insights.archive_catalog_scrub_failed', { key, error });
    }
  }
}

// ── Validación, hash y forma de los registros ──────────────────────────────

export function isValidInsightArchiveRecord(value: unknown): value is InsightArchiveRecord {
  return archiveRecordSchema.safeParse(value).success;
}

export function parseInsightArchiveRecord(value: unknown): InsightArchiveRecord | null {
  const parsed = archiveRecordSchema.safeParse(value);
  return parsed.success ? (parsed.data as InsightArchiveRecord) : null;
}

export function isValidInsightArchiveIndex(value: unknown): value is InsightArchiveIndex {
  const parsed = archiveIndexSchema.safeParse(value);
  if (!parsed.success) return false;
  const seen = new Set<string>();
  for (const entry of parsed.data.entries) {
    if (seen.has(entry.slug)) return false;
    seen.add(entry.slug);
  }
  return true;
}

function parseArchiveIndex(value: unknown): InsightArchiveIndex | null {
  if (!isValidInsightArchiveIndex(value)) return null;
  return value;
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(',')}}`;
}

/**
 * Hash del contenido visible del hallazgo. Excluye metadatos volátiles
 * (`generatedAt`, `updatedAt`, scores dependientes de la fecha y la versión
 * global de datos) para que una regeneración sin cambios sea idempotente.
 */
export function insightContentHash(insight: Insight): string {
  const {
    generatedAt: _generatedAt,
    updatedAt: _updatedAt,
    publishedAt: _publishedAt,
    dataVersion: _dataVersion,
    relevanceScore: _relevanceScore,
    magnitudeScore: _magnitudeScore,
    noveltyScore: _noveltyScore,
    ...content
  } = insight;
  return hashString(stableStringify(content));
}

function emptyIndex(cityId: string, monthKey: string, updatedAt: string): InsightArchiveIndex {
  return {
    schemaVersion: INSIGHTS_ARCHIVE_SCHEMA_VERSION,
    cityId,
    monthKey,
    updatedAt,
    entries: [],
  };
}

function buildPublishedVersion(
  insight: Insight,
  previousVersion: number,
  archivedAt: string
): InsightArchiveVersion {
  return {
    version: previousVersion + 1,
    contentHash: insightContentHash(insight),
    archivedAt,
    insight,
  };
}

// ── Publicación / sincronización ───────────────────────────────────────────

/**
 * Guarda en el archivo los hallazgos publicados de un catálogo sano.
 * - No escribe nada si el catálogo está degradado o es inválido.
 * - Ignora tipos desactivados y respeta retiradas explícitas (no resucita).
 * - Solo crea versión nueva cuando cambia el contenido visible.
 * - Acota versiones por slug y slugs por mes.
 */
export async function publishInsightsToArchive(
  catalog: InsightsCatalog,
  options: PublishInsightsArchiveOptions = {}
): Promise<PublishInsightsArchiveResult> {
  const base: PublishInsightsArchiveResult = {
    status: 'invalid_catalog',
    total: 0,
    written: 0,
    unchanged: 0,
    skippedDisabled: 0,
    skippedInvalid: 0,
    skippedCapped: 0,
    retiredSlugs: [],
  };

  if (!catalog || typeof catalog !== 'object' || !Array.isArray(catalog.insights)) {
    return { ...base, reason: 'catalog_shape' };
  }
  if (catalog.degraded) {
    return { ...base, status: 'skipped_degraded', reason: 'degraded_catalog' };
  }

  const cityId = (options.cityId?.trim() || catalog.cityId?.trim() || resolveCityId()).trim();
  const monthKey = catalog.targetMonthKey;
  if (
    !assertCityId(cityId) ||
    !isValidMonthKey(monthKey) ||
    catalog.cityId !== cityId
  ) {
    return { ...base, reason: 'catalog_identity' };
  }

  const config = options.config ?? parseInsightsConfig();
  const nowIso = options.nowIso ?? catalog.generatedAt ?? new Date().toISOString();
  if (monthKey < nowIso.slice(0, 7) && !isReportMonthSealable(monthKey, nowIso)) {
    return { ...base, status: 'skipped_degraded', reason: 'unsealed_month' };
  }
  const maxVersions = Math.min(
    INSIGHT_ARCHIVE_MAX_VERSIONS,
    Math.max(1, Math.floor(options.maxVersions ?? INSIGHT_ARCHIVE_MAX_VERSIONS))
  );
  const maxEntries = Math.min(
    INSIGHT_ARCHIVE_MAX_ENTRIES_PER_MONTH,
    Math.max(
      1,
      Math.floor(options.maxEntriesPerMonth ?? INSIGHT_ARCHIVE_MAX_ENTRIES_PER_MONTH)
    )
  );

  const indexPath = insightsArchiveIndexKey(cityId, monthKey);
  const indexRead = await readRaw(indexPath);
  if (indexRead.status === 'unavailable' || indexRead.status === 'unconfigured') {
    return {
      ...base,
      status: 'unavailable',
      reason: indexRead.status === 'unavailable' ? indexRead.reason : 'redis_unconfigured',
    };
  }

  const initialEntries = new Map<string, InsightArchiveIndexEntry>();
  if (indexRead.raw) {
    try {
      const parsed = parseArchiveIndex(JSON.parse(indexRead.raw));
      if (parsed && parsed.cityId === cityId && parsed.monthKey === monthKey) {
        for (const entry of parsed.entries) initialEntries.set(entry.slug, entry);
      }
    } catch {
      // Índice corrupto: se reconstruye con las entradas que se vayan tocando.
    }
  }

  const result: PublishInsightsArchiveResult = { ...base, status: 'published' };
  const pendingIndexEntries = new Map<string, InsightArchiveIndexEntry>();

  for (const rawInsight of catalog.insights) {
    result.total += 1;
    const parsedInsight = insightSchema.safeParse(rawInsight);
    if (!parsedInsight.success) {
      result.skippedInvalid += 1;
      continue;
    }
    const insight = parsedInsight.data as Insight;
    if (
      insight.cityId !== cityId ||
      !isValidSlug(insight.slug) ||
      insight.status !== 'published'
    ) {
      result.skippedInvalid += 1;
      continue;
    }
    if (!isInsightTypeEnabled(insight.type, config)) {
      result.skippedDisabled += 1;
      continue;
    }

    const recordPath = insightsArchiveKey(cityId, monthKey, insight.slug);
    const mutation = await mutateArchiveRecord<PublishRecordOutcome>(
      recordPath,
      { cityId, monthKey, slug: insight.slug },
      (existing) => {
        if (existing?.status === 'retired') {
          return {
            write: false as const,
            value: {
              action: 'retired' as const,
              existing,
            },
          };
        }
        const contentHash = insightContentHash(insight);
        const latest = existing?.versions[existing.versions.length - 1] ?? null;
        if (existing && latest && latest.contentHash === contentHash) {
          return {
            write: false as const,
            value: {
              action: 'unchanged' as const,
              existing,
            },
          };
        }
        if (
          !existing &&
          !initialEntries.has(insight.slug) &&
          initialEntries.size >= maxEntries
        ) {
          return {
            write: false as const,
            value: { action: 'skipped_capped' as const },
          };
        }
        // Conservar publishedAt de la primera versión archivada del mismo mes.
        const preservedPublishedAt =
          existing?.versions[0]?.insight.publishedAt ??
          existing?.versions[existing.versions.length - 1]?.insight.publishedAt;
        const storedInsight =
          preservedPublishedAt && preservedPublishedAt !== insight.publishedAt
            ? { ...insight, publishedAt: preservedPublishedAt }
            : insight;
        const version = buildPublishedVersion(
          storedInsight,
          existing?.latestVersion ?? 0,
          nowIso
        );
        const versions = [...(existing?.versions ?? []), version].slice(-maxVersions);
        const nextRecord: InsightArchiveRecord = {
          schemaVersion: INSIGHTS_ARCHIVE_SCHEMA_VERSION,
          cityId,
          monthKey,
          slug: insight.slug,
          status: 'active',
          createdAt: existing?.createdAt ?? nowIso,
          updatedAt: nowIso,
          retiredAt: null,
          retirementReason: null,
          latestVersion: version.version,
          versions,
        };
        return {
          write: true as const,
          record: nextRecord,
          value: {
            action: 'written' as const,
            existing,
            record: nextRecord,
            insight: storedInsight,
            version: version.version,
          },
        };
      }
    );

    if (mutation.status !== 'ok') {
      result.status = 'unavailable';
      result.reason =
        mutation.status === 'unavailable' ? mutation.reason : 'redis_unconfigured';
      break;
    }

    const outcome = mutation.value;
    if (outcome.action === 'retired') {
      result.retiredSlugs.push(insight.slug);
      const existing = outcome.existing!;
      const latest = existing.versions[existing.versions.length - 1];
      pendingIndexEntries.set(insight.slug, {
        slug: insight.slug,
        type: latest?.insight.type ?? null,
        status: 'retired',
        latestVersion: existing.latestVersion,
        updatedAt: existing.updatedAt,
      });
      continue;
    }
    if (outcome.action === 'skipped_capped') {
      result.skippedCapped += 1;
      continue;
    }
    if (outcome.action === 'unchanged') {
      const existing = outcome.existing!;
      result.unchanged += 1;
      if (!initialEntries.has(insight.slug) && initialEntries.size < maxEntries) {
        initialEntries.set(insight.slug, {
          slug: insight.slug,
          type: insight.type,
          status: 'active',
          latestVersion: existing.latestVersion,
          updatedAt: existing.updatedAt,
        });
      }
      pendingIndexEntries.set(insight.slug, {
        slug: insight.slug,
        type: insight.type,
        status: 'active',
        latestVersion: existing.latestVersion,
        updatedAt: existing.updatedAt,
      });
      continue;
    }

    const storedInsight = outcome.insight!;
    const version = outcome.version!;
    result.written += 1;
    if (!initialEntries.has(insight.slug) && initialEntries.size < maxEntries) {
      initialEntries.set(insight.slug, {
        slug: insight.slug,
        type: storedInsight.type,
        status: 'active',
        latestVersion: version,
        updatedAt: nowIso,
      });
    }
    pendingIndexEntries.set(insight.slug, {
      slug: insight.slug,
      type: storedInsight.type,
      status: 'active',
      latestVersion: version,
      updatedAt: nowIso,
    });
  }

  if (pendingIndexEntries.size > 0 && result.status !== 'unavailable') {
    const indexUpdate = await updateArchiveIndex(
      cityId,
      monthKey,
      nowIso,
      maxEntries,
      (entries) => {
        let changed = false;
        for (const [slug, desired] of pendingIndexEntries.entries()) {
          const current = entries.get(slug);
          if (desired.status === 'active' && current?.status === 'retired') {
            // El tombstone del índice es autoritativo: nunca se reactiva.
            continue;
          }
          if (applyIndexEntryChange(entries, slug, desired, maxEntries)) {
            changed = true;
          }
        }
        return changed;
      }
    );
    if (indexUpdate.status !== 'ok') {
      result.status = 'unavailable';
      result.reason =
        indexUpdate.status === 'unavailable' ? indexUpdate.reason : 'redis_unconfigured';
    }
  }

  return result;
}

/** Alias descriptivo para el job y el catálogo. */
export const syncInsightsArchive = publishInsightsToArchive;

// ── Lectura y listado ──────────────────────────────────────────────────────

export async function getArchivedInsight(
  options: GetArchivedInsightOptions
): Promise<ArchivedInsightLookup> {
  const cityId = resolveCityId(options.cityId);
  const { monthKey, slug } = options;
  if (!assertCityId(cityId) || !isValidMonthKey(monthKey) || !isValidSlug(slug)) {
    return { status: 'invalid', reason: 'invalid_request' };
  }

  const key = insightsArchiveKey(cityId, monthKey, slug);
  const read = await readRaw(key);
  if (read.status === 'unconfigured') return { status: 'not_found' };
  if (read.status === 'unavailable') {
    return { status: 'unavailable', reason: read.reason };
  }
  if (!read.raw) return { status: 'not_found' };

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(read.raw);
  } catch {
    logger.warn('insights.archive_invalid_json', { key });
    return { status: 'invalid', reason: 'invalid_json' };
  }
  const record = parseInsightArchiveRecord(parsedJson);
  if (!record) {
    logger.warn('insights.archive_invalid_record', { key });
    return { status: 'invalid', reason: 'invalid_record' };
  }
  if (
    record.cityId !== cityId ||
    record.monthKey !== monthKey ||
    record.slug !== slug
  ) {
    logger.warn('insights.archive_identity_mismatch', { key });
    return { status: 'invalid', reason: 'identity_mismatch' };
  }
  if (record.status === 'retired') {
    return {
      status: 'retired',
      retiredAt: record.retiredAt ?? record.updatedAt,
      reason: record.retirementReason,
    };
  }

  const latest = record.versions[record.versions.length - 1];
  if (!latest) return { status: 'invalid', reason: 'missing_snapshot' };
  if (
    latest.insight.cityId !== cityId ||
    latest.insight.slug !== slug ||
    latest.insight.status !== 'published'
  ) {
    logger.warn('insights.archive_snapshot_mismatch', { key });
    return { status: 'invalid', reason: 'snapshot_identity_mismatch' };
  }

  const config = options.config ?? parseInsightsConfig();
  if (!isInsightTypeEnabled(latest.insight.type, config)) {
    return { status: 'disabled', type: latest.insight.type };
  }

  return {
    status: 'found',
    insight: latest.insight,
    record,
    version: latest.version,
  };
}

export type RetiredInsightSlugsLookup =
  | { status: 'ok'; slugs: string[] }
  | { status: 'unavailable'; reason: string };

/**
 * Lista los slugs retirados de un mes según el índice del archivo. Se usa en
 * los lectores públicos para ocultar retiradas sin esperar a que caduque la
 * caché del catálogo.
 */
export async function getRetiredInsightSlugs(options: {
  cityId?: string;
  monthKey: string;
}): Promise<RetiredInsightSlugsLookup> {
  const cityId = resolveCityId(options.cityId);
  const { monthKey } = options;
  if (!assertCityId(cityId) || !isValidMonthKey(monthKey)) {
    return { status: 'ok', slugs: [] };
  }
  const read = await readRaw(insightsArchiveIndexKey(cityId, monthKey));
  if (read.status === 'unconfigured') return { status: 'ok', slugs: [] };
  if (read.status === 'unavailable') {
    return { status: 'unavailable', reason: read.reason };
  }
  if (!read.raw) return { status: 'ok', slugs: [] };
  try {
    const index = parseArchiveIndex(JSON.parse(read.raw));
    if (!index || index.cityId !== cityId || index.monthKey !== monthKey) {
      return { status: 'ok', slugs: [] };
    }
    const retired = new Set(
      index.entries.filter((entry) => entry.status === 'retired').map((entry) => entry.slug)
    );
    // Verificar también los registros activos: si el índice quedó atrás tras una
    // retirada, el registro (fuente de verdad) sigue ocultando el slug al instante.
    const activeSlugs = index.entries
      .filter((entry) => entry.status === 'active')
      .map((entry) => entry.slug);
    if (activeSlugs.length > 0) {
      const acquired = await getRawClient();
      if (acquired.status === 'ok') {
        const mget = (
          acquired.client as unknown as {
            mGet?: (keys: string[]) => Promise<Array<string | null>>;
          }
        ).mGet;
        if (typeof mget === 'function') {
          try {
            const raws = await mget.call(
              acquired.client,
              activeSlugs.map((slug) => insightsArchiveKey(cityId, monthKey, slug))
            );
            raws.forEach((raw, position) => {
              if (!raw) return;
              try {
                const record = parseInsightArchiveRecord(JSON.parse(raw));
                if (
                  record &&
                  record.cityId === cityId &&
                  record.monthKey === monthKey &&
                  record.status === 'retired'
                ) {
                  retired.add(activeSlugs[position]!);
                }
              } catch {
                // Registro corrupto: no se interpreta como retirada.
              }
            });
          } catch {
            // Si mGet falla se mantiene la información del índice.
          }
        }
      }
    }
    return { status: 'ok', slugs: Array.from(retired) };
  } catch {
    const acquired = await getRawClient();
    if (acquired.status === 'ok') {
      const backup = await readArchiveIndexBackup(acquired.client, cityId, monthKey);
      if (backup) {
        return {
          status: 'ok',
          slugs: backup.entries
            .filter((entry) => entry.status === 'retired')
            .map((entry) => entry.slug),
        };
      }
    }
    return { status: 'ok', slugs: [] };
  }
}

export async function listArchivedInsights(
  options: ListArchivedInsightsOptions
): Promise<ListArchivedInsightsResult> {
  const cityId = resolveCityId(options.cityId);
  const { monthKey } = options;
  if (!assertCityId(cityId) || !isValidMonthKey(monthKey)) {
    return { status: 'invalid', reason: 'invalid_request' };
  }
  const key = insightsArchiveIndexKey(cityId, monthKey);
  const read = await readRaw(key);
  if (read.status === 'unconfigured') return { status: 'ok', insights: [], total: 0 };
  if (read.status === 'unavailable') {
    return { status: 'unavailable', reason: read.reason };
  }

  const nowIso = new Date().toISOString();
  let index: InsightArchiveIndex | null = null;
  if (read.raw) {
    try {
      const parsed = parseArchiveIndex(JSON.parse(read.raw));
      if (parsed && parsed.cityId === cityId && parsed.monthKey === monthKey) {
        index = parsed;
      }
    } catch {
      index = null;
    }
  }

  if (!index) {
    if (!read.raw) {
      // Índice ausente: solo se reconstruye si hay registros recuperables.
      const recovered = await recoverArchiveIndexFromRedis(
        cityId,
        monthKey,
        nowIso,
        INSIGHT_ARCHIVE_MAX_ENTRIES_PER_MONTH
      );
      if (!recovered || recovered.entries.length === 0) {
        return { status: 'ok', insights: [], total: 0 };
      }
      const repaired = await updateArchiveIndex(
        cityId,
        monthKey,
        nowIso,
        INSIGHT_ARCHIVE_MAX_ENTRIES_PER_MONTH,
        (entries) => {
          entries.clear();
          for (const entry of recovered.entries) entries.set(entry.slug, entry);
          return true;
        }
      );
      if (repaired.status !== 'ok') {
        return {
          status: 'unavailable',
          reason:
            repaired.status === 'unavailable' ? repaired.reason : 'redis_unconfigured',
        };
      }
      index = repaired.index;
    } else {
      const recovered = await recoverArchiveIndexFromRedis(
        cityId,
        monthKey,
        nowIso,
        INSIGHT_ARCHIVE_MAX_ENTRIES_PER_MONTH
      );
      if (!recovered) {
        return {
          status: 'invalid',
          reason: read.raw ? 'invalid_index_json' : 'invalid_index',
        };
      }
      const repaired = await updateArchiveIndex(
        cityId,
        monthKey,
        nowIso,
        INSIGHT_ARCHIVE_MAX_ENTRIES_PER_MONTH,
        (entries) => {
          entries.clear();
          for (const entry of recovered.entries) entries.set(entry.slug, entry);
          return true;
        }
      );
      if (repaired.status !== 'ok') {
        return {
          status: 'unavailable',
          reason:
            repaired.status === 'unavailable' ? repaired.reason : 'redis_unconfigured',
        };
      }
      index = repaired.index;
    }
  }

  const config = options.config ?? parseInsightsConfig();
  const insights: Insight[] = [];
  const pendingIndexChanges = new Map<string, InsightArchiveIndexEntry | null>();
  for (const entry of index.entries) {
    if (entry.status !== 'active') continue;
    const lookup = await getArchivedInsight({
      cityId,
      monthKey,
      slug: entry.slug,
      config,
    });
    if (lookup.status === 'unavailable') {
      return { status: 'unavailable', reason: lookup.reason };
    }
    if (lookup.status === 'found') {
      insights.push(lookup.insight);
      const desired: InsightArchiveIndexEntry = {
        slug: entry.slug,
        type: lookup.insight.type,
        status: 'active',
        latestVersion: lookup.version,
        updatedAt: lookup.record.updatedAt,
      };
      if (!archiveIndexEntryMatches(entry, desired)) {
        pendingIndexChanges.set(entry.slug, desired);
      }
    } else if (lookup.status === 'retired') {
      pendingIndexChanges.set(entry.slug, {
        ...entry,
        status: 'retired',
        updatedAt: lookup.retiredAt,
      });
    } else if (lookup.status === 'not_found') {
      pendingIndexChanges.set(entry.slug, null);
    }
  }
  if (pendingIndexChanges.size > 0) {
    const repaired = await updateArchiveIndex(
      cityId,
      monthKey,
      nowIso,
      INSIGHT_ARCHIVE_MAX_ENTRIES_PER_MONTH,
      (entries) => {
        let changed = false;
        for (const [slug, desired] of pendingIndexChanges.entries()) {
          if (applyIndexEntryChange(entries, slug, desired, INSIGHT_ARCHIVE_MAX_ENTRIES_PER_MONTH)) {
            changed = true;
          }
        }
        return changed;
      }
    );
    if (repaired.status !== 'ok') {
      return {
        status: 'unavailable',
        reason: repaired.status === 'unavailable' ? repaired.reason : 'redis_unconfigured',
      };
    }
  }
  return { status: 'ok', insights, total: index.entries.length };
}

// ── Retirada explícita ─────────────────────────────────────────────────────

/**
 * Retira un slug del servicio público. La marca es persistente y bloquea que
 * una regeneración posterior lo vuelva a publicar en el archivo. Es idempotente.
 */
export async function retireArchivedInsight(
  options: RetireArchivedInsightOptions
): Promise<RetireArchivedInsightResult> {
  const cityId = resolveCityId(options.cityId);
  const { monthKey, slug } = options;
  if (!assertCityId(cityId) || !isValidMonthKey(monthKey) || !isValidSlug(slug)) {
    return { status: 'invalid', changed: false, reason: 'invalid_request' };
  }
  const rawReason =
    typeof options.reason === 'string' ? options.reason.trim() : '';
  if (rawReason.length > MAX_RETIREMENT_REASON_LENGTH) {
    return { status: 'invalid', changed: false, reason: 'reason_too_long' };
  }
  const reason = rawReason || null;
  const nowIso = options.nowIso ?? new Date().toISOString();

  const indexPath = insightsArchiveIndexKey(cityId, monthKey);
  const indexRead = await readRaw(indexPath);
  if (indexRead.status === 'unconfigured' || indexRead.status === 'unavailable') {
    return {
      status: 'unavailable',
      changed: false,
      reason: indexRead.status === 'unavailable' ? indexRead.reason : 'redis_unconfigured',
    };
  }
  let index: InsightArchiveIndex = emptyIndex(cityId, monthKey, nowIso);
  if (indexRead.raw) {
    try {
      const parsed = parseArchiveIndex(JSON.parse(indexRead.raw));
      if (parsed && parsed.cityId === cityId && parsed.monthKey === monthKey) {
        index = parsed;
      }
    } catch {
      index = emptyIndex(cityId, monthKey, nowIso);
    }
  }
  const observedEntries = new Map(index.entries.map((entry) => [entry.slug, entry]));

  const recordPath = insightsArchiveKey(cityId, monthKey, slug);
  const mutation = await mutateArchiveRecord<RetireRecordOutcome>(
    recordPath,
    { cityId, monthKey, slug },
    (existing) => {
      if (existing?.status === 'retired') {
        return {
          write: false as const,
          value: { status: 'already_retired' as const, record: existing },
        };
      }
      if (
        !existing &&
        !observedEntries.has(slug) &&
        observedEntries.size >= INSIGHT_ARCHIVE_MAX_ENTRIES_PER_MONTH
      ) {
        return {
          write: false as const,
          value: { status: 'capped' as const, reason: 'archive_capacity' },
        };
      }
      const nextRecord: InsightArchiveRecord = existing
        ? {
            ...existing,
            status: 'retired',
            updatedAt: nowIso,
            retiredAt: nowIso,
            retirementReason: reason,
          }
        : {
            schemaVersion: INSIGHTS_ARCHIVE_SCHEMA_VERSION,
            cityId,
            monthKey,
            slug,
            status: 'retired',
            createdAt: nowIso,
            updatedAt: nowIso,
            retiredAt: nowIso,
            retirementReason: reason,
            latestVersion: 0,
            versions: [],
          };
      return {
        write: true as const,
        record: nextRecord,
        value: { status: 'retired' as const, record: nextRecord },
      };
    }
  );

  if (mutation.status === 'unconfigured' || mutation.status === 'unavailable') {
    return {
      status: 'unavailable',
      changed: false,
      reason:
        mutation.status === 'unavailable' ? mutation.reason : 'redis_unconfigured',
    };
  }
  if (mutation.value.status === 'capped') {
    return { status: 'capped', changed: false, reason: 'archive_capacity' };
  }

  const record = mutation.value.record;
  const changed = mutation.value.status === 'retired';
  const latest = record.versions[record.versions.length - 1];
  const desiredEntry: InsightArchiveIndexEntry = {
    slug,
    type: latest?.insight.type ?? null,
    status: 'retired',
    latestVersion: record.latestVersion,
    updatedAt: record.updatedAt,
  };
  const indexUpdate = await updateArchiveIndex(
    cityId,
    monthKey,
    nowIso,
    INSIGHT_ARCHIVE_MAX_ENTRIES_PER_MONTH,
    (entries) =>
      applyIndexEntryChange(entries, slug, desiredEntry, INSIGHT_ARCHIVE_MAX_ENTRIES_PER_MONTH)
  );

  // La retirada debe ocultarse de inmediato aunque el índice haya quedado
  // desincronizado: se limpia cualquier copia cacheada del catálogo del mes.
  await scrubRetiredSlugFromCachedCatalogs(cityId, monthKey, slug);

  if (indexUpdate.status !== 'ok') {
    if (!changed) {
      return { status: 'already_retired', changed: false, record };
    }
    return {
      status: 'unavailable',
      changed: false,
      reason:
        indexUpdate.status === 'unavailable' ? indexUpdate.reason : 'redis_unconfigured',
    };
  }
  if (!changed) {
    return { status: 'already_retired', changed: false, record };
  }
  return { status: 'retired', changed: true, record };
}

/** Alias corto para operaciones editoriales. */
export const retireInsightFromArchive = retireArchivedInsight;
