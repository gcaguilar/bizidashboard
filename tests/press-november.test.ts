import { expect, it } from 'vitest';
import {
  coherentMonthRows,
  normalizeDailyRows,
} from '@/lib/insights/rules/context';
import { detectWeekdayAnomalies } from '@/lib/insights/rules/shared';
import { dayKeyInTimeZone } from '@/lib/insights/math';

it('reproduces both published November Monday medians and retains the hourly scale', () => {
  const hours = [30794, 36995, 41874, 40867, 40528].map((demandScore, n) => ({
    day: '2026-11-' + String(2 + 7 * n).padStart(2, '0'),
    demandScore,
    sampleCount: [198720, 198720, 197892, 198444, 198444][n]!,
  }));
  // Values from the public discovery chart. Higher counts are simulated only
  // to reproduce the old choice of source for the three affected Mondays.
  const competing = hours
    .slice(2)
    .map((row, n) => ({
      ...row,
      demandScore: [8220, 8112, 7875][n]!,
      sampleCount: row.sampleCount + 1,
    }));
  const anomaly = (rows: typeof hours) =>
    detectWeekdayAnomalies(rows).find((a) => a.day === '2026-11-02');
  expect(anomaly(normalizeDailyRows([...hours, ...competing]))).toMatchObject({
    baseline: 8220,
    direction: 'up',
  });
  expect(anomaly(coherentMonthRows(hours, competing))).toMatchObject({
    baseline: 40528,
    direction: 'down',
  });
  expect(coherentMonthRows(hours.slice(1), competing)).toHaveLength(4);
});

it('keeps both occurrences of the October clock change on the same local date', () => {
  for (const utc of ['2026-10-25T00:30:00Z', '2026-10-25T01:30:00Z'])
    expect(dayKeyInTimeZone(utc, 'Europe/Madrid')).toBe('2026-10-25');
});
