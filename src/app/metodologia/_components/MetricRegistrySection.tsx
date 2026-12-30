import type { Locale } from '@/lib/i18n/locales';
import {
  getCoverageStateLegend,
  getMetricCategoryLabel,
  getMetricRegistry,
  getMetricVocabulary,
} from '@/lib/metric-registry';

type MetricRegistryCopy = {
  eyebrow: string;
  title: string;
  intro: string;
  coverageTitle: string;
  coverageIntro: string;
  vocabularyTitle: string;
  vocabularyIntro: string;
  activityUnitsLabel: string;
  registryTitle: string;
  registryIntro: string;
  evidenceLabel: string;
  unitLabel: string;
  formulaLabel: string;
  sourceLabel: string;
  windowLabel: string;
  coverageLabel: string;
  limitsLabel: string;
};

const COPY: Record<Locale, MetricRegistryCopy> = {
  es: {
    eyebrow: 'Registro de métricas',
    title: 'Definiciones, fuentes y cobertura de las métricas',
    intro:
      'Cada cifra pública tiene una definición estable: qué mide, qué unidad usa, de qué fuente sale, en qué ventana se calcula, qué límites tiene y qué cobertura mínima exige antes de interpretarse.',
    coverageTitle: 'Estados de cobertura',
    coverageIntro:
      'Los estados amplían la semántica de los estados de datos existentes. Una ausencia de muestras nunca se interpreta como actividad cero ni se publica como cifra cerrada.',
    vocabularyTitle: 'Vocabulario de producto',
    vocabularyIntro:
      'Términos compartidos por las páginas públicas para distinguir estado de los datos, equilibrio de la red, señal operativa y estimaciones.',
    activityUnitsLabel: 'Unidades del índice de actividad',
    registryTitle: 'Fichas de método por métrica',
    registryIntro:
      'Las fórmulas reutilizan los cálculos reales de rankings, informes, comparativas y descubrimientos. No se añaden escalas nuevas ni se confunden estimaciones con viajes oficiales.',
    evidenceLabel: 'Tipo de dato',
    unitLabel: 'Unidad',
    formulaLabel: 'Fórmula',
    sourceLabel: 'Fuente',
    windowLabel: 'Ventana',
    coverageLabel: 'Cobertura explícita',
    limitsLabel: 'Límites de interpretación',
  },
  en: {
    eyebrow: 'Metric registry',
    title: 'Metric definitions, sources and coverage',
    intro:
      'Every public figure has a stable definition: what it measures, its unit, its source, its calculation window, its limits and the minimum coverage required before it can be interpreted.',
    coverageTitle: 'Coverage states',
    coverageIntro:
      'These states extend the semantics of the existing data states. Missing samples are never interpreted as zero activity or published as a closed figure.',
    vocabularyTitle: 'Product vocabulary',
    vocabularyIntro:
      'Terms shared by public pages to distinguish data status, network balance, operational signals and estimates.',
    activityUnitsLabel: 'Activity index units',
    registryTitle: 'Method sheet per metric',
    registryIntro:
      'Formulas reuse the real calculations behind rankings, reports, comparisons and insights. No new scales are introduced and estimates are never confused with official trips.',
    evidenceLabel: 'Data type',
    unitLabel: 'Unit',
    formulaLabel: 'Formula',
    sourceLabel: 'Source',
    windowLabel: 'Window',
    coverageLabel: 'Explicit coverage',
    limitsLabel: 'Interpretation limits',
  },
};

