'use client';

import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { EmptyStateCard } from '@/components/ui/empty-state-card';
import { appRoutes } from '@/lib/routes';
import { buildPressCitation, type PressInsightsBriefing } from '@/lib/press-briefing';
import { PressCopyButton } from './PressCopyButton';

type PressInsightsSectionProps = {
  briefing: PressInsightsBriefing;
  siteUrl: string;
  brandName: string;
  systemName: string;
  cityName: string;
  accessedLabel: string;
};

export function PressInsightsSection({
  briefing,
  siteUrl,
  brandName,
  systemName,
  cityName,
  accessedLabel,
}: PressInsightsSectionProps) {
  const year = briefing.monthKey?.slice(0, 4) ?? '';

  return (
    <section
      id="descubrimientos"
      className="ui-section-card space-y-4"
      aria-labelledby="press-insights-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="press-insights-title" className="text-xl font-black text-[var(--foreground)]">
            Descubrimientos citables
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Hallazgos publicados con su periodo y cobertura. Cada ficha incluye una cita
            sugerida y su enlace permanente.
          </p>
        </div>
        <TrackedLink
          href={appRoutes.insights()}
          className="ui-inline-action"
          ctaEvent={{
            source: 'press_insights',
            ctaId: 'all_insights',
            destination: 'insights',
            sourceRole: 'hub',
            destinationRole: 'hub',
            transitionKind: 'within_public',
          }}
        >
          Ver todos los descubrimientos
        </TrackedLink>
      </div>

      {briefing.status === 'loading' ? (
        <p role="status" aria-busy="true" className="text-sm text-[var(--muted)]">
          Consultando descubrimientos citables…
        </p>
      ) : briefing.status === 'degraded' ? (
        <DataStateNotice
          compact
          state="error"
          subject="los descubrimientos citables"
          title="Los descubrimientos no están disponibles con cobertura suficiente"
          description="No mostramos hallazgos incompletos. Puedes consultar el resto de secciones o volver a intentarlo más tarde."
        />
      ) : briefing.status === 'unavailable' ? (
        <DataStateNotice
          compact
          state="error"
          subject="los descubrimientos citables"
          title="No se pudieron consultar los descubrimientos"
          description="El catálogo público no respondió en este momento. Las cifras del archivo y el informe cerrado siguen disponibles."
        />
      ) : briefing.items.length === 0 ? (
        <EmptyStateCard
          title="Sin descubrimientos citables publicados"
          description="El catálogo publica hallazgos cuando superan la puerta de cobertura y calidad. Todavía no hay ninguno disponible para citar."
          actionSlot={
            <TrackedLink
              href={appRoutes.insights()}
              ctaEvent={{
                source: 'press_insights',
                ctaId: 'open_insights_empty',
                destination: 'insights',
                sourceRole: 'hub',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
            >
              Ir a Descubrimientos
            </TrackedLink>
          }
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {briefing.items.map((insight) => {
            const url = `${siteUrl}${insight.href}`;
            const citation = buildPressCitation({
              brandName,
              systemName,
              cityName,
              year,
              accessedDateLabel: accessedLabel,
              url,
              subject: `${insight.title} · ${insight.periodLabel}`,
            });
            return (
              <li key={insight.id}>
                <article className="ui-surface-block flex h-full flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="ui-chip">{insight.typeLabel}</span>
                    <span className="ui-chip">{insight.coverageLabel}</span>
                  </div>
                  <h3 className="text-lg font-black leading-tight text-[var(--foreground)]">
                    {insight.title}
                  </h3>
                  <p className="text-sm leading-6 text-[var(--muted)]">{insight.summary}</p>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <dt className="stat-label">Dato</dt>
                      <dd className="font-semibold text-[var(--foreground)]">{insight.valueLabel}</dd>
                    </div>
                    <div>
                      <dt className="stat-label">Variación</dt>
                      <dd className="font-semibold text-[var(--foreground)]">
                        {insight.variationLabel}
                      </dd>
                    </div>
                  </dl>
                  <p className="text-xs leading-5 text-[var(--muted)]">
                    Periodo: {insight.periodLabel}
                    {briefing.monthKey ? ` · Catálogo ${briefing.monthKey}` : ''}
                  </p>
                  <div className="mt-auto flex flex-wrap gap-3">
                    <TrackedLink
                      href={insight.href}
                      className="ui-primary-button"
                      ctaEvent={{
                        source: 'press_insights',
                        ctaId: 'open_insight',
                        destination: 'insight_detail',
                        sourceRole: 'hub',
                        destinationRole: 'detail',
                        transitionKind: 'within_public',
                      }}
                    >
                      Ver descubrimiento
                    </TrackedLink>
                    <PressCopyButton
                      text={citation}
                      label="Copiar cita"
                      ariaLabel={`Copiar cita de ${insight.title}`}
                      source="press_insights"
                      ctaId="copy_insight_citation"
                      module="press_insights"
                    />
                    <PressCopyButton
                      text={url}
                      label="Copiar enlace"
                      ariaLabel={`Copiar enlace permanente de ${insight.title}`}
                      source="press_insights"
                      ctaId="copy_insight_link"
                      module="press_insights"
                    />
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
