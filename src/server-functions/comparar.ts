import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import { appRoutes } from '@/lib/routes';
import { getCityName, getSiteUrl } from '@/lib/site';
import { buildFallbackComparisonHubData, getComparisonHubDataWithTimeout } from '@/lib/comparison-hub';
import { localizeGrowthPublicPath } from '@/lib/i18n/compare-routes';
import { createCompareTranslator } from '@/lib/i18n/compare';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/lib/i18n/locales';
import { inputValidator } from '@/server-functions/input-validator';

const CompareHubInputSchema = z
  .object({
    locale: z.enum(LOCALES).default(DEFAULT_LOCALE),
  })
  .prefault({});

export const getCompareHubLoaderData = createServerFn({ method: 'GET' })
  .validator(inputValidator(CompareHubInputSchema))
  .handler(async ({ data }: { data?: { locale?: Locale } } = {}) => {
    const locale = data?.locale ?? DEFAULT_LOCALE;
    const t = createCompareTranslator(locale);
    const cityName = getCityName();
    const localizedComparePath = localizeGrowthPublicPath(appRoutes.compare(), locale);
    const breadcrumbs = createRootBreadcrumbs({
      label: t('compare.breadcrumb.compare'),
      href: localizedComparePath,
    }).map((item, index) =>
      index === 0 ? { ...item, label: t('compare.breadcrumb.home') } : item,
    );
    const comparisonData = await getComparisonHubDataWithTimeout(35_000, locale).catch(() =>
      buildFallbackComparisonHubData(new Date().toISOString(), locale),
    );

    return {
      locale,
      breadcrumbs,
      comparisonData,
      structuredData: {
        '@context': 'https://schema.org',
        '@graph': [
          buildBreadcrumbStructuredData(breadcrumbs, locale),
          {
            '@type': 'CollectionPage',
            name: t('compare.ld.name', { city: cityName }),
            description: t('compare.ld.description'),
            url: `${getSiteUrl()}${localizedComparePath}`,
            inLanguage: locale,
          },
        ],
      },
    };
  });
