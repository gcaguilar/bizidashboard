'use client';

import { useLocation, useNavigate } from '@tanstack/react-router';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { fetchStations } from '@/lib/fetch-stations';
import { useT } from '@/lib/i18n/use-locale';
import type { MessageKey } from '@/lib/i18n/messages';
import { appRoutes } from '@/lib/routes';
import type { DistrictOption } from '@/server-functions/home';
import { useFavoriteStations } from '@/lib/use-favorite-stations';
import {
  buildSearchClearEvent,
  buildSearchNoResultsEvent,
  buildSearchResultSelectEvent,
  buildSearchResultsViewEvent,
  buildSearchSubmitEvent,
  resolveRouteKeyFromPathname,
  trackEvent,
  type AnalyticsEntityType,
} from '@/lib/analytics';
import {
  useGlobalSearchSuggestions,
  type GlobalSearchSuggestion,
  type GlobalSuggestionGroup,
} from '@/app/_components/search/useGlobalSearchSuggestions';

const MAX_SUGGESTIONS = 8;
const MAX_LOCAL_STATION_SUGGESTIONS = 5;
const MAX_DISTRICT_SUGGESTIONS = 3;
const MAX_GLOBAL_SUGGESTIONS = 4;
const MAX_COMBINED_SUGGESTIONS = 12;

const GLOBAL_GROUP_LABEL_KEYS: Record<GlobalSuggestionGroup, MessageKey> = {
  destinations: 'home.search.kind.destination',
  events: 'home.search.kind.event',
  insights: 'home.search.kind.insight',
};

export type StationSuggestion = {
  id: string;
  name: string;
  bikesAvailable: number;
};

type SearchSuggestion =
  | { kind: 'station'; station: StationSuggestion }
  | { kind: 'district'; district: DistrictOption }
  | { kind: 'global'; suggestion: GlobalSearchSuggestion };

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

type PublicSearchFormProps = {
  className?: string;
  placeholder?: string;
  defaultQuery?: string;
  buttonLabel?: string;
  /** Etiqueta visible del campo (por defecto, "Buscar estación"). */
  label?: string;
  eventSource?: string;
  /** Fuente de sugerencias ya resuelta (p. ej. la portada); evita el fetch a /api/stations. */
  stations?: StationSuggestion[];
  /** Barrios sugeridos además de estaciones cuando la consulta tiene 2+ caracteres. */
  districts?: DistrictOption[];
  /**
   * Añade sugerencias globales de destinos, acontecimientos y descubrimientos
   * (además de las estaciones y barrios locales). En la portada se activa por
   * defecto al recibir estaciones; en otros buscadores puede activarse aparte.
   */
  globalSuggestions?: boolean;
};

