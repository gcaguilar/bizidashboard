import { TrackedLink } from '@/app/_components/TrackedLink';
import { formatInteger, formatPercent } from '@/lib/format';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { createReportTranslator } from '@/lib/i18n/reports';
import { appRoutes } from '@/lib/routes';
import type { MonthlyReport } from '@/lib/monthly-report';

type ReportProblemsProps = {
  report: MonthlyReport;
  locale?: Locale;
  id?: string;
};

function minutesLabel(minutes: number): string {
  if (minutes < 60) {
    return `${Math.round(minutes)} min`;
  }

  const hours = minutes / 60;
  return `${hours.toFixed(1)} h`;
}

export function ReportProblems({ report, locale = DEFAULT_LOCALE, id = 'problemas' }: ReportProblemsProps) {
  const { worstFriction, worstMorning, longestEpisodes } = report.problemSpots;
  const t = createReportTranslator(locale);

  return (
    <section id={id} className="grid scroll-mt-24 gap-4 xl:grid-cols-3">
      <article className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">{t('report.problems.friction.title')}</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {t('report.problems.friction.intro')}
        </p>
        {worstFriction.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--muted)]">{t('report.problems.friction.empty')}</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {worstFriction.map((spot, index) => (
              <li key={spot.stationId} className="rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--danger)]/15 text-[11px] font-bold text-[var(--danger)]">
                      {index + 1}
                    </span>
                    <TrackedLink
                      href={appRoutes.dashboardStation(spot.stationId)}
                      className="truncate text-sm font-semibold text-[var(--foreground)] hover:underline"
                    >
                      {spot.stationName}
                    </TrackedLink>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-[var(--foreground)]">
                    {formatInteger(spot.frictionHours, locale)} h
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--muted)]">
                  {spot.district ? `${spot.district} · ` : ''}
                  {t('report.problems.friction.item', {
                    empty: spot.emptyHours,
                    full: spot.fullHours,
                    rate: formatPercent(spot.frictionRate),
                  })}
                </p>
              </li>
            ))}
          </ul>
        )}
      </article>

      <article className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">{t('report.problems.morning.title')}</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {t('report.problems.morning.intro')}
        </p>
        {worstMorning.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--muted)]">{t('report.problems.morning.empty')}</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {worstMorning.map((spot, index) => (
              <li key={spot.stationId} className="rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--warning)]/15 text-[11px] font-bold text-[var(--warning)]">
                      {index + 1}
                    </span>
                    <TrackedLink
                      href={appRoutes.dashboardStation(spot.stationId)}
                      className="truncate text-sm font-semibold text-[var(--foreground)] hover:underline"
                    >
                      {spot.stationName}
                    </TrackedLink>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-[var(--foreground)]">
                    {formatPercent(spot.morningFrictionRate)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--muted)]">
                  {spot.district ? `${spot.district} · ` : ''}
                  {t('report.problems.morning.item', {
                    empty: formatPercent(spot.morningEmptyRate),
                    full: formatPercent(spot.morningFullRate),
                    hours: spot.morningHours,
                  })}
                </p>
              </li>
            ))}
          </ul>
        )}
      </article>

      <article className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">{t('report.problems.episodes.title')}</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {t('report.problems.episodes.intro')}
        </p>
        {longestEpisodes.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--muted)]">{t('report.problems.episodes.empty')}</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {longestEpisodes.map((spot, index) => (
              <li key={spot.stationId} className="rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--foreground)]/8 text-[11px] font-bold text-[var(--foreground)]">
                      {index + 1}
                    </span>
                    <TrackedLink
                      href={appRoutes.dashboardStation(spot.stationId)}
                      className="truncate text-sm font-semibold text-[var(--foreground)] hover:underline"
                    >
                      {spot.stationName}
                    </TrackedLink>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-[var(--foreground)]">
                    {minutesLabel(Math.max(spot.maxEmptyEpisodeMinutes, spot.maxFullEpisodeMinutes))}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--muted)]">
                  {spot.district ? `${spot.district} · ` : ''}
                  {t('report.problems.episodes.item', {
                    empty: minutesLabel(spot.maxEmptyEpisodeMinutes),
                    full: minutesLabel(spot.maxFullEpisodeMinutes),
                    count: spot.episodeCount,
                  })}
                </p>
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  );
}
