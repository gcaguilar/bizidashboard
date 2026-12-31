import { describe, expect, it } from 'vitest';
import { buildHomeFaqPage } from '@/app/index';
import { buildHomeFaqStructuredData, getHomeFaqItems } from '@/lib/home-faq';

describe('home FAQPage JSON-LD', () => {
  it.each(['es', 'en'] as const)(
    'uses the nine visible %s questions and declares inLanguage',
    (locale) => {
      const items = getHomeFaqItems(locale);
      const faq = buildHomeFaqPage(locale);

      expect(items).toHaveLength(9);
      expect(new Set(items.map((item) => item.id)).size).toBe(9);
      expect(new Set(items.map((item) => item.question)).size).toBe(9);
      expect(faq['@type']).toBe('FAQPage');
      expect(faq.inLanguage).toBe(locale);
      expect(faq.mainEntity).toHaveLength(9);
      expect(faq.mainEntity).toEqual(buildHomeFaqStructuredData(locale));
      expect(faq.mainEntity).toEqual(
        items.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: { '@type': 'Answer', text: item.answer },
        })),
      );
    },
  );

  it('serves English questions on /en and keeps Spanish unchanged', () => {
    expect(buildHomeFaqPage('en').mainEntity[0]?.name).toBe(
      'How can I tell if my nearest station has bikes?',
    );
    expect(buildHomeFaqPage('es').mainEntity[0]?.name).toBe(
      '¿Cómo saber si hay bicis disponibles en mi estación más cercana?',
    );
  });
});
