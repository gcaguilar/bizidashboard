import type { ComparisonBand, InteractiveComparisonOption } from '@/lib/comparison-hub';
import {
  getCitizenMapLegend,
  getCitizenStatusByLevel,
  type CitizenStatusLevel,
} from '@/lib/map-colors';
import { createCompareTranslator } from '@/lib/i18n/compare';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';

// Mismos tres estados (icono + texto + color) que el mapa; ver CITIZEN_MAP_LEGEND.
function statusMeta(locale: Locale) {
  const t = createCompareTranslator(locale);
  const fromCitizenLevel = (level: CitizenStatusLevel) => {
    const status = getCitizenStatusByLevel(level, locale);
    return { icon: status.icon, label: status.description, short: status.label };
  };
  return {
    green: fromCitizenLevel('balanced'),
    amber: fromCitizenLevel('low'),
    red: fromCitizenLevel('depleted'),
    unknown: {
      icon: '?',
      label: t('compare.bands.noData'),
      short: t('compare.bands.noDataShort'),
    },
  } satisfies Record<ComparisonBand['status'], { icon: string; label: string; short: string }>;
}

function BandRow({
  option,
  locale,
}: {
  option: InteractiveComparisonOption;
  locale: Locale;
}) {
  if (!option.bands || option.bands.length === 0) {
    return null;
  }
  const t = createCompareTranslator(locale);
  const statuses = statusMeta(locale);
  const numberFormatter = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'es-ES', {
    maximumFractionDigits: 1,
  });

  return (
    <div className="space-y-2">
      <p className="text-sm font-bold text-[var(--foreground)]">{option.label}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {option.bands.map((band) => {
          const meta = statuses[band.status];
          const showPeakHour =
            band.peakHour !== null && (band.status === 'red' || band.status === 'amber');
          return (
            <div
              key={band.id}
              className="compare-band"
              data-status={band.status}
              title={meta.label}
            >
              <span className="compare-band-label">
                {band.label} · {band.rangeLabel}
              </span>
              <span className="compare-band-value">
                <span aria-hidden="true">{meta.icon}</span> {meta.short}
              </span>
              {band.avgBikes !== null && band.avgAnchors !== null ? (
                <span className="text-xs text-[var(--muted)]">
                  {t('compare.bands.availability', {
                    bikes: numberFormatter.format(band.avgBikes),
                    anchors: numberFormatter.format(band.avgAnchors),
                  })}
                </span>
              ) : null}
              {showPeakHour ? (
                <span className="text-xs font-semibold text-[var(--muted)]">
                  {t('compare.bands.critical', {
                    hour: String(band.peakHour).padStart(2, '0'),
                  })}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Comparativa horaria visual ("efecto marea"): franjas de mañana, mediodía,
 * tarde y noche con semáforo de disponibilidad para cada lado. Sustituye la
 * lectura de líneas superpuestas por un código de color legible de un vistazo.
 */
export function CompareTideBands({
  left,
  right,
  locale = DEFAULT_LOCALE,
}: {
  left: InteractiveComparisonOption;
  right: InteractiveComparisonOption;
  locale?: Locale;
}) {
  const hasBands = (left.bands?.length ?? 0) > 0 || (right.bands?.length ?? 0) > 0;
  if (!hasBands) {
    return null;
  }
  const t = createCompareTranslator(locale);
  const legend = getCitizenMapLegend(locale)
    .map((item) => `${item.icon} ${item.label.toLowerCase()}`)
    .join(' · ');

  return (
    <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--secondary)] p-4">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
          {t('compare.bands.title')}
        </p>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {t('compare.bands.intro', { legend })}
        </p>
      </div>
      <BandRow option={left} locale={locale} />
      <BandRow option={right} locale={locale} />
    </div>
  );
}
