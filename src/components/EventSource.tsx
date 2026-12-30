import type { Period } from '@/lib/press';

export function EventSource({ event }: { event: Period }) {
  if (!event.url) return <span>{event.source}</span>;
  return (
    <span>
      <a className="underline" href={event.url} target="_blank" rel="noopener noreferrer">
        {event.endUrl ? 'Ayuntamiento · pregón' : event.source}
      </a>
      {event.endUrl && (
        <>
          {' '}
          ·{' '}
          <a className="underline" href={event.endUrl} target="_blank" rel="noopener noreferrer">
            Cierre
          </a>
        </>
      )}
    </span>
  );
}
