import { buildCtaClickEvent, trackEvent } from '@/lib/analytics';

export function pressAction(ctaId: string) {
  const routeKey = ctaId.startsWith('archive_') ? 'archivo' : 'prensa';
  trackEvent(
    buildCtaClickEvent({
      surface: 'public',
      routeKey,
      source: routeKey,
      ctaId,
    }),
  );
}