export function PublicSearchForm({
  className,
  placeholder,
  defaultQuery = '',
  buttonLabel,
  label,
  eventSource = 'public_search',
  stations,
  districts,
  globalSuggestions,
}: PublicSearchFormProps) {
  const { t } = useT();
  const pathname = useLocation().pathname;
  const routeKey = resolveRouteKeyFromPathname(pathname);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const blurTimerRef = useRef<NodeJS.Timeout | undefined>(undefined);
  const rawId = useId();
  const idPrefix = `public-search-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const inputId = `${idPrefix}-input`;
  const listboxId = `${idPrefix}-listbox`;
  const labelId = `${idPrefix}-label`;
  const optionId = (index: number) => `${idPrefix}-option-${index}`;

  const [query, setQuery] = useState(defaultQuery);
  const [fetchedStations, setFetchedStations] = useState<StationSuggestion[]>([]);
  const [isFocused, setIsFocused] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const { favoriteStationIds: favoriteIds } = useFavoriteStations();

  const suggestionPool = stations ?? fetchedStations;
  const globalSuggestionsEnabled =
    globalSuggestions ?? (stations != null || eventSource === 'home_search');
  const searchType = globalSuggestionsEnabled
    ? 'home_unified_suggestions'
    : 'station_district_suggestions';
  const {
    results: globalResults,
    loading: globalLoading,
    active: globalActive,
  } = useGlobalSearchSuggestions(query, globalSuggestionsEnabled);

  const suggestions = useMemo<SearchSuggestion[]>(() => {
    const trimmedQuery = query.trim();
    if (trimmedQuery.length < 2) {
      return [];
    }

    const q = trimmedQuery.toLowerCase();
    const normalizedQuery = normalizeSearchText(trimmedQuery);
    const stationMatches = suggestionPool.filter(
      (s) =>
        normalizeSearchText(s.name).includes(normalizedQuery) ||
        s.id.toLowerCase().includes(q),
    );
    const sortedStations = [...stationMatches].sort((a, b) => {
      const aFav = favoriteIds.includes(a.id) ? 1 : 0;
      const bFav = favoriteIds.includes(b.id) ? 1 : 0;
      return bFav - aFav;
    });

    const stationSuggestions: SearchSuggestion[] = sortedStations
      .slice(0, globalSuggestionsEnabled ? MAX_LOCAL_STATION_SUGGESTIONS : MAX_SUGGESTIONS)
      .map((station) => ({ kind: 'station', station }));

    const districtMatches = (districts ?? []).filter((district) =>
      normalizeSearchText(district.name).includes(normalizedQuery),
    );
    const districtSuggestions: SearchSuggestion[] = (globalSuggestionsEnabled
      ? districtMatches.slice(0, MAX_DISTRICT_SUGGESTIONS)
      : districtMatches
    ).map((district) => ({ kind: 'district', district }));

    const localTitles = new Set<string>([
      ...stationSuggestions.map((item) =>
        normalizeSearchText(item.kind === 'station' ? item.station.name : ''),
      ),
      ...districtSuggestions.map((item) =>
        normalizeSearchText(item.kind === 'district' ? item.district.name : ''),
      ),
    ]);
    const seenGlobalTitles = new Set<string>();
    const seenGlobalHrefs = new Set<string>();
    const globalSuggestionItems: SearchSuggestion[] = [];

    if (globalSuggestionsEnabled) {
      for (const suggestion of globalResults) {
        if (globalSuggestionItems.length >= MAX_GLOBAL_SUGGESTIONS) {
          break;
        }

        const titleKey = normalizeSearchText(suggestion.title);
        if (
          localTitles.has(titleKey) ||
          seenGlobalTitles.has(titleKey) ||
          seenGlobalHrefs.has(suggestion.href)
        ) {
          continue;
        }

        seenGlobalTitles.add(titleKey);
        seenGlobalHrefs.add(suggestion.href);
        globalSuggestionItems.push({ kind: 'global', suggestion });
      }
    }

    return [
      ...stationSuggestions,
      ...districtSuggestions,
      ...globalSuggestionItems,
    ].slice(0, globalSuggestionsEnabled ? MAX_COMBINED_SUGGESTIONS : MAX_SUGGESTIONS);
  }, [
    query,
    suggestionPool,
    favoriteIds,
    districts,
    globalResults,
    globalSuggestionsEnabled,
  ]);
  const showSuggestions = isFocused && suggestions.length > 0;

  const lastSearchSignatureRef = useRef<string | null>(null);
  useEffect(() => {
    if (query.trim().length < 2) {
      lastSearchSignatureRef.current = null;
      return;
    }

    if (globalLoading) {
      return;
    }

    const signature = `${query}|${suggestions.length > 0}|${searchType}`;
    if (lastSearchSignatureRef.current === signature) {
      return;
    }
    lastSearchSignatureRef.current = signature;

    const section = 'suggestions';
    const analyticsBase = {
      surface: 'public' as const,
      routeKey,
      source: eventSource,
      searchType,
      section,
    };

    if (suggestions.length > 0) {
      trackEvent(buildSearchResultsViewEvent({
        ...analyticsBase,
        resultsCount: suggestions.length,
      }));
      return;
    }

    trackEvent(buildSearchNoResultsEvent({
      ...analyticsBase,
      queryLength: query.trim().length,
    }));
  }, [eventSource, globalLoading, query, routeKey, searchType, suggestions.length]);

  useEffect(() => {
    if (stations) {
      return;
    }

    const controller = new AbortController();
    fetchStations({ signal: controller.signal })
      .then((fetched) => {
        if (fetched.length > 0) setFetchedStations(fetched);
      })
      .catch(() => {})
    return () => controller.abort();
  }, [stations]);

  useEffect(() => {
    return () => clearTimeout(blurTimerRef.current);
  }, []);

  const selectSuggestion = useCallback(
    (suggestion: SearchSuggestion) => {
      let entityType: AnalyticsEntityType | undefined;
      if (suggestion.kind === 'station') {
        entityType = 'station';
      } else if (suggestion.kind === 'district') {
        entityType = 'district';
      }

      trackEvent(buildSearchResultSelectEvent({
        surface: 'public',
        routeKey,
        source: eventSource,
        searchType,
        ...(entityType ? { entityType } : {}),
        section: 'suggestions',
        action: 'navigate',
      }));
      setIsFocused(false);
      setQuery('');
      setSelectedIndex(-1);

      if (suggestion.kind === 'global') {
        const [path, hash] = suggestion.suggestion.href.split('#');
        void navigate({ to: path, hash: hash || undefined });
        return;
      }

      if (suggestion.kind === 'district') {
        void navigate({ to: appRoutes.districtDetail(suggestion.district.slug) });
        return;
      }

      void navigate({ to: appRoutes.stationDetail(suggestion.station.id) });
    },
    [eventSource, navigate, routeKey, searchType],
  );

  const trackSearchClear = () => {
    trackEvent(buildSearchClearEvent({
      surface: 'public',
      routeKey,
      source: eventSource,
      searchType,
      section: 'suggestions',
    }));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (query.length > 0) {
        trackSearchClear();
        setQuery('');
      }
      setIsFocused(false);
      setSelectedIndex(-1);
      return;
    }

    if (!showSuggestions || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setSelectedIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setSelectedIndex(suggestions.length - 1);
    } else if (e.key === 'Enter' && selectedIndex >= 0 && selectedIndex < suggestions.length) {
      e.preventDefault();
      selectSuggestion(suggestions[selectedIndex]);
    }
  };

  const trackSubmit = (form: HTMLFormElement) => {
    const raw = new FormData(form).get('q');
    const q = (typeof raw === 'string' ? raw : '').trim();
    trackEvent(
      buildSearchSubmitEvent({
        surface: 'public',
        routeKey,
        source: eventSource,
        searchType,
        queryLength: q.length,
      }),
    );
  };

  const activeOptionId =
    showSuggestions && selectedIndex >= 0 && selectedIndex < suggestions.length
      ? optionId(selectedIndex)
      : undefined;

  return (
    <form
      action={appRoutes.explore()}
      method="get"
      onSubmit={(event) => {
        trackSubmit(event.currentTarget);
      }}
      className={`flex flex-col gap-2 rounded-2xl border border-[var(--border)] bg-[var(--secondary)] p-3 ${className ?? ''}`.trim()}
    >
      <label id={labelId} htmlFor={inputId} className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
        {label ?? t('home.search.label')}
      </label>
      <div className="relative flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1">
          <Input
            ref={inputRef}
            id={inputId}
            name="q"
            type="search"
            role="combobox"
            value={query}
            placeholder={placeholder ?? t('home.search.placeholder')}
            autoComplete="off"
            aria-autocomplete="list"
            aria-haspopup="listbox"
            aria-expanded={showSuggestions}
            aria-controls={showSuggestions ? listboxId : undefined}
            aria-activedescendant={activeOptionId}
            aria-busy={globalActive && globalLoading ? true : undefined}
            onChange={(e) => {
              const nextQuery = e.target.value;
              if (query.length > 0 && nextQuery.length === 0) {
                trackSearchClear();
              }
              setQuery(nextQuery);
              setSelectedIndex(-1);
              setIsFocused(true);
            }}
            onFocus={() => {
              clearTimeout(blurTimerRef.current);
              setIsFocused(true);
            }}
            onBlur={() => {
              const timer = setTimeout(() => setIsFocused(false), 150);
              blurTimerRef.current = timer;
            }}
            onKeyDown={handleKeyDown}
            className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm text-[var(--foreground)] outline-none placeholder:text-[var(--muted)] focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
          />
          {showSuggestions && (
            <ul
              ref={listRef}
              id={listboxId}
              role="listbox"
              aria-labelledby={labelId}
              aria-busy={globalActive && globalLoading ? true : undefined}
              className="absolute left-0 right-0 top-full z-50 mt-1 max-h-72 touch-pan-y overflow-auto overscroll-contain rounded-xl border border-[var(--border)] bg-[var(--card)] shadow-lg"
            >
              {suggestions.map((suggestion, i) => (
                <li
                  key={
                    suggestion.kind === 'station'
                      ? `station-${suggestion.station.id}`
                      : suggestion.kind === 'district'
                        ? `district-${suggestion.district.slug}`
                        : `global-${suggestion.suggestion.id}`
                  }
                  id={optionId(i)}
                  role="option"
                  aria-selected={i === selectedIndex}
                  onPointerDown={(e) => {
                    if (e.pointerType === 'mouse') {
                      return;
                    }
                    e.preventDefault();
                    selectSuggestion(suggestion);
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectSuggestion(suggestion);
                  }}
                  onMouseEnter={() => setSelectedIndex(i)}
                  className={`flex min-h-11 touch-manipulation cursor-pointer items-center justify-between px-3 py-2 text-sm transition-colors ${
                    i === selectedIndex
                      ? 'bg-[var(--primary)]/10 text-[var(--primary)]'
                      : 'text-[var(--foreground)] hover:bg-[var(--secondary)]'
                  }`}
                >
                  {suggestion.kind === 'station' ? (
                    <>
                      <span className="truncate">
                        {favoriteIds.includes(suggestion.station.id) && (
                          <span className="mr-1 text-[var(--warning)]" aria-label={t('home.search.favorite')}>★</span>
                        )}
                        {suggestion.station.name}{' '}
                        <span className="text-[11px] text-[var(--muted)]">(#{suggestion.station.id})</span>
                      </span>
                      <span className="ml-2 shrink-0 text-xs text-[var(--muted)]">
                        {suggestion.station.bikesAvailable} <span className="text-[10px]">{t('home.search.bikes')}</span>
                      </span>
                    </>
                  ) : suggestion.kind === 'district' ? (
                    <>
                      <span className="truncate">{suggestion.district.name}</span>
                      <span className="ml-2 shrink-0 text-[10px] uppercase text-[var(--muted)] border rounded px-1">
                        {t('home.search.district')}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{suggestion.suggestion.title}</span>
                        {suggestion.suggestion.description ? (
                          <span className="block truncate text-xs text-[var(--muted)]">
                            {suggestion.suggestion.description}
                          </span>
                        ) : null}
                      </span>
                      <span className="ml-2 shrink-0 rounded border px-1 text-[10px] uppercase text-[var(--muted)]">
                        {t(GLOBAL_GROUP_LABEL_KEYS[suggestion.suggestion.group])}
                      </span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
        <Button type="submit" variant="default" className="min-h-11 shrink-0 whitespace-nowrap px-5">
          {buttonLabel ?? t('home.search.button')}
        </Button>
      </div>
    </form>
  );
}
