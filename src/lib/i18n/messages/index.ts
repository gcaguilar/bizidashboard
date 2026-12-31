import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { getInstanceConfig } from '@/lib/instance-config';
import { consentMessages } from './consent';
import { homeMessages } from './home';
import { interiorMessages } from './interior';
import { methodologyMessages } from './methodology';
import { navMessages } from './nav';
import { networkMessages } from './network';
import { productMessages } from './product';
import { stationMessages } from './station';
import { themeMessages } from './theme';

/**
 * Central dictionary. Add a new area by creating `messages/<area>.ts` and
 * spreading it below (keep one line per area so parallel edits do not clash).
 */
const spanish = {
  ...consentMessages.es,
  ...homeMessages.es,
  ...interiorMessages.es,
  ...methodologyMessages.es,
  ...navMessages.es,
  ...networkMessages.es,
  ...productMessages.es,
  ...stationMessages.es,
  ...themeMessages.es,
};

export type MessageKey = keyof typeof spanish;

const english: Partial<Record<MessageKey, string>> = {
  ...consentMessages.en,
  ...homeMessages.en,
  ...interiorMessages.en,
  ...methodologyMessages.en,
  ...navMessages.en,
  ...networkMessages.en,
  ...productMessages.en,
  ...stationMessages.en,
  ...themeMessages.en,
};

const CATALOGS: Record<Locale, Partial<Record<MessageKey, string>>> = {
  es: spanish,
  en: english,
};

export type MessageParams = Record<string, string | number>;

function interpolate(template: string, params?: MessageParams): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}

function defaultMessageParams(): MessageParams {
  try {
    const config = getInstanceConfig();
    return {
      brand: config.brandName,
      city: config.cityName,
      system: config.systemName,
      sourceUrl: config.gbfsDiscoveryUrl,
    };
  } catch {
    return { brand: 'BiciDashboard', city: 'Zaragoza', system: 'bici pública', sourceUrl: '' };
  }
}

/** Translates `key`; a missing English entry falls back to Spanish. */
export function translate(locale: Locale, key: MessageKey, params?: MessageParams): string {
  const template = CATALOGS[locale][key] ?? spanish[key];
  return interpolate(template, { ...defaultMessageParams(), ...params });
}

export type Translator = (key: MessageKey, params?: MessageParams) => string;

export function createTranslator(locale: Locale = DEFAULT_LOCALE): Translator {
  return (key, params) => translate(locale, key, params);
}

/** Exposed for tests (catalog completeness / placeholder parity). */
export const MESSAGE_CATALOGS = { es: spanish, en: english } as const;
