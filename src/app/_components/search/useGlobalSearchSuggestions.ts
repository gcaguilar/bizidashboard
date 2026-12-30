import { useEffect, useMemo, useRef, useState } from 'react';
import { isGrowthCity } from '@/lib/growth-city';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { useLocale } from '@/lib/i18n/use-locale';
import { searchHeaderContent, type HeaderSearchResult } from '@/server-functions/global-search';

export const GLOBAL_SEARCH_MIN_QUERY_LENGTH = 2;
export const GLOBAL_SEARCH_DEBOUNCE_MS = 200;

export type GlobalSuggestionGroup = 'destinations' | 'events' | 'insights';

export type GlobalSearchSuggestion = {
  id: string;
  group: GlobalSuggestionGroup;
  title: string;
  description: string;
  href: string;
};

const GROWTH_GROUPS: readonly GlobalSuggestionGroup[] = ['destinations', 'events', 'insights'];
const NON_GROWTH_GROUPS: readonly GlobalSuggestionGroup[] = ['insights'];

function normalizeKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase()
    .trim();
}

function isGlobalSuggestionGroup(value: string): value is GlobalSuggestionGroup {
  return value === 'destinations' || value === 'events' || value === 'insights';
}

/**
 * Filtra la respuesta de `searchHeaderContent` a los grupos globales de la
 * portada. Estaciones y barrios locales siguen viniendo de la red en vivo para
 * no duplicarlos; destinos y acontecimientos solo existen en ciudades growth.
 */
export function filterGlobalSearchSuggestions(
  results: readonly HeaderSearchResult[],
  growthCity: boolean,
): GlobalSearchSuggestion[] {
  const allowedGroups = new Set<GlobalSuggestionGroup>(
    growthCity ? GROWTH_GROUPS : NON_GROWTH_GROUPS,
  );
  const seenIds = new Set<string>();
  const seenHrefs = new Set<string>();
  const seenTitles = new Set<string>();
  const filtered: GlobalSearchSuggestion[] = [];

  for (const result of results) {
    if (!isGlobalSuggestionGroup(result.group) || !allowedGroups.has(result.group)) {
      continue;
    }

    const titleKey = normalizeKey(result.title);
    const hrefKey = result.href.trim();
    if (
      !result.id ||
      !hrefKey ||
      seenIds.has(result.id) ||
      seenHrefs.has(hrefKey) ||
      (titleKey.length > 0 && seenTitles.has(titleKey))
    ) {
      continue;
    }

    seenIds.add(result.id);
    seenHrefs.add(hrefKey);
    if (titleKey.length > 0) {
      seenTitles.add(titleKey);
    }

    filtered.push({
      id: result.id,
      group: result.group,
      title: result.title,
      description: result.description,
      href: result.href,
    });
  }

  return filtered;
}

type GlobalSuggestionsState = {
  query: string;
  locale: Locale;
  results: GlobalSearchSuggestion[];
};

const EMPTY_STATE: GlobalSuggestionsState = {
  query: '',
  locale: DEFAULT_LOCALE,
  results: [],
};

/**
 * Sugerencias globales de portada con debounce y descarte de respuestas
 * obsoletas. Solo consulta `searchHeaderContent` cuando la consulta tiene 2+
 * caracteres y la función está activada.
 */
export function useGlobalSearchSuggestions(query: string, enabled: boolean) {
  const locale = useLocale();
  const trimmedQuery = query.trim();
  const active = enabled && trimmedQuery.length >= GLOBAL_SEARCH_MIN_QUERY_LENGTH;
  const requestIdRef = useRef(0);
  const [state, setState] = useState<GlobalSuggestionsState>(EMPTY_STATE);

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    if (!active) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      searchHeaderContent({ data: { q: trimmedQuery, locale } })
        .then((results) => {
          if (cancelled || requestId !== requestIdRef.current) {
            return;
          }
          setState({
            query: trimmedQuery,
            locale,
            results: filterGlobalSearchSuggestions(results, isGrowthCity()),
          });
        })
        .catch(() => {
          if (cancelled || requestId !== requestIdRef.current) {
            return;
          }
          setState({ query: trimmedQuery, locale, results: [] });
        });
    }, GLOBAL_SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, locale, trimmedQuery]);

  const results = useMemo(
    () =>
      active && state.query === trimmedQuery && state.locale === locale
        ? state.results
        : [],
    [active, locale, state, trimmedQuery],
  );
  const loading =
    active && (state.query !== trimmedQuery || state.locale !== locale);

  return { results, loading, active };
}
