import type React from 'react';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import { formatDateLabel } from '@/lib/format';
import { appRoutes, toAbsoluteRouteUrl } from '@/lib/routes';
import { buildItemListStructuredData, toJsonLdScript } from '@/lib/structured-data';
import { getBrandName, getSiteUrl } from '@/lib/site';
import { PageShell } from '@/components/layout/page-shell';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { EmptyStateCard } from '@/components/ui/empty-state-card';
import { InteriorHeader, RelatedContent } from '@/components/layout/interior';
import {
  getSeoPageConfig,
  PRIMARY_SEO_PAGE_SLUGS,
  type SeoPageConfig,
  type SeoPageSlug,
} from '@/lib/seo-pages';

type SeoStat = {
  label: string;
  value: string;
  detail: string;
};

type SeoItem = {
  title: string;
  detail: string;
  href?: string;
  badge?: string;
};

export type SeoLandingContent = {
  generatedAt: string;
  summary: string;
  stats: SeoStat[];
  sectionTitle: string;
  sectionItems: SeoItem[];
  emptyReason?: string;
};

function buildSeoFaqItems(config: SeoPageConfig) {
  return [
      {
        name: `¿Qué puedo consultar en ${config.title}?`,
        answer: config.description,
      },
      {
        name: '¿Cuándo se actualiza esta información?',
        answer: `${config.cadenceLabel}. La fecha de la página indica cuándo se actualizaron estos datos por última vez.`,
      },
      {
        name: '¿Dónde puedo ver más detalle?',
        answer: `Desde aquí puedes abrir ${config.primaryCta.label.toLowerCase()} y seguir explorando los datos actualizados.`,
      },
  ];
}

