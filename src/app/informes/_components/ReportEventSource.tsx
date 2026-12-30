import type { Period } from '@/lib/press';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { createReportTranslator } from '@/lib/i18n/reports';

export function ReportEventSource({
  event,
  locale = DEFAULT_LOCALE,
}: {
  event: Pick<Period, 'source' | 'url' | 'endUrl'>;
  locale?: Locale;
}) {
  const t = createReportTranslator(locale);

  if (!event.url) {
    return <span>{event.source}</span>;
  }

  return (
    <span>
      <a className="underline" href={event.url} target="_blank" rel="noopener noreferrer">
        {event.endUrl ? t('report.month.eventSource.mayorPregon') : event.source}
      </a>
      {event.endUrl && (
        <>
          {' '}
          ·{' '}
          <a className="underline" href={event.endUrl} target="_blank" rel="noopener noreferrer">
            {t('report.month.eventSource.close')}
          </a>
        </>
      )}
    </span>
  );
}
