import { TrackedLink } from '@/app/_components/TrackedLink';
import { translateHomeSection, type HomeSectionsMessageKey } from '@/lib/i18n/home-sections';
import { useT } from '@/lib/i18n/use-locale';
import { appRoutes } from '@/lib/routes';

type OpenDataLink = {
  label: HomeSectionsMessageKey;
  href: string;
  ctaId: string;
  destination: string;
};

const OPEN_DATA_LINKS: OpenDataLink[] = [
  {
    label: 'home.openData.link.api',
    href: appRoutes.developers(),
    ctaId: 'open_data_api',
    destination: 'developers',
  },
  {
    label: 'home.openData.link.methodology',
    href: appRoutes.methodology(),
    ctaId: 'open_data_methodology',
    destination: 'methodology',
  },
  {
    label: 'home.openData.link.press',
    href: appRoutes.prensa(),
    ctaId: 'open_data_press',
    destination: 'prensa',
  },
];

export function OpenDataSection() {
  const { locale } = useT();

  return (
    <section className="ui-section-card" aria-labelledby="home-open-data-title">
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
        {translateHomeSection(locale, 'home.openData.title')}
      </p>
      <h2 id="home-open-data-title" className="mt-2 text-xl font-black text-[var(--foreground)]">
        {translateHomeSection(locale, 'home.openData.title')}
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--muted)]">
        {translateHomeSection(locale, 'home.openData.description')}
      </p>
      <ul className="mt-4 grid gap-2 sm:grid-cols-3">
        {OPEN_DATA_LINKS.map((link) => (
          <li key={link.ctaId}>
            <TrackedLink
              href={link.href}
              ctaEvent={{
                source: 'home_open_data',
                ctaId: link.ctaId,
                destination: link.destination,
                sourceRole: 'home',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
              className="group inline-flex items-center gap-2 text-sm font-semibold text-[var(--foreground)] transition-colors hover:text-[var(--primary)]"
            >
              <span>{translateHomeSection(locale, link.label)}</span>
              <span
                aria-hidden="true"
                className="transition-transform group-hover:translate-x-0.5"
              >
                →
              </span>
            </TrackedLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
