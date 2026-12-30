import { TrackedLink } from '@/app/_components/TrackedLink';
import { getDataStateMeta, type DataState } from '@/lib/data-state';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { appRoutes } from '@/lib/routes';
import { buildObservatoryEvent } from '@/lib/analytics';

export type MetricEvidenceType =
  | 'observado'
  | 'estimado'
  | 'derivado'
  | 'predicción'
  | 'observed'
  | 'estimated'
  | 'derived'
  | 'prediction';

type MetricEvidenceProps = {
  type: MetricEvidenceType;
  coverage: string;
  window: string;
  limitation?: string;
  /** Estado explícito de cobertura/calidad para mostrarlo junto a la evidencia. */
  state?: DataState | null;
  locale?: Locale;
};

const EVIDENCE_TYPE_LABELS: Record<MetricEvidenceType, { es: string; en: string }> = {
  observado: { es: 'Observado', en: 'Observed' },
  estimado: { es: 'Estimado', en: 'Estimated' },
  derivado: { es: 'Derivado', en: 'Derived' },
  predicción: { es: 'Predicción', en: 'Prediction' },
  observed: { es: 'Observado', en: 'Observed' },
  estimated: { es: 'Estimado', en: 'Estimated' },
  derived: { es: 'Derivado', en: 'Derived' },
  prediction: { es: 'Predicción', en: 'Prediction' },
};

export function MetricEvidence({
  type,
  coverage,
  window,
  limitation,
  state,
  locale = DEFAULT_LOCALE,
}: MetricEvidenceProps) {
  const typeLabel = EVIDENCE_TYPE_LABELS[type][locale === 'en' ? 'en' : 'es'];
  const stateMeta = state ? getDataStateMeta(state, { locale }) : null;

  return (
    <div className="mt-3 text-xs leading-relaxed text-[var(--muted)]">
      <p>
        <span className="font-semibold text-[var(--foreground)]">{typeLabel}.</span>{' '}
        Cobertura: {coverage}
        {stateMeta ? (
          <>
            {' '}
            <span
              data-state={state}
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] ${stateMeta.badgeClasses}`}
            >
              {stateMeta.label}
            </span>
          </>
        ) : null}
        . Ventana: {window}. {limitation ? `${limitation} ` : ''}
        <TrackedLink
          href={appRoutes.methodology()}
          trackingEvent={buildObservatoryEvent('observatory_evidence_opened', {
            surface: 'public',
            routeKey: 'metric_evidence',
            source: 'metric_evidence',
          })}
          className="underline underline-offset-2 hover:text-[var(--foreground)]"
        >
          Metodología
        </TrackedLink>
      </p>
      {stateMeta && state && state !== 'ok' ? (
        <p className="mt-1" data-state-description={state}>
          {stateMeta.description}
        </p>
      ) : null}
    </div>
  );
}
