import { TrackedLink } from '@/app/_components/TrackedLink';
import { formatPercent } from '@/lib/format';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import {
  createReportTranslator,
  localizeReportEventCategory,
  localizeReportEventLabel,
} from '@/lib/i18n/reports';
import type { Period } from '@/lib/press';
import { appRoutes } from '@/lib/routes';
import { ReportEventSource } from '@/app/informes/_components/ReportEventSource';

export type ReportEvent = Period & {
  days: number;
  occupancy: number | null;
  cityEventPath?: string | null;
};

type ReportEventsProps = {
  events: ReportEvent[];
  unavailable: string[];
  locale?: Locale;
  id?: string;
};

export function ReportEvents({
  events,
  unavailable,
  locale = DEFAULT_LOCALE,
  id = 'eventos',
}: ReportEventsProps) {
  const t = createReportTranslator(locale);
  const hasContent = events.length > 0 || unavailable.length > 0;
  if (!hasContent) {
    return (
      <section id={id} className="ui-section-card scroll-mt-24">
        <h2 className="text-xl font-black text-[var(--foreground)]">
          {t('report.month.events.title', { count: 0 })}
        </h2>
        <p className="mt-2 text-sm text-[var(--muted)]">{t('report.month.events.noEvents')}</p>
      </section>
    );
  }

  return (
    <section id={id} className="ui-section-card scroll-mt-24" aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className="text-xl font-black text-[var(--foreground)]">
        {t('report.month.events.title', { count: events.length })}
      </h2>
      {unavailable.length > 0 ? (
        <p role="status" className="mt-2 text-xs font-semibold text-[var(--warning)]">
          {t('report.month.events.sources', { sources: unavailable.join(' · ') })}
        </p>
      ) : null}
      <p className="mt-1 text-sm text-[var(--muted)]">{t('report.month.events.intro')}</p>
      <ul className="mt-3 divide-y divide-[var(--border)] text-sm">
        {events.map((event, index) => (
          <li key={`${event.from}-${event.label}-${index}`} className="flex flex-wrap justify-between gap-2 py-3">
            <div>
              <TrackedLink
                className="font-bold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                href={`${appRoutes.prensa()}?fecha=${encodeURIComponent(event.from)}`}
              >
                {event.from}
                {event.to !== event.from && ` → ${event.to}`} ·{' '}
                {localizeReportEventCategory(event.category, locale)} ·{' '}
                {localizeReportEventLabel(event.label, locale)}
              </TrackedLink>
              {event.cityEventPath ? (
                <>
                  {' '}
                  <TrackedLink
                    className="text-xs underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                    href={event.cityEventPath}
                  >
                    {t('report.month.events.cityEventLink')}
                  </TrackedLink>
                </>
              ) : null}
              <div className="text-[var(--muted)]">
                <ReportEventSource event={event} locale={locale} />
              </div>
            </div>
            <span>
              {event.occupancy === null
                ? t('report.month.events.noSamples')
                : t(
                    event.days === 1
                      ? 'report.month.events.occupancyOne'
                      : 'report.month.events.occupancyOther',
                    {
                      occupancy: formatPercent(event.occupancy),
                      days: event.days,
                    },
                  )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
