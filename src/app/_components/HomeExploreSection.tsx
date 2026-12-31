import { appRoutes } from '@/lib/routes';
import { isGrowthCity } from '@/lib/growth-city';
import { TrackedLink } from '@/app/_components/TrackedLink';
import type { MessageKey } from '@/lib/i18n/messages';
import { useT } from '@/lib/i18n/use-locale';
import { translateHomeSection, type HomeSectionsMessageKey } from '@/lib/i18n/home-sections';

type PrimaryExploreAccess = {
  icon: string;
  title: HomeSectionsMessageKey;
  description: HomeSectionsMessageKey;
  href: string;
  ctaId: string;
  destination: string;
};

type ExploreLink = {
  label: MessageKey;
  href: string;
  ctaId: string;
  growthCityOnly?: boolean;
};

type ExploreCard = {
  icon: string;
  title: MessageKey;
  description: MessageKey;
  links: ExploreLink[];
};

const primaryAccesses: PrimaryExploreAccess[] = [
  {
    icon: '🏙️',
    title: 'home.explore.primary.barrios.title',
    description: 'home.explore.primary.barrios.description',
    href: appRoutes.statsBarrios(),
    ctaId: 'explore_barrios',
    destination: 'barrios',
  },
  {
    icon: '🚲',
    title: 'home.explore.primary.estaciones.title',
    description: 'home.explore.primary.estaciones.description',
    href: appRoutes.statsEstaciones(),
    ctaId: 'explore_estaciones',
    destination: 'estaciones',
  },
  {
    icon: '🕒',
    title: 'home.explore.primary.horarios.title',
    description: 'home.explore.primary.horarios.description',
    href: appRoutes.statsHorarios(),
    ctaId: 'explore_horarios',
    destination: 'horarios',
  },
  {
    icon: '📈',
    title: 'home.explore.primary.evolucion.title',
    description: 'home.explore.primary.evolucion.description',
    href: appRoutes.statsEvolucion(),
    ctaId: 'explore_evolucion',
    destination: 'evolucion',
  },
  {
    icon: '⚖️',
    title: 'home.explore.primary.comparar.title',
    description: 'home.explore.primary.comparar.description',
    href: appRoutes.compare(),
    ctaId: 'explore_compare',
    destination: 'compare',
  },
  {
    icon: '📊',
    title: 'home.explore.primary.informes.title',
    description: 'home.explore.primary.informes.description',
    href: appRoutes.reports(),
    ctaId: 'explore_reports',
    destination: 'reports',
  },
];

const secondaryCards: ExploreCard[] = [
  {
    icon: '⚠️',
    title: 'home.explore.diagnosis.title',
    description: 'home.explore.diagnosis.description',
    links: [
      { label: 'home.explore.diagnosis.link.network', href: appRoutes.dashboard(), ctaId: 'explore_network' },
      { label: 'home.explore.diagnosis.link.redistribucion', href: appRoutes.statsRedistribucion(), ctaId: 'explore_redistribucion' },
      { label: 'home.explore.diagnosis.link.status', href: appRoutes.status(), ctaId: 'explore_status' },
    ],
  },
  {
    icon: '🧭',
    title: 'home.explore.city.title',
    description: 'home.explore.city.description',
    links: [
      { label: 'home.explore.city.link.destinations', href: appRoutes.destinations(), ctaId: 'explore_destinations', growthCityOnly: true },
      { label: 'home.explore.city.link.events', href: appRoutes.events(), ctaId: 'explore_events', growthCityOnly: true },
      { label: 'home.explore.city.link.insights', href: appRoutes.insights(), ctaId: 'explore_insights' },
    ],
  },
  {
    icon: '💻',
    title: 'home.explore.developers.title',
    description: 'home.explore.developers.description',
    links: [
      { label: 'home.explore.developers.link.api', href: appRoutes.developers(), ctaId: 'explore_api' },
      { label: 'home.explore.developers.link.mcp', href: appRoutes.mcp(), ctaId: 'explore_mcp' },
      { label: 'home.explore.developers.link.methodology', href: appRoutes.methodology(), ctaId: 'explore_methodology' },
    ],
  },
];

export function HomeExploreSection() {
  const { t, locale } = useT();
  const growthCity = isGrowthCity();
  const visibleCards = secondaryCards
    .map((card) => ({
      ...card,
      links: card.links.filter((link) => growthCity || !link.growthCityOnly),
    }))
    .filter((card) => card.links.length > 0);

  return (
    <section className="ui-section-card">
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
        {t('home.explore.kicker')}
      </p>
      <div className="mt-3">
        <h2 className="text-xl font-black text-[var(--foreground)]">
          {t('home.explore.reports.title')}
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-[var(--muted)]">
          {t('home.explore.reports.description')}
        </p>
      </div>
      <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {primaryAccesses.map((access) => (
          <li key={access.ctaId}>
            <TrackedLink
              href={access.href}
              ctaEvent={{
                source: 'home_explore',
                ctaId: access.ctaId,
                destination: access.destination,
                sourceRole: 'home',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
              className="group flex h-full flex-col border-t border-[var(--border)] pt-3"
            >
              <h3 className="flex items-start gap-2 text-sm font-bold text-[var(--foreground)] transition-colors group-hover:text-[var(--primary)]">
                <span aria-hidden="true">{access.icon}</span>
                <span>{translateHomeSection(locale, access.title)}</span>
                <span
                  aria-hidden="true"
                  className="ml-auto transition-transform group-hover:translate-x-0.5"
                >
                  →
                </span>
              </h3>
              <span className="mt-1 block text-sm text-[var(--muted)]">
                {translateHomeSection(locale, access.description)}
              </span>
            </TrackedLink>
          </li>
        ))}
      </ul>

      <div className="mt-6 border-t border-[var(--border)] pt-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
          {translateHomeSection(locale, 'home.explore.secondary.kicker')}
        </p>
        <div className="mt-3 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleCards.map((card) => (
            <div key={card.title} className="border-t border-[var(--border)] pt-3">
              <h3 className="text-sm font-bold text-[var(--foreground)]">
                <span aria-hidden="true" className="mr-1.5">{card.icon}</span>
                {t(card.title)}
              </h3>
              <p className="mt-1 text-sm text-[var(--muted)]">{t(card.description)}</p>
              <ul className="mt-4 space-y-2">
                {card.links.map((link) => (
                  <li key={link.ctaId}>
                    <TrackedLink
                      href={link.href}
                      ctaEvent={{
                        source: 'home_explore',
                        ctaId: link.ctaId,
                        destination: link.ctaId.replace('explore_', ''),
                        sourceRole: 'home',
                        destinationRole: 'hub',
                        transitionKind: 'within_public',
                      }}
                      className="group"
                    >
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--foreground)] transition-colors group-hover:text-[var(--primary)]">
                        {t(link.label)}
                        <span
                          aria-hidden="true"
                          className="transition-transform group-hover:translate-x-0.5"
                        >
                          →
                        </span>
                      </span>
                    </TrackedLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
