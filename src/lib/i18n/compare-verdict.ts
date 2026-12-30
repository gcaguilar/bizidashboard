import type {
  ComparisonBand,
  ComparisonMetricKey,
  InteractiveComparisonDimensionId,
  InteractiveComparisonOption,
} from '@/lib/comparison-hub-builders';
import {
  buildComparisonVerdict,
  type ComparisonVerdict,
  type ComparisonVerdictTone,
} from '@/lib/comparison-verdict';
import {
  createCompareTranslator,
  type CompareTranslator,
} from '@/lib/i18n/compare';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';

const STATUS_SEVERITY: Record<ComparisonBand['status'], number> = {
  unknown: 0,
  green: 1,
  amber: 2,
  red: 3,
};

const TEMPORAL_DIMENSIONS: ReadonlySet<InteractiveComparisonDimensionId> = new Set([
  'periods',
  'months',
  'years',
  'hours',
]);

function metricNumber(
  option: InteractiveComparisonOption,
  key: ComparisonMetricKey,
): number | null {
  const metric = option.metrics?.find((candidate) => candidate.key === key);
  if (!metric) {
    return null;
  }
  const match = /-?\d+(?:[.,]\d+)?/.exec(metric.value);
  if (!match) {
    return null;
  }
  const parsed = Number(match[0].replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

function formatDecimal(value: number, maximumFractionDigits = 1): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits }).format(value);
}

function percentWord(ratio: number, t: CompareTranslator): string {
  const rounded = Math.abs(Math.round(ratio * 100));
  return rounded <= 1 ? t('compare.verdict.percentSame') : `${rounded}%`;
}

function worstBand(bands: ComparisonBand[] | undefined): ComparisonBand | null {
  if (!bands || bands.length === 0) {
    return null;
  }
  return bands.reduce<ComparisonBand | null>((worst, band) => {
    if (band.status === 'unknown') {
      return worst;
    }
    if (!worst || STATUS_SEVERITY[band.status] > STATUS_SEVERITY[worst.status]) {
      return band;
    }
    return worst;
  }, null);
}

function bandSentence(option: InteractiveComparisonOption, t: CompareTranslator): string | null {
  const band = worstBand(option.bands);
  if (!band || band.status === 'green' || band.status === 'unknown') {
    return null;
  }
  const state = t(
    band.status === 'red'
      ? 'compare.verdict.bandStateRed'
      : 'compare.verdict.bandStateAmber',
  );
  const hourHint =
    band.peakHour !== null
      ? t('compare.verdict.bandHourHint', {
          hour: String(band.peakHour).padStart(2, '0'),
        })
      : '';
  return t('compare.verdict.bandSentence', {
    label: option.label,
    state,
    band: band.label.toLowerCase(),
    range: band.rangeLabel,
    hourHint,
  });
}

/**
 * Localized citizen verdict. Spanish delegates to the original pure builder so
 * its output stays byte-identical; English uses the compare dictionary.
 */
export function buildLocalizedComparisonVerdict(
  input: {
    dimensionId: InteractiveComparisonDimensionId;
    left: InteractiveComparisonOption;
    right: InteractiveComparisonOption;
  },
  locale: Locale = DEFAULT_LOCALE,
): ComparisonVerdict | null {
  if (locale === DEFAULT_LOCALE) {
    return buildComparisonVerdict(input);
  }
  return buildEnglishVerdict(input, createCompareTranslator(locale));
}

