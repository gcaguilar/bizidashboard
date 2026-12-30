import { describe, expect, it } from 'vitest';
import { buildSeoHead } from '@/lib/seo-head';
import { getSiteUrl } from '@/lib/site';

describe('buildSeoHead', () => {
  it('emits website as the default og:type and article only when requested', () => {
    const website = buildSeoHead({ title: 'T', description: 'D', path: '/comparar' });
    const article = buildSeoHead({
      title: 'T',
      description: 'D',
      path: '/descubre/2026/03/ejemplo',
      ogType: 'article',
    });

    expect(website.meta).toContainEqual({ property: 'og:type', content: 'website' });
    expect(article.meta).toContainEqual({ property: 'og:type', content: 'article' });
  });

  it('canonicalizes the root with a trailing slash, matching the sitemap', () => {
    const es = buildSeoHead({ title: 'T', description: 'D', path: '/', locale: 'es' });
    const en = buildSeoHead({ title: 'T', description: 'D', path: '/', locale: 'en' });
    const siteUrl = getSiteUrl();

    expect(es.links.find((link) => link.rel === 'canonical')).toEqual({
      rel: 'canonical',
      href: `${siteUrl}/`,
    });
    expect(en.links.find((link) => link.rel === 'canonical')).toEqual({
      rel: 'canonical',
      href: `${siteUrl}/en`,
    });
    expect(es.meta).toContainEqual({ property: 'og:url', content: `${siteUrl}/` });
    expect(es.links.filter((link) => link.hreflang)).toEqual([
      { rel: 'alternate', hreflang: 'es', href: `${siteUrl}/` },
      { rel: 'alternate', hreflang: 'en', href: `${siteUrl}/en` },
      { rel: 'alternate', hreflang: 'x-default', href: `${siteUrl}/` },
    ]);
  });
});
