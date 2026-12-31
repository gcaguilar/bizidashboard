'use client';

import { useT } from '@/lib/i18n/use-locale';
import { getStationsDirectoryCopy } from './stations-directory-copy';

export function StationsSkeleton() {
  const { locale } = useT();
  const copy = getStationsDirectoryCopy(locale);

  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-live="polite">
      <p className="text-center text-sm text-[var(--muted)]">{copy.loading}</p>
      <div className="ui-section-card gap-4" aria-hidden="true">
        <div className="flex flex-wrap gap-2">
          <div className="h-10 w-44 animate-pulse rounded-full bg-[var(--border)]" />
          <div className="h-10 w-24 animate-pulse rounded-full bg-[var(--border)]" />
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="h-11 animate-pulse rounded-lg bg-[var(--border)]" />
          <div className="h-11 animate-pulse rounded-lg bg-[var(--border)]" />
          <div className="h-11 animate-pulse rounded-lg bg-[var(--border)]" />
        </div>
        <div className="flex flex-wrap gap-2">
          {Object.values(copy.filterLabels).map((label) => (
            <div key={label} className="h-10 w-24 animate-pulse rounded-lg bg-[var(--border)]" />
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-hidden="true">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="ui-surface-block animate-pulse space-y-3 p-4">
            <div className="h-4 w-3/4 rounded bg-[var(--border)]" />
            <div className="flex gap-2">
              <div className="h-3 w-16 rounded bg-[var(--border)]" />
              <div className="h-3 w-16 rounded bg-[var(--border)]" />
            </div>
            <div className="h-2 w-full rounded bg-[var(--border)]" />
            <div className="h-5 w-20 rounded-full bg-[var(--border)]" />
          </div>
        ))}
      </div>
    </div>
  );
}
