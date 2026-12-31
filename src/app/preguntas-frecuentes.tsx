import { createFileRoute } from '@tanstack/react-router'
import { buildSeoHead } from '@/lib/seo-head'
import { PageShell } from '@/components/layout/page-shell'
import { TrackedLink } from '@/app/_components/TrackedLink'
import { appRoutes, toAbsoluteRouteUrl } from '@/lib/routes'
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs'
import { FAQ_ITEMS, FAQ_QUICK_LINKS } from '@/lib/faq-content'
import { getBrandName, getCityName, getSystemName } from '@/lib/site'
import { toJsonLdScript } from '@/lib/structured-data'
import { resolveRouteKeyFromPathname } from '@/lib/analytics/events'
import { InteriorHeader, RelatedContent } from '@/components/layout/interior'

export const Route = createFileRoute('/preguntas-frecuentes')({
  head: () =>
    buildSeoHead({
      title: `Preguntas frecuentes sobre ${getSystemName()} ${getCityName()} | ${getBrandName()}`,
      description:
        `Respuestas directas sobre ${getSystemName()} ${getCityName()}: cuántas estaciones hay, dónde encontrar bicis, cada cuánto se actualizan los datos, API y cómo citar ${getBrandName()}.`,
      path: appRoutes.faq(),
    }),
  component: PreguntasFrecuentesPage,
})

function PreguntasFrecuentesPage() {
  const breadcrumbs = createRootBreadcrumbs({
    label: 'Preguntas frecuentes',
    href: appRoutes.faq(),
  })
  const relatedLinks = [
    {
      href: appRoutes.about(),
      label: 'Sobre el proyecto',
      description: `Quién mantiene ${getBrandName()} y de dónde salen los datos.`,
    },
    {
      href: appRoutes.methodology(),
      label: 'Metodología',
      description: 'Cómo se calculan las métricas, la cobertura y los límites.',
    },
    {
      href: appRoutes.status(),
      label: 'Estado de los datos',
      description: 'Frescura, incidencias y versión de los datos.',
    },
    {
      href: appRoutes.contacto(),
      label: 'Contacto',
      description: 'Correcciones, prensa y colaboración.',
    },
  ]
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs),
      {
        '@type': 'FAQPage',
        '@id': `${toAbsoluteRouteUrl(appRoutes.faq())}#faq`,
        name: `Preguntas frecuentes sobre ${getSystemName()} ${getCityName()}`,
        url: toAbsoluteRouteUrl(appRoutes.faq()),
        inLanguage: 'es-ES',
        mainEntity: FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  }

  return (
    <PageShell>
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }}
      />
      <InteriorHeader
        breadcrumbs={breadcrumbs.map((item) => ({
          label: item.label,
          href: item.href ?? undefined,
        }))}
        title={`Preguntas frecuentes sobre ${getSystemName()} ${getCityName()}`}
        meta={<span className="ui-chip">Ayuda rápida</span>}
        description={
          <>
            Respuestas cortas y comprobables sobre la red, la disponibilidad, los datos y el proyecto.
            Cuando una cifra cambia cada pocos minutos, enlazamos a la página viva en lugar de fijarla.
          </>
        }
      />

      <section className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">Empieza por aquí</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {FAQ_QUICK_LINKS.map((link) => (
            <TrackedLink
              key={link.href}
              href={link.href}
              ctaEvent={{
                source: 'faq_quick_links',
                ctaId: resolveRouteKeyFromPathname(link.label),
                destination: resolveRouteKeyFromPathname(link.href),
                sourceRole: 'hub',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
              className="ui-surface-block ui-surface-block-interactive block"
            >
              <p className="text-sm font-black text-[var(--foreground)]">{link.label}</p>
              <p className="mt-1 text-xs text-[var(--muted)]">Abrir respuesta y datos relacionados →</p>
            </TrackedLink>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        {FAQ_ITEMS.map((item) => (
          <article key={item.question} className="ui-section-card">
            <h2 className="text-base font-black text-[var(--foreground)]">{item.question}</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{item.answer}</p>
            {item.href ? (
              <TrackedLink
                href={item.href}
                ctaEvent={{
                  source: 'faq_item',
                  ctaId: resolveRouteKeyFromPathname(item.linkLabel ?? item.href),
                  destination: resolveRouteKeyFromPathname(item.href),
                  sourceRole: 'hub',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
                className="mt-3 inline-flex text-sm font-semibold text-[var(--primary)] underline underline-offset-2"
              >
                {item.linkLabel ?? 'Ver más'}
              </TrackedLink>
            ) : null}
          </article>
        ))}
      </section>

      <section className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">¿Falta tu pregunta?</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Si no encuentras la respuesta, escríbenos. Las preguntas repetidas se incorporan a esta
          página para que la próxima persona las encuentre.
        </p>
        <TrackedLink href={appRoutes.contacto()} className="ui-primary-button mt-4 inline-flex">
          Enviar una pregunta
        </TrackedLink>
      </section>

      <RelatedContent links={relatedLinks} />
    </PageShell>
  )
}
