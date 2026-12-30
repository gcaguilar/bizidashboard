import { describe, expect, it, vi } from 'vitest';

import {
  buildFeedCaption,
  buildHashtags,
  buildSocialAltText,
  buildSocialCta,
  buildSocialTrackingUrl,
  buildStoryText,
  formatFrictionFact,
  formatSocialWeekLabel,
  getDayFraming,
  getSocialFeedDisclaimer,
  getSocialHashtags,
  getSocialStoryFooter,
  SOCIAL_ALT_TEXT_MAX_LENGTH,
  SOCIAL_CAPTION_MAX_LENGTH,
} from '@/lib/social/copy';

const TRAVEL_TERM = /viaj/iu;
const JARGON_TERM = /tensi[óo]n|estaciones? clave|GBFS/iu;
const COMMUTE_TERM = /hora punta|entrada al trabajo|salida del trabajo|desplazamiento|commute/iu;

function withoutDisclaimer(value: string): string {
  return value.replace(getSocialFeedDisclaimer(), '');
}

describe('social copy guardrails', () => {
  it('keeps the project vocabulary and only mentions "viajes" in the legal disclaimer', () => {
    const caption = buildFeedCaption({
      hook: 'Zaragoza en bici · semana del 19 al 25 de octubre',
      facts: [
        { label: 'Distrito con más uso', value: 'Centro' },
        { label: 'Horas vacías y llenas', value: formatFrictionFact(4, 2, 20) },
      ],
      context: 'La red cerró la semana con pocas bicis en dos distritos.',
      cta: 'Explora tu barrio en localhost:3000',
    });

    expect(caption).toContain('más uso');
    expect(caption).toContain('4 h vacías (sin bicis) y 2 h llenas (sin huecos)');
    expect(caption).not.toMatch(JARGON_TERM);
    expect(withoutDisclaimer(caption)).not.toMatch(TRAVEL_TERM);
    expect(caption).toContain(getSocialFeedDisclaimer());
    expect(getSocialFeedDisclaimer()).toContain('no viajes reales');
  });

  it('uses five neutral default hashtags and accepts custom ones', () => {
    expect(buildHashtags()).toEqual([
      '#MovilidadSostenible',
      '#Bicicleta',
      '#DatosAbiertos',
      '#Zaragoza',
      '#bicipublica',
    ]);
    expect(getSocialHashtags()).toHaveLength(5);

    const caption = buildFeedCaption({ hook: 'Zaragoza en bici' });
    for (const hashtag of getSocialHashtags()) {
      expect(caption).toContain(hashtag);
    }
  });

  it('never exceeds the caption limit, even with a runaway hook', () => {
    const caption = buildFeedCaption({
      hook: 'Zaragoza en bici '.repeat(400),
      facts: Array.from({ length: 8 }, (_, index) => ({
        label: `Hecho ${index}`,
        value: 'índice de actividad '.repeat(20),
      })),
      context: 'Contexto largo '.repeat(100),
      cta: 'Explora tu barrio en localhost:3000',
    });

    expect(caption.length).toBeLessThanOrEqual(SOCIAL_CAPTION_MAX_LENGTH);
    expect(caption).toContain(getSocialFeedDisclaimer());
    for (const hashtag of getSocialHashtags()) {
      expect(caption).toContain(hashtag);
    }
  });

  it('uses non-commute framing for weekends and keeps both daily slots', () => {
    const weekday = getDayFraming('2026-10-27');
    const weekend = getDayFraming('2026-10-31');

    expect(weekday.isWeekend).toBe(false);
    expect(weekday.morningKicker).toBe('bici pública esta mañana');
    expect(weekday.afternoonKicker).toBe('bici pública esta tarde');

    expect(weekend.isWeekend).toBe(true);
    expect(weekend.morningKicker).toBe('bici pública este fin de semana');
    expect(weekend.afternoonKicker).toBe('bici pública este fin de semana · tarde');

    for (const framing of [weekday, weekend]) {
      expect(framing.morningKicker).not.toMatch(COMMUTE_TERM);
      expect(framing.afternoonKicker).not.toMatch(COMMUTE_TERM);
    }
  });

  it('builds short internal story texts without relying on Instagram captions', () => {
    const text = buildStoryText({
      slot: 'morning',
      dateKey: '2026-10-27',
      headline: '3 estaciones que suelen vaciarse, sin bicis',
      dataWindow: '07:00–08:30',
    });

    expect(text.length).toBeLessThanOrEqual(280);
    expect(text).toContain('Story de la mañana');
    expect(text).toContain('07:00–08:30');
    expect(text).toContain('localhost:3000');
    expect(text).not.toContain('#');
    expect(text).toContain(
      'utm_source=instagram&utm_medium=social&utm_campaign=morning'
    );
  });

  it('appends an attributed tracking URL with path and theme within the limit', () => {
    const text = buildStoryText({
      slot: 'feature',
      dateKey: '2026-10-27',
      headline: 'La red de Bizi esta semana',
      dataWindow: 'última semana completa',
      path: '/informes/2026-09',
      theme: 'station',
    });

    expect(text).toContain(
      'localhost:3000/informes/2026-09?utm_source=instagram&utm_medium=social&utm_campaign=feature&utm_content=station'
    );
    expect(text.length).toBeLessThanOrEqual(280);

    const long = buildStoryText({
      slot: 'morning',
      dateKey: '2026-10-27',
      headline: 'Una estación con un nombre larguísimo '.repeat(20),
      dataWindow: '07:00–08:30',
    });

    expect(long.length).toBeLessThanOrEqual(280);
    expect(long).toContain('utm_campaign=morning');
  });

  it('writes descriptive alt text without hashtags', () => {
    const alt = buildSocialAltText({
      kind: 'story',
      slot: 'morning',
      dateKey: '2026-10-27',
      headline: '3 estaciones que suelen vaciarse, sin bicis',
      facts: [
        { label: 'Estaciones sin bicis', value: 'Plaza España (Centro, 0 bicis)' },
        { label: 'En toda la red', value: '7 sin bicis y 5 sin huecos de 276 estaciones' },
      ],
      dataWindow: '07:00–08:30',
      cause: { label: 'Fiestas del Pilar' },
    });

    expect(alt).toContain('3 estaciones que suelen vaciarse, sin bicis');
    expect(alt).toContain('Plaza España');
    expect(alt).toContain('Centro');
    expect(alt).toContain('Fiestas del Pilar');
    expect(alt).toContain('estimación');
    expect(alt).not.toContain('#');
    expect(alt.length).toBeLessThanOrEqual(SOCIAL_ALT_TEXT_MAX_LENGTH);
    expect(alt).not.toMatch(TRAVEL_TERM);
  });

  it('formats week ranges across months and years deterministically', () => {
    expect(formatSocialWeekLabel('2026-10-19', '2026-10-25')).toBe(
      'semana del 19 al 25 de octubre'
    );
    expect(formatSocialWeekLabel('2026-10-26', '2026-11-01')).toBe(
      'semana del 26 de octubre al 1 de noviembre'
    );
    expect(formatSocialWeekLabel('2026-12-28', '2027-01-03')).toBe(
      'semana del 28 de diciembre de 2026 al 3 de enero de 2027'
    );
    expect(getSocialStoryFooter()).toBe('localhost:3000 · datos abiertos de bici pública Zaragoza');
  });
});

