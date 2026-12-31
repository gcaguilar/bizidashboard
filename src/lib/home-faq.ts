import type { Locale } from '@/lib/i18n/locales';
import {
  translateHomeSection,
  type HomeSectionsMessageKey,
} from '@/lib/i18n/home-sections';
import { translate, type MessageKey } from '@/lib/i18n/messages';
import { appRoutes } from '@/lib/routes';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';

export type HomeFaqParams = {
  brand: string;
  city: string;
  system: string;
};

export type HomeFaqItem = {
  id: string;
  question: string;
  answer: string;
  href: string;
  linkLabel: string;
  ctaId: string;
  destination: string;
};

function defaultHomeFaqParams(): HomeFaqParams {
  try {
    return {
      brand: getBrandName(),
      city: getCityName(),
      system: getSystemName(),
    };
  } catch {
    return { brand: 'BiciDashboard', city: 'Zaragoza', system: 'bici pública' };
  }
}

/**
 * Single source for the home FAQ copy, links and CTA metadata. The visible
 * `HomeFAQ` and the home JSON-LD schema should both read from this list.
 */
export function getHomeFaqItems(
  locale: Locale = 'es',
  params?: Partial<HomeFaqParams>,
): HomeFaqItem[] {
  const resolved = { ...defaultHomeFaqParams(), ...params };
  const shared = (key: MessageKey) => translate(locale, key, resolved);
  const section = (key: HomeSectionsMessageKey) => translateHomeSection(locale, key, resolved);

  return [
    {
      id: 'find-bike',
      question: shared('home.faq.nearest.question'),
      answer: shared('home.faq.nearest.answer'),
      href: appRoutes.statsEstaciones(),
      linkLabel: section('home.faq.link.nearest'),
      ctaId: 'faq_find_bike',
      destination: 'estadisticas_estaciones',
    },
    {
      id: 'return-bike',
      question: shared('home.nearby.anchors.label'),
      answer: section('home.faq.return.answer'),
      href: appRoutes.statsEstaciones(),
      linkLabel: section('home.faq.link.return'),
      ctaId: 'faq_return_bike',
      destination: 'estadisticas_estaciones',
    },
    {
      id: 'stations-count',
      question: section('home.faq.count.question'),
      answer: section('home.faq.count.answer'),
      href: appRoutes.cuantasEstaciones(),
      linkLabel: section('home.faq.link.count'),
      ctaId: 'faq_stations_count',
      destination: 'cuantas_estaciones',
    },
    {
      id: 'empty-stations',
      question: section('home.faq.empty.question'),
      answer: section('home.faq.empty.answer'),
      href: appRoutes.statsRedistribucion(),
      linkLabel: section('home.faq.link.empty'),
      ctaId: 'faq_empty_stations',
      destination: 'estadisticas_redistribucion',
    },
    {
      id: 'best-time',
      question: shared('station.faq.easyBike.question'),
      answer: section('home.faq.bestTime.answer'),
      href: appRoutes.statsHorarios(),
      linkLabel: section('home.faq.link.bestTime'),
      ctaId: 'faq_best_time',
      destination: 'estadisticas_horarios',
    },
    {
      id: 'districts',
      question: section('home.faq.districts.question'),
      answer: section('home.faq.districts.answer'),
      href: appRoutes.statsBarrios(),
      linkLabel: section('home.faq.link.districts'),
      ctaId: 'faq_districts',
      destination: 'estadisticas_barrios',
    },
    {
      id: 'estimated-activity',
      question: section('home.faq.activity.question'),
      answer: shared('product.activity.tooltip'),
      href: appRoutes.methodology(),
      linkLabel: section('home.faq.link.activity'),
      ctaId: 'faq_estimated_activity',
      destination: 'methodology',
    },
    {
      id: 'official-source',
      question: section('home.faq.official.question'),
      answer: section('home.faq.official.answer'),
      href: appRoutes.avisoLegal(),
      linkLabel: section('home.faq.link.official'),
      ctaId: 'faq_official_source',
      destination: 'aviso_legal',
    },
    {
      id: 'studies-reuse',
      question: section('home.faq.studies.question'),
      answer: section('home.faq.studies.answer'),
      href: appRoutes.developers(),
      linkLabel: section('home.faq.link.studies'),
      ctaId: 'faq_studies_reuse',
      destination: 'developers',
    },
  ];
}

export function buildHomeFaqStructuredData(
  locale: Locale = 'es',
  params?: Partial<HomeFaqParams>,
) {
  return getHomeFaqItems(locale, params).map((item) => ({
    '@type': 'Question',
    name: item.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: item.answer,
    },
  }));
}
