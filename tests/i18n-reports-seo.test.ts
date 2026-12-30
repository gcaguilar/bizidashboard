import { describe, expect, it, vi } from 'vitest';

vi.mock('@/server-functions/informes', () => ({
  getReportsIndexPageData: vi.fn(),
}));
vi.mock('@/server-functions/informes-month', () => ({
  getReportMonthPageData: vi.fn(),
}));

import {
  Route as ReportsIndexRoute,
  buildReportsIndexBreadcrumbs,
  buildReportsIndexStructuredData,
} from '@/app/informes/index';
import {
  Route as ReportMonthRoute,
  buildReportMonthBreadcrumbs,
  buildReportMonthStructuredData,
} from '@/app/informes.$month';
import type { Locale } from '@/lib/i18n/locales';
import { localizedUrl } from '@/lib/i18n/seo';
import { getBrandName, getCityName, getSiteUrl, getSystemName } from '@/lib/site';

type Head = {
  meta: Array<Record<string, string>>;
  links: Array<{ rel: string; href: string; hreflang?: string }>;
  title: string;
};
type HeadFn = (context: unknown) => Head;

const headOf = (route: unknown): HeadFn =>
  (route as { options: { head: HeadFn } }).options.head;

const indexHead = (locale: Locale): Head =>
  headOf(ReportsIndexRoute)({ match: { context: { locale } } });

const monthHead = (
  locale: Locale,
  options: { month?: string; monthRow?: unknown } = {},
): Head =>
  headOf(ReportMonthRoute)({
    params: { month: options.month ?? '2026-03' },
    loaderData: {
      monthRow: options.monthRow === undefined ? {} : options.monthRow,
      report: { generatedAt: '2026-04-01T05:00:00.000Z' },
    },
    match: { context: { locale } },
  });

describe('reports archive and month route heads', () => {
  it('localizes the archive title, description, canonical and og:url', () => {
    const es = indexHead('es');
    const en = indexHead('en');

    expect(es.title).toContain('Informes mensuales de');
    expect(es.title).toContain('Archivo histórico');
    expect(en.title).toContain('Monthly reports for');
    expect(en.title).toContain('Historical archive');
    expect(en.meta).toContainEqual({
      name: 'description',
      content: expect.stringContaining('Archive of monthly reports for'),
    });
    expect(en.meta).toContainEqual({ property: 'og:locale', content: 'en_US' });
    expect(en.meta).toContainEqual({
      property: 'og:url',
      content: localizedUrl('/informes', 'en'),
    });
    expect(en.links.find((link) => link.rel === 'canonical')).toEqual({
      rel: 'canonical',
      href: localizedUrl('/informes', 'en'),
    });
  });

  it('localizes the monthly report title, description, dynamic OG and article metadata', () => {
    const en = monthHead('en');
    const siteUrl = getSiteUrl();

    expect(en.title).toBe(`Report March 2026 - ${getBrandName()}`);
    expect(en.meta).toContainEqual({
      name: 'description',
      content: expect.stringContaining('Monthly report for'),
    });
    expect(en.meta).toContainEqual({ property: 'og:locale', content: 'en_US' });
    expect(en.meta).toContainEqual({ property: 'og:type', content: 'article' });
    expect(en.meta).toContainEqual({
      property: 'og:url',
      content: localizedUrl('/informes/2026-03', 'en'),
    });
    expect(en.meta).toContainEqual({
      property: 'og:image',
      content: `${siteUrl}/api/og/growth?kind=report&key=2026-03&locale=en`,
    });
    expect(en.meta).toContainEqual({
      property: 'article:published_time',
      content: '2026-03-01T00:00:00.000Z',
    });
    expect(en.meta).toContainEqual({
      property: 'article:modified_time',
      content: '2026-04-01T05:00:00.000Z',
    });
    expect(en.meta).toContainEqual({
      name: 'robots',
      content: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
    });
    expect(en.links.find((link) => link.rel === 'canonical')).toEqual({
      rel: 'canonical',
      href: localizedUrl('/informes/2026-03', 'en'),
    });
  });

  it('keeps noindex for months without a published report', () => {
    const noIndex = monthHead('en', { month: '2026-04', monthRow: null });

    expect(noIndex.meta).toContainEqual({ name: 'robots', content: 'noindex, follow' });
  });
});


describe('reports structured data i18n', () => {
  it('localizes the archive CollectionPage, breadcrumbs and ItemList', () => {
    const breadcrumbs = buildReportsIndexBreadcrumbs('en');
    const graph = buildReportsIndexStructuredData({
      months: ['2026-03', '2026-02'],
      locale: 'en',
      breadcrumbs,
    });
    const [collection, breadcrumb, organization, itemList] = graph['@graph'] as Array<
      Record<string, any>
    >;

    expect(breadcrumbs.map((item) => item.label)).toEqual(['Home', 'Reports']);
    expect(collection).toMatchObject({
      '@type': 'CollectionPage',
      name: `Monthly ${getSystemName()} ${getCityName()} reports`,
      url: localizedUrl('/informes', 'en'),
      inLanguage: 'en',
    });
    expect(breadcrumb.itemListElement.map((item: { name: string }) => item.name)).toEqual([
      'Home',
      'Reports',
    ]);
    expect(organization).toEqual({ '@type': 'Organization', name: getBrandName(), url: getSiteUrl() });
    expect(itemList).toMatchObject({
      '@type': 'ItemList',
      name: 'Monthly reports archive',
    });
    expect(itemList.itemListElement[0]).toMatchObject({
      position: 1,
      name: 'Report March 2026',
      url: localizedUrl('/informes/2026-03', 'en'),
    });
  });

  it('localizes the published report Article and breadcrumb URLs', () => {
    const breadcrumbs = buildReportMonthBreadcrumbs('2026-03', 'en');
    const graph = buildReportMonthStructuredData({
      month: '2026-03',
      monthLabel: 'March 2026',
      generatedAt: '2026-04-01T05:00:00.000Z',
      breadcrumbs,
      locale: 'en',
    });
    const [breadcrumb, article] = graph['@graph'] as Array<Record<string, any>>;

    expect(breadcrumbs.map((item) => item.label)).toEqual(['Home', 'Reports', 'March 2026']);
    expect(breadcrumb.itemListElement.map((item: { item: string }) => item.item)).toEqual([
      localizedUrl('/', 'en'),
      localizedUrl('/informes', 'en'),
      localizedUrl('/informes/2026-03', 'en'),
    ]);
    expect(article).toMatchObject({
      '@type': 'Article',
      headline: `${getSystemName()} ${getCityName()} activity in March 2026`,
      description: expect.stringContaining('Monthly report with executive summary'),
      inLanguage: 'en',
      mainEntityOfPage: localizedUrl('/informes/2026-03', 'en'),
      datePublished: '2026-03-01T00:00:00.000Z',
      dateModified: '2026-04-01T05:00:00.000Z',
    });
  });
});
