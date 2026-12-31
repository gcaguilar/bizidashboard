import type { ComparisonVerdict } from '@/lib/comparison-verdict';
import { createCompareTranslator } from '@/lib/i18n/compare';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { getComparePhase11Copy } from './compare-phase11-copy';

/**
 * Hero de diagnóstico: traduce la comparación a una conclusión en lenguaje
 * natural que un ciudadano puede leer sin interpretar gráficos ni tablas.
 */
export function CompareVerdictHero({
  verdict,
  locale = DEFAULT_LOCALE,
}: {
  verdict: ComparisonVerdict | null;
  locale?: Locale;
}) {
  if (!verdict) {
    return null;
  }
  const t = createCompareTranslator(locale);
  const copy = getComparePhase11Copy(locale);

  return (
    <article className="compare-verdict" data-tone={verdict.tone}>
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
        {t('compare.verdict.label')}
      </p>
      <h3 className="mt-2 text-lg font-black leading-snug text-[var(--foreground)]">
        <span aria-hidden className="mr-1">
          {verdict.emoji}
        </span>
        {verdict.headline}
      </h3>
      {verdict.detail ? (
        <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{verdict.detail}</p>
      ) : null}
      {verdict.recommendation ? (
        <p className="mt-3 text-sm font-bold text-[var(--primary)]">{verdict.recommendation}</p>
      ) : null}
      <p className="mt-3 border-t border-[var(--border)] pt-2 text-xs leading-relaxed text-[var(--muted)]">
        {copy.verdictNoWinnerNote}
      </p>
    </article>
  );
}
