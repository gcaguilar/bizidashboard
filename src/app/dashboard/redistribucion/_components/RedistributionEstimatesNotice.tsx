'use client';

import { useT } from '@/lib/i18n/use-locale';
import { getDashboardRedistributionCopy } from './dashboard-redistribution-copy';

type Props = {
  variant?: 'full' | 'compact';
  className?: string;
};

export function RedistributionEstimatesNotice({ variant = 'full', className = '' }: Props) {
  const { locale } = useT();
  const copy = getDashboardRedistributionCopy(locale).estimates;
  const isCompact = variant === 'compact';

  return (
    <aside
      data-redistribution-estimates={variant}
      className={`rounded-xl border border-[var(--warning)]/35 bg-[var(--warning)]/8 px-4 py-3 text-[var(--foreground)] ${className}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="ui-chip border-[var(--warning)]/40 bg-[var(--warning)]/15 text-[var(--foreground)]">
          {copy.badge}
        </span>
        <h2 className="text-sm font-black text-[var(--foreground)]">
          {isCompact ? copy.compactTitle : copy.title}
        </h2>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
        {isCompact ? copy.compactBody : copy.body}
      </p>
      {!isCompact ? (
        <ul className="mt-2 grid gap-1 text-xs text-[var(--muted)] sm:grid-cols-2">
          {copy.points.map((point) => (
            <li key={point} className="flex gap-1.5">
              <span aria-hidden="true" className="shrink-0 text-[var(--warning)]">
                ›
              </span>
              <span>{point}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </aside>
  );
}
