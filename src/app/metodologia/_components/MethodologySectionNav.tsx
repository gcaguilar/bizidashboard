import type { Locale } from '@/lib/i18n/locales';
import { getMethodologyCopy, METHODOLOGY_ANCHORS } from './methodology-copy';

export function MethodologySectionNav({ locale }: { locale: Locale }) {
  const copy = getMethodologyCopy(locale);
  const items = [
    { id: METHODOLOGY_ANCHORS.kinds, label: copy.nav.kinds },
    { id: METHODOLOGY_ANCHORS.source, label: copy.nav.source },
    { id: METHODOLOGY_ANCHORS.coverage, label: copy.nav.coverage },
    { id: METHODOLOGY_ANCHORS.vocabulary, label: copy.nav.vocabulary },
    { id: METHODOLOGY_ANCHORS.metrics, label: copy.nav.metrics },
    { id: METHODOLOGY_ANCHORS.faq, label: copy.nav.faq },
  ];

  return (
    <nav aria-label={copy.navLabel} className="ui-section-card">
      <p className="stat-label">{copy.navLabel}</p>
      <ul className="flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className="inline-flex min-h-11 items-center rounded-full border border-[var(--border)] bg-[var(--secondary)] px-3 text-xs font-semibold text-[var(--foreground)] transition hover:border-[var(--primary)] hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
