import { TrackedLink } from '@/app/_components/TrackedLink';
import { getHomeFaqItems } from '@/lib/home-faq';
import { useT } from '@/lib/i18n/use-locale';

export function HomeFAQ() {
  const { locale, t } = useT();
  const items = getHomeFaqItems(locale);

  return (
    <section className="ui-section-card" aria-labelledby="home-faq-title">
      <h2 id="home-faq-title" className="text-xl font-black text-[var(--foreground)]">
        {t('home.faq.title')}
      </h2>
      <div className="mt-3 space-y-3">
        {items.map((item) => (
          <details key={item.id} className="ui-surface-block">
            <summary className="cursor-pointer text-sm font-semibold text-[var(--foreground)]">
              {item.question}
            </summary>
            <div className="mt-2 space-y-2">
              <p className="text-sm leading-6 text-[var(--muted)]">{item.answer}</p>
              <TrackedLink
                href={item.href}
                ctaEvent={{
                  source: 'home_faq',
                  ctaId: item.ctaId,
                  destination: item.destination,
                  sourceRole: 'home',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
                className="ui-inline-action"
              >
                {item.linkLabel}
              </TrackedLink>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
