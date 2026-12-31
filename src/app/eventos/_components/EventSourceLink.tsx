'use client';

import { TrackedLink } from '@/app/_components/TrackedLink';
import type { CityEventSource } from '@/lib/city-events';

export function EventSourceLink({
  source,
  sourceKey,
  surface,
}: {
  source: CityEventSource;
  sourceKey: string;
  surface: 'events_year' | 'event_detail';
}) {
  return (
    <TrackedLink
      className="ui-source-url text-sm font-semibold text-[var(--primary)] underline"
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
      ctaEvent={{
        source: surface,
        ctaId: 'open_source',
        destination: 'source',
        module: sourceKey,
        isExternal: true,
        sourceRole: surface === 'events_year' ? 'hub' : 'detail',
        destinationRole: 'utility',
        transitionKind: 'external',
      }}
    >
      {source.label}
    </TrackedLink>
  );
}
