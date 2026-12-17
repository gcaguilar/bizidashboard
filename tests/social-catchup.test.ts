import { describe, expect, it, vi } from 'vitest';

import type { SocialPostRecord, SocialSlot } from '@/lib/social/types';

import {
  runDueCatchupSlots,
  startCatchupSweep,
} from '@/jobs/social/catchup';

const TZ = 'Europe/Madrid';
const NOW = new Date('2026-10-27T08:45:00.000Z');

function record(status: SocialPostRecord['status']): SocialPostRecord {
  return {
    id: 1,
    dateKey: '2026-10-27',
    slot: 'morning',
    family: 'daily-story',
    status,
    caption: null,
    altText: null,
    assetUrls: [],
    bufferPostId: null,
    error: null,
    createdAt: '2026-10-27T07:00:00.000Z',
    updatedAt: '2026-10-27T08:00:00.000Z',
    publishedAt: null,
  };
}

describe('runDueCatchupSlots', () => {
  it('runs a due absent slot and skips slots that are not due yet', async () => {
    const execute = vi.fn(async () => {});
    const getBySlot = vi.fn(async () => null);

    const results = await runDueCatchupSlots({
      now: NOW,
      config: { timezone: TZ, catchupMinutes: 120 },
      state: { getBySlot },
      execute,
      slots: ['morning', 'midday'],
    });

    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledWith('morning', '2026-10-27');
    expect(results).toEqual([
      { slot: 'morning', dateKey: '2026-10-27', status: 'ran' },
      { slot: 'midday', dateKey: '2026-10-27', status: 'skipped' },
    ]);
  });

  it('does not execute a slot outside the catch-up window', async () => {
    const execute = vi.fn(async () => {});
    const getBySlot = vi.fn(async () => null);

    const results = await runDueCatchupSlots({
      now: new Date('2026-10-27T10:00:00.000Z'),
      config: { timezone: TZ, catchupMinutes: 120 },
      state: { getBySlot },
      execute,
      slots: ['morning'],
    });

    expect(execute).not.toHaveBeenCalled();
    expect(results).toEqual([
      { slot: 'morning', dateKey: '2026-10-27', status: 'skipped' },
    ]);
  });

  it('executes active records but never terminal or stale publishing records', async () => {
    for (const status of ['claimed', 'rendering', 'uploading'] as const) {
      const execute = vi.fn(async () => {});
      const results = await runDueCatchupSlots({
        now: NOW,
        config: { timezone: TZ, catchupMinutes: 120 },
        state: { getBySlot: vi.fn(async () => record(status)) },
        execute,
        slots: ['morning'],
      });

      expect(execute).toHaveBeenCalledTimes(1);
      expect(results[0]?.status).toBe('ran');
    }

    for (const status of ['sent', 'skipped', 'error', 'publishing'] as const) {
      const execute = vi.fn(async () => {});
      const results = await runDueCatchupSlots({
        now: NOW,
        config: { timezone: TZ, catchupMinutes: 120 },
        state: { getBySlot: vi.fn(async () => record(status)) },
        execute,
        slots: ['morning'],
      });

      expect(execute).not.toHaveBeenCalled();
      expect(results).toEqual([
        { slot: 'morning', dateKey: '2026-10-27', status: 'skipped' },
      ]);
    }
  });

  it('isolates execution failures and keeps the slot order deterministic', async () => {
    const getBySlot = vi.fn(async () => null);
    const execute = vi.fn(async (slot: SocialSlot) => {
      if (slot === 'morning') {
        throw new Error('boom');
      }
    });

    const results = await runDueCatchupSlots({
      now: new Date('2026-10-27T12:30:00.000Z'),
      config: { timezone: TZ, catchupMinutes: 300 },
      state: { getBySlot },
      execute,
      slots: ['morning', 'midday'],
    });

    expect(execute.mock.calls.map(([slot]) => slot)).toEqual([
      'morning',
      'midday',
    ]);
    expect(results).toEqual([
      { slot: 'morning', dateKey: '2026-10-27', status: 'failed' },
      { slot: 'midday', dateKey: '2026-10-27', status: 'ran' },
    ]);
  });

  it('isolates state read failures for one slot', async () => {
    const getBySlot = vi.fn(async (_dateKey: string, slot: SocialSlot) => {
      if (slot === 'morning') {
        throw new Error('sqlite busy');
      }
      return null;
    });
    const execute = vi.fn(async () => {});

    const results = await runDueCatchupSlots({
      now: new Date('2026-10-27T12:30:00.000Z'),
      config: { timezone: TZ, catchupMinutes: 300 },
      state: { getBySlot },
      execute,
      slots: ['morning', 'midday'],
    });

    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledWith('midday', '2026-10-27');
    expect(results).toEqual([
      { slot: 'morning', dateKey: '2026-10-27', status: 'failed' },
      { slot: 'midday', dateKey: '2026-10-27', status: 'ran' },
    ]);
  });
});

describe('startCatchupSweep', () => {
  it('runs periodically without overlapping and stops cleanly', async () => {
    vi.useFakeTimers();

    try {
      let finish: () => void = () => {};
      const run = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            finish = resolve;
          })
      );
      const sweep = startCatchupSweep({ intervalMs: 60_000, run });

      await vi.advanceTimersByTimeAsync(60_000);
      expect(run).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(60_000);
      expect(run).toHaveBeenCalledTimes(1);

      finish();
      await vi.advanceTimersByTimeAsync(0);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(run).toHaveBeenCalledTimes(2);

      sweep.stop();
      finish();
      await vi.advanceTimersByTimeAsync(120_000);
      expect(run).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('reports interval errors and keeps the interval alive', async () => {
    vi.useFakeTimers();

    try {
      const run = vi.fn(async () => {
        throw new Error('sweep failed');
      });
      const onError = vi.fn();
      const sweep = startCatchupSweep({ intervalMs: 60_000, run, onError });

      await vi.advanceTimersByTimeAsync(60_000);
      expect(run).toHaveBeenCalledTimes(1);
      expect(onError).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(60_000);
      expect(run).toHaveBeenCalledTimes(2);

      sweep.stop();
    } finally {
      vi.useRealTimers();
    }
  });
});
