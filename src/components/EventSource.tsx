import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { translateEvent } from '@/lib/i18n/events';
import type { Period } from '@/lib/press';

export function EventSource({
  event,
  locale = DEFAULT_LOCALE,
}: {
  event: Period;
  locale?: Locale;
}) {
  if (!event.url) return <span>{event.source}</span>;
  return (
    <span>
      <a className="underline" href={event.url} target="_blank" rel="noopener noreferrer">
        {event.endUrl ? translateEvent(locale, 'event.source.ayuntamientoPregon') : event.source}
      </a>
      {event.endUrl && (
        <>
          {' '}
          ·{' '}
          <a className="underline" href={event.endUrl} target="_blank" rel="noopener noreferrer">
            {translateEvent(locale, 'event.source.closing')}
          </a>
        </>
      )}
    </span>
  );
}