describe('lazy social copy evaluation', () => {
  it('imports without validating env and fails fast only when used', async () => {
    vi.resetModules();
    vi.stubEnv('TIMEZONE', 'Invalid/Zone');
    try {
      await expect(import('@/lib/social/copy')).resolves.toBeDefined();
      const { getSocialCopyContext } = await import('@/lib/social/copy');
      expect(() => getSocialCopyContext()).toThrow(/TIMEZONE/);
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
      const { resetInstanceConfig } = await import('@/lib/instance-config');
      const { resetSocialConfig } = await import('@/lib/social/config');
      resetInstanceConfig();
      resetSocialConfig();
    }
  });

  it('reads hashtags from SocialConfig instead of re-reading env', async () => {
    vi.stubEnv('SOCIAL_HASHTAGS', 'Uno, #Dos');
    const { resetSocialConfig } = await import('@/lib/social/config');
    resetSocialConfig();
    try {
      const { getSocialHashtags } = await import('@/lib/social/copy');
      expect(getSocialHashtags()).toEqual(['#Uno', '#Dos']);
    } finally {
      vi.unstubAllEnvs();
      resetSocialConfig();
    }
  });
});

describe('social attribution', () => {
  it('adds UTM parameters to the home link', () => {
    const url = buildSocialTrackingUrl({ slot: 'weekly' });

    expect(url).toBe(
      'localhost:3000/?utm_source=instagram&utm_medium=social&utm_campaign=weekly'
    );
  });

  it('keeps the path and adds the theme as utm_content', () => {
    const url = buildSocialTrackingUrl({
      slot: 'feature',
      theme: 'station',
      path: '/informes/2026-09',
    });

    expect(url).toBe(
      'localhost:3000/informes/2026-09?utm_source=instagram&utm_medium=social&utm_campaign=feature&utm_content=station'
    );
  });

  it('builds a readable CTA with the tracked link', () => {
    expect(
      buildSocialCta({ slot: 'monthly', path: '/informes/2026-09', label: 'Lee el informe completo en' })
    ).toBe(
      'Lee el informe completo en localhost:3000/informes/2026-09?utm_source=instagram&utm_medium=social&utm_campaign=monthly'
    );
  });
});