function buildEnglishVerdict(
  input: {
    dimensionId: InteractiveComparisonDimensionId;
    left: InteractiveComparisonOption;
    right: InteractiveComparisonOption;
  },
  t: CompareTranslator,
): ComparisonVerdict | null {
  const { left, right, dimensionId } = input;
  const leftValue = left.primaryValue;
  const rightValue = right.primaryValue;
  const metricNoun = t(
    TEMPORAL_DIMENSIONS.has(dimensionId)
      ? 'compare.verdict.metricActivity'
      : 'compare.verdict.metricRotation',
  );

  if (leftValue === null && rightValue === null) {
    return {
      emoji: '💡',
      headline: t('compare.verdict.noDataHeadline', {
        left: left.label,
        right: right.label,
      }),
      detail: t('compare.verdict.noDataDetail'),
      recommendation: '',
      tone: 'neutral',
    };
  }

  if (leftValue !== null && rightValue !== null && leftValue === rightValue) {
    return {
      emoji: '💡',
      headline: t('compare.verdict.tieHeadline', {
        left: left.label,
        right: right.label,
        label: left.primaryLabel.toLowerCase(),
      }),
      detail: t('compare.verdict.tieDetail', { value: left.primaryDisplay }),
      recommendation: '',
      tone: 'neutral',
    };
  }

  const leftScore = leftValue ?? Number.NEGATIVE_INFINITY;
  const rightScore = rightValue ?? Number.NEGATIVE_INFINITY;
  const leader = leftScore >= rightScore ? left : right;
  const trailer = leader === left ? right : left;
  const leaderValue = leader.primaryValue ?? 0;
  const trailerValue = trailer.primaryValue ?? 0;
  const deltaRatio =
    trailerValue !== 0 ? (leaderValue - trailerValue) / trailerValue : null;

  const headline =
    deltaRatio !== null
      ? t('compare.verdict.leaderPercent', {
          leader: leader.label,
          percent: percentWord(deltaRatio, t),
          metric: metricNoun,
          trailer: trailer.label,
        })
      : t('compare.verdict.leaderAhead', {
          leader: leader.label,
          trailer: trailer.label,
          label: leader.primaryLabel.toLowerCase(),
        });

  const leftAvailability = metricNumber(left, 'availability');
  const rightAvailability = metricNumber(right, 'availability');
  const availabilityDiffers =
    leftAvailability !== null &&
    rightAvailability !== null &&
    Math.abs(leftAvailability - rightAvailability) >= 0.1;

  const detailParts: string[] = [];
  if (availabilityDiffers && leftAvailability !== null && rightAvailability !== null) {
    const worse = leftAvailability > rightAvailability ? left : right;
    const better = worse === left ? right : left;
    const worseValue = worse === left ? leftAvailability : rightAvailability;
    const betterValue = worse === left ? rightAvailability : leftAvailability;
    detailParts.push(
      t('compare.verdict.availabilityDetail', {
        worse: worse.label,
        worseValue: formatDecimal(worseValue),
        betterValue: formatDecimal(betterValue),
        better: better.label,
      }),
    );
  }

  const leftBandSentence = bandSentence(left, t);
  const rightBandSentence = bandSentence(right, t);
  const bandOfInterest =
    leftBandSentence && !rightBandSentence
      ? leftBandSentence
      : rightBandSentence && !leftBandSentence
        ? rightBandSentence
        : availabilityDiffers
          ? [leftBandSentence, rightBandSentence].filter(Boolean).join(t('compare.verdict.bandJoin'))
          : null;
  if (bandOfInterest) {
    detailParts.push(`${bandOfInterest}.`);
  }

  const leftReliability = left.reliabilityScore ?? null;
  const rightReliability = right.reliabilityScore ?? null;

  let recommended: InteractiveComparisonOption | null = null;
  if (
    leftReliability !== null &&
    rightReliability !== null &&
    leftReliability !== rightReliability
  ) {
    recommended = leftReliability > rightReliability ? left : right;
  } else if (availabilityDiffers && leftAvailability !== null && rightAvailability !== null) {
    recommended = leftAvailability < rightAvailability ? left : right;
  }

  const recommendation = recommended
    ? recommended === leader
      ? t('compare.verdict.recommendationLeader', { recommended: recommended.label })
      : t('compare.verdict.recommendationEarlier', {
          recommended: recommended.label,
          less:
            metricNoun === t('compare.verdict.metricActivity')
              ? t('compare.verdict.lessActivity')
              : t('compare.verdict.lessRotation'),
        })
    : '';

  const tone: ComparisonVerdictTone =
    recommended && recommended !== leader ? 'warning' : 'positive';

  return {
    emoji: '💡',
    headline,
    detail: detailParts.join(' '),
    recommendation,
    tone,
  };
}