function buildSeoFaqStructuredData(config: SeoPageConfig) {
  return {
    '@type': 'FAQPage',
    mainEntity: buildSeoFaqItems(config).map((item) => ({
      '@type': 'Question',
      name: item.name,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

function resolveSeoLandingDestinationRole(href: string): 'dashboard' | 'hub' | 'utility' {
  if (href.startsWith('/dashboard')) {
    return 'dashboard';
  }
  if (
    href === appRoutes.developers() ||
    href === appRoutes.methodology() ||
    href === appRoutes.status()
  ) {
    return 'utility';
  }
  return 'hub';
}

function resolveSeoLandingDestination(href: string): string {
  if (href.startsWith('/dashboard')) {
    return 'dashboard_view';
  }
  if (href.startsWith('/estaciones/')) {
    return 'station_detail';
  }
  if (href.startsWith('/barrios/')) {
    return 'district_detail';
  }
  if (href.startsWith('/informes/')) {
    return 'monthly_report';
  }
  return href === appRoutes.reports() ? 'report_archive' : 'seo_or_hub';
}

function resolveSeoLandingTransitionKind(href: string): 'to_dashboard' | 'within_public' {
  return href.startsWith('/dashboard') ? 'to_dashboard' : 'within_public';
}

type SeoLandingPageProps = {
  slug: SeoPageSlug;
  config: SeoPageConfig;
  content: SeoLandingContent;
  indexability: { canonicalPath?: string };
  navOverride?: React.ReactNode;
};

export function SeoLandingPageComponent({ slug, config, content, indexability, navOverride }: SeoLandingPageProps) {
  const siteUrl = getSiteUrl();
  const canonicalPath = indexability.canonicalPath;
  const breadcrumbs = createRootBreadcrumbs({
    label: config.title,
    href: canonicalPath ?? null,
  });
  const relatedLinks = PRIMARY_SEO_PAGE_SLUGS.filter((pageSlug) => pageSlug !== slug)
    .slice(0, 4)
    .map((pageSlug) => getSeoPageConfig(pageSlug))
    .map((page) => ({
      href: appRoutes.seoPage(page.slug),
      label: page.title,
      description: page.description,
    }));
  const faqItems = buildSeoFaqItems(config);
  const itemListEntries = content.sectionItems
    .filter((item): item is SeoItem & { href: string } => typeof item.href === 'string')
    .map((item) => ({
      name: item.title,
      url: toAbsoluteRouteUrl(item.href),
    }));
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs),
      {
        '@type': 'CollectionPage',
        name: config.title,
        description: config.description,
        inLanguage: 'es',
        url: toAbsoluteRouteUrl(canonicalPath ?? ''),
        dateModified: content.generatedAt,
        publisher: {
          '@type': 'Organization',
          name: getBrandName(),
          url: siteUrl,
        },
      },
      ...(itemListEntries.length > 0
        ? [buildItemListStructuredData(content.sectionTitle, itemListEntries)]
        : []),
      buildSeoFaqStructuredData(config),
    ],
  };

  return (
    <PageShell>
      <PublicPageViewTracker pageType="seo_hub" template="seo_landing" pageSlug={slug} />

      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }}
      />
      {navOverride ?? null}

      <InteriorHeader
        breadcrumbs={breadcrumbs.map((item) => ({
          label: item.label,
          href: item.href ?? undefined,
        }))}
        title={config.title}
        description={content.summary}
        meta={
          <>
            <span className="ui-chip">{config.heroKicker}</span>
            <span className="ui-chip">{config.cadenceLabel}</span>
            <span className="ui-chip">Actualizado {formatDateLabel(content.generatedAt)}</span>
          </>
        }
        actions={
          <>
            <TrackedLink
              href={config.primaryCta.href}
              ctaEvent={{
                source: 'seo_landing_hero',
                ctaId: 'seo_primary',
                destination: config.primaryCta.destination,
                sourceRole: config.pageRole === 'HUB' ? 'hub' : 'entry_seo',
                destinationRole: config.primaryCta.destination.startsWith('dashboard_') ? 'dashboard' : 'hub',
                transitionKind: config.primaryCta.destination.startsWith('dashboard_') ? 'to_dashboard' : 'within_public',
              }}
              className="ui-primary-button"
            >
              {config.primaryCta.label}
            </TrackedLink>
            <TrackedLink
              href={appRoutes.reports()}
              ctaEvent={{
                source: 'seo_landing_hero',
                ctaId: 'report_open',
                destination: 'report_archive',
                entityType: 'report',
                sourceRole: config.pageRole === 'HUB' ? 'hub' : 'entry_seo',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
              className="ui-inline-action"
            >
              Ver informes mensuales
            </TrackedLink>
          </>
        }
      />

      {content.emptyReason ? (
        <Alert variant="warning">
          <AlertTitle>Datos parciales</AlertTitle>
          <AlertDescription>{content.emptyReason}</AlertDescription>
        </Alert>
      ) : null}

      <section className="grid gap-4 md:grid-cols-3">
        {content.stats.map((stat) => (
          <article key={stat.label} className="ui-metric-card">
            <p className="stat-label">{stat.label}</p>
            <p className="stat-value">{stat.value}</p>
            <p className="text-xs text-[var(--muted)]">{stat.detail}</p>
          </article>
        ))}
      </section>

      <section className="ui-section-card">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-[var(--foreground)]">
              {content.sectionTitle}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Consulta los datos destacados y abre cada ficha para ver más detalle.
            </p>
          </div>
        </div>

        {content.sectionItems.length > 0 ? (
          <div className="mt-2 grid gap-3 md:grid-cols-2">
            {content.sectionItems.map((item) => {
              const body = (
                <>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--foreground)]">
                      {item.title}
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--muted)]">{item.detail}</p>
                  </div>
                  {item.badge ? (
                    <Badge className="px-3 py-1 text-xs font-bold normal-case tracking-normal">
                      {item.badge}
                    </Badge>
                  ) : null}
                </>
              );

              if (!item.href) {
                return (
                  <Card
                    key={`${item.title}-${item.badge ?? 'static'}`}
                    variant="stat"
                    className="flex-row items-center justify-between gap-3 px-4 py-3"
                  >
                    {body}
                  </Card>
                );
              }

              return (
                <TrackedLink
                  key={`${item.title}-${item.href}`}
                  href={item.href}
                  navigationEvent={{
                    source: 'seo_landing_items',
                    destination: resolveSeoLandingDestination(item.href),
                    sourceRole: config.pageRole === 'HUB' ? 'hub' : 'entry_seo',
                    destinationRole: resolveSeoLandingDestinationRole(item.href),
                    transitionKind: resolveSeoLandingTransitionKind(item.href),
                  }}
                  className="ui-surface-block ui-surface-block-interactive group block"
                >
                  <div className="flex items-center justify-between gap-3">
                    {body}
                  </div>
                </TrackedLink>
              );
            })}
          </div>
        ) : (
          <EmptyStateCard
            title="Sin datos suficientes"
            description="Añadiremos este contenido cuando haya suficientes datos para mostrarlo con confianza."
          />
        )}
      </section>

      <section className="ui-section-card" aria-labelledby="faq-title">
        <h2 id="faq-title" className="text-xl font-black text-[var(--foreground)]">Preguntas frecuentes</h2>
        <div className="mt-3 space-y-4">
          {faqItems.map((item) => (
            <article key={item.name}>
              <h3 className="text-sm font-semibold text-[var(--foreground)]">{item.name}</h3>
              <p className="mt-1 text-sm text-[var(--muted)]">{item.answer}</p>
            </article>
          ))}
        </div>
      </section>

      <RelatedContent title="Rutas relacionadas" links={relatedLinks} />
    </PageShell>
  );
}