export function MetricRegistrySection({ locale }: { locale: Locale }) {
  const copy = COPY[locale];
  const metrics = getMetricRegistry(locale);
  const coverageStates = getCoverageStateLegend(locale);
  const { terms, activityUnits } = getMetricVocabulary(locale);
  const vocabularyItems = [
    terms.dataStatus,
    terms.networkBalance,
    terms.operationalSignal,
    terms.estimate,
  ];

  return (
    <section className="space-y-4" aria-labelledby="metric-registry-title">
      <div className="ui-section-card">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
          {copy.eyebrow}
        </p>
        <h2
          id="metric-registry-title"
          className="mt-1 text-xl font-black leading-tight text-[var(--foreground)]"
        >
          {copy.title}
        </h2>
        <p className="mt-2 max-w-4xl text-sm leading-6 text-[var(--muted)]">{copy.intro}</p>
      </div>

      <section className="ui-section-card" aria-labelledby="coverage-states-title">
        <h3
          id="coverage-states-title"
          className="text-lg font-black text-[var(--foreground)]"
        >
          {copy.coverageTitle}
        </h3>
        <p className="mt-1 max-w-4xl text-sm leading-6 text-[var(--muted)]">
          {copy.coverageIntro}
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {coverageStates.map((state) => (
            <article
              key={state.state}
              className="ui-surface-block"
              data-coverage-state={state.state}
            >
              <p className="text-sm font-semibold text-[var(--foreground)]">{state.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                {state.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="ui-section-card" aria-labelledby="metric-vocabulary-title">
        <h3
          id="metric-vocabulary-title"
          className="text-lg font-black text-[var(--foreground)]"
        >
          {copy.vocabularyTitle}
        </h3>
        <p className="mt-1 max-w-4xl text-sm leading-6 text-[var(--muted)]">
          {copy.vocabularyIntro}
        </p>
        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {vocabularyItems.map((item) => (
            <article key={item.label} className="ui-surface-block">
              <p className="text-sm font-semibold text-[var(--foreground)]">{item.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                {item.definition}
              </p>
            </article>
          ))}
        </div>
        <div className="ui-surface-block mt-3">
          <p className="text-sm font-semibold text-[var(--foreground)]">
            {copy.activityUnitsLabel}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
            {activityUnits.tooltip}
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {activityUnits.total} · {activityUnits.perDay} · {activityUnits.perMonth}
          </p>
        </div>
      </section>

      <section className="ui-section-card" aria-labelledby="metric-registry-list-title">
        <h3
          id="metric-registry-list-title"
          className="text-lg font-black text-[var(--foreground)]"
        >
          {copy.registryTitle}
        </h3>
        <p className="mt-1 max-w-4xl text-sm leading-6 text-[var(--muted)]">
          {copy.registryIntro}
        </p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {metrics.map((metric) => (
            <article
              key={metric.id}
              className="ui-surface-block"
              data-metric-id={metric.id}
            >
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-base font-black leading-snug text-[var(--foreground)]">
                  {metric.name}
                </h4>
                <span className="ui-chip">{metric.evidenceLabel}</span>
                <span className="ui-chip">
                  {getMetricCategoryLabel(metric.category, locale)}
                </span>
              </div>

              <dl className="mt-3 space-y-2 text-xs leading-relaxed">
                <div>
                  <dt className="font-semibold text-[var(--foreground)]">{copy.unitLabel}</dt>
                  <dd className="text-[var(--muted)]">{metric.unit}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[var(--foreground)]">{copy.formulaLabel}</dt>
                  <dd className="text-[var(--muted)]">{metric.formula}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[var(--foreground)]">{copy.sourceLabel}</dt>
                  <dd className="text-[var(--muted)]">{metric.source}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[var(--foreground)]">{copy.windowLabel}</dt>
                  <dd className="text-[var(--muted)]">{metric.window}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[var(--foreground)]">
                    {copy.coverageLabel}
                  </dt>
                  <dd className="text-[var(--muted)]">
                    {metric.coverage.formattedThresholds} {metric.coverage.notes}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-[var(--foreground)]">{copy.limitsLabel}</dt>
                  <dd>
                    <ul className="list-disc space-y-1 pl-4 text-[var(--muted)]">
                      {metric.limitations.map((limit) => (
                        <li key={limit}>{limit}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </section>
    </section>
  );
}
