import type { DistrictSeoRow } from '@/lib/seo-districts';
import { DEFAULT_LOCALE, localizePathname, type Locale } from '@/lib/i18n/locales';
import { createDistrictTranslator } from '@/lib/i18n/districts';
import { appRoutes } from '@/lib/routes';
import { getCityName, getSystemName } from '@/lib/site';
import { buildItemListStructuredData } from '@/lib/structured-data';

/**
 * JSON-LD de la ficha de barrio. Es puro y seguro para cliente: la ciudad y el
 * sistema salen de la configuración de instancia, nunca de un literal fijo.
 */
export function buildDistrictStructuredData(input: {
  district: DistrictSeoRow;
  siteUrl: string;
  cityName?: string;
  systemName?: string;
  locale?: Locale;
}) {
  const locale = input.locale ?? DEFAULT_LOCALE;
  const t = createDistrictTranslator(locale);
  const cityName = input.cityName ?? getCityName();
  const systemName = input.systemName ?? getSystemName();
  const baseUrl = input.siteUrl.replace(/\/+$/, '');
  const district = input.district;
  const districtPath = localizePathname(
    appRoutes.districtDetail(district.slug),
    locale,
  );

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: t('district.detail.ld.name', {
          name: district.name,
          system: systemName,
          city: cityName,
        }),
        description: t('district.detail.ld.description', {
          name: district.name,
          system: systemName,
          city: cityName,
        }),
        url: `${baseUrl}${districtPath}`,
        inLanguage: locale,
      },
      buildItemListStructuredData(
        t('district.detail.ld.itemList'),
        district.topStations.map((station) => ({
          name: station.stationName,
          url: `${baseUrl}${localizePathname(
            appRoutes.stationDetail(station.stationId),
            locale,
          )}`,
        })),
      ),
    ],
  };
}
