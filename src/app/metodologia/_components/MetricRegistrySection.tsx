'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Locale } from '@/lib/i18n/locales';
import {
  getCoverageStateLegend,
  getMetricCategoryLabel,
  getMetricRegistry,
  getMetricVocabulary,
} from '@/lib/metric-registry';
import {
  coverageStateAnchorId,
  formatMetricPermalinkLabel,
  formatMetricResultsCount,
  getMethodologyCopy,
  METHODOLOGY_ANCHORS,
  metricAnchorId,
  SIMPLE_METRIC_EXPLANATIONS,
} from './methodology-copy';

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function MetricRegistrySection({ locale }: { locale: Locale }) {
  const copy = getMethodologyCopy(locale).registry;
  const metrics = useMemo(() => getMetricRegistry(locale), [locale]);
  const coverageStates = useMemo(() => getCoverageStateLegend(locale), [locale]);
  const { terms, activityUnits } = useMemo(() => getMetricVocabulary(locale), [locale]);
  const vocabularyItems = [terms.dataStatus, terms.networkBalance, terms.operationalSignal, terms.estimate];
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const rawId = useId();
  const inputId = `metric-search-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const hintId = `${inputId}-hint`;

  const searchableMetrics = useMemo(
    () =>
      metrics.map((metric) => ({
        metric,
        haystack: normalizeSearchText(
          [
            metric.id,
            metric.name,
            metric.evidenceLabel,
            getMetricCategoryLabel(metric.category, locale),
            metric.unit,
            metric.formula,
            metric.source,
            metric.window,
            metric.coverage.formattedThresholds,
            metric.coverage.notes,
            ...metric.limitations,
            SIMPLE_METRIC_EXPLANATIONS[metric.id]?.[locale] ?? '',
          ].join(' '),
        ),
      })),
    [locale, metrics],
  );

  const normalizedQuery = normalizeSearchText(query.trim());
  const queryTokens = normalizedQuery.split(/\s+/).filter(Boolean);
  const visibleMetrics =
    queryTokens.length === 0
      ? metrics
      : searchableMetrics
          .filter(({ haystack }) => queryTokens.every((token) => haystack.includes(token)))
          .map(({ metric }) => metric);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (event.key !== '/') {
        return;
      }
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName;
      if (
        tagName === 'INPUT' ||
        tagName === 'TEXTAREA' ||
        tagName === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <section id={METHODOLOGY_ANCHORS.registry} className="scroll-mt-28 space-y-4" aria-labelledby="metric-registry-title">
      <div className="ui-section-card">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
          {copy.eyebrow}
        </p>
        <h2
          id="metric-registry-title"
          className="mt-1 text-xl font-black leading-tight text-[var(--foreground)]"
        >
          {copy.title}
        </h2>
        <p className="mt-2 max-w-4xl text-sm leading-6 text-[var(--muted)]">{copy.intro}</p>
      </div>

      <section
        id={METHODOLOGY_ANCHORS.coverage}
        className="ui-section-card scroll-mt-28"
        aria-labelledby="coverage-states-title"
      >
        <h3
          id="coverage-states-title"
          className="text-lg font-black text-[var(--foreground)]"
        >
          {copy.coverageTitle}
        </h3>
        <p className="mt-1 max-w-4xl text-sm leading-6 text-[var(--muted)]">
          {copy.coverageIntro}
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {coverageStates.map((state) => (
            <article
              key={state.state}
              id={coverageStateAnchorId(state.state)}
              className="ui-surface-block scroll-mt-28"
              data-coverage-state={state.state}
            >
              <p className="text-sm font-semibold text-[var(--foreground)]">{state.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                {state.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section
        id={METHODOLOGY_ANCHORS.vocabulary}
        className="ui-section-card scroll-mt-28"
        aria-labelledby="metric-vocabulary-title"
      >
        <h3
          id="metric-vocabulary-title"
          className="text-lg font-black text-[var(--foreground)]"
        >
          {copy.vocabularyTitle}
        </h3>
        <p className="mt-1 max-w-4xl text-sm leading-6 text-[var(--muted)]">
          {copy.vocabularyIntro}
        </p>
        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {vocabularyItems.map((item) => (
            <article key={item.label} className="ui-surface-block">
              <p className="text-sm font-semibold text-[var(--foreground)]">{item.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                {item.definition}
              </p>
            </article>
          ))}
        </div>
        <div className="ui-surface-block mt-3">
          <p className="text-sm font-semibold text-[var(--foreground)]">
            {copy.activityUnitsLabel}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
            {activityUnits.tooltip}
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {activityUnits.total} · {activityUnits.perDay} · {activityUnits.perMonth}
          </p>
        </div>
      </section>

      <section
        id={METHODOLOGY_ANCHORS.metrics}
        className="ui-section-card scroll-mt-28"
        aria-labelledby="metric-registry-list-title"
      >
        <h3
          id="metric-registry-list-title"
          className="text-lg font-black text-[var(--foreground)]"
        >
          {copy.registryTitle}
        </h3>
        <p className="mt-1 max-w-4xl text-sm leading-6 text-[var(--muted)]">
          {copy.registryIntro}
        </p>

        <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-3">
          <label
            htmlFor={inputId}
            className="block text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]"
          >
            {copy.searchLabel}
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              id={inputId}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && query) {
                  event.preventDefault();
                  setQuery('');
                }
              }}
              placeholder={copy.searchPlaceholder}
              autoComplete="off"
              spellCheck={false}
              aria-keyshortcuts="/"
              aria-describedby={hintId}
              aria-controls={visibleMetrics.length > 0 ? 'fichas-metricas-list' : undefined}
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm text-[var(--foreground)] outline-none placeholder:text-[var(--muted)] focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="ui-secondary-button min-h-11"
              >
                {copy.clearSearch}
              </button>
            ) : null}
          </div>
          <p id={hintId} className="mt-2 text-xs text-[var(--muted)]">
            {copy.searchHint}
          </p>
          <p role="status" aria-live="polite" className="mt-1 text-xs font-semibold text-[var(--muted)]">
            {formatMetricResultsCount(copy.resultsCount, visibleMetrics.length, metrics.length)}
          </p>
        </div>

        {visibleMetrics.length === 0 ? (
          <div className="ui-surface-block mt-4">
            <p className="text-sm font-semibold text-[var(--foreground)]">
              {copy.noResultsTitle}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              {copy.noResultsBody}
            </p>
          </div>
        ) : (
          <div id="fichas-metricas-list" className="mt-4 grid gap-4 lg:grid-cols-2">
            {visibleMetrics.map((metric) => {
              const anchor = metricAnchorId(metric.id);
              const simpleExplanation = SIMPLE_METRIC_EXPLANATIONS[metric.id]?.[locale] ?? '';
              return (
                <article
                  key={metric.id}
                  id={anchor}
                  className="ui-surface-block scroll-mt-28 flex flex-col gap-3"
                  data-metric-id={metric.id}
                  aria-labelledby={`${anchor}-title`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4
                        id={`${anchor}-title`}
                        className="text-base font-black leading-snug text-[var(--foreground)]"
                      >
                        {metric.name}
                      </h4>
                      <span className="ui-chip">{metric.evidenceLabel}</span>
                      <span className="ui-chip">
                        {getMetricCategoryLabel(metric.category, locale)}
                      </span>
                    </div>
                    <a
                      href={`#${anchor}`}
                      aria-label={formatMetricPermalinkLabel(copy.permalinkLabel, metric.name)}
                      title={formatMetricPermalinkLabel(copy.permalinkLabel, metric.name)}
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--card)] text-sm font-black text-[var(--muted)] transition hover:border-[var(--primary)] hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--secondary)]"
                    >
                      #
                    </a>
                  </div>

                  <div>
                    <p className="stat-label">{copy.simpleLabel}</p>
                    <p className="mt-1 text-sm leading-6 text-[var(--foreground)]">
                      {simpleExplanation}
                    </p>
                  </div>

                  <details className="rounded-xl border border-[var(--border)] bg-[var(--card)]">
                    <summary className="min-h-11 cursor-pointer rounded-xl px-3 py-2 text-sm font-semibold text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--secondary)]">
                      {copy.technicalDetail}
                      <span className="ml-2 text-xs font-normal text-[var(--muted)]">
                        {copy.technicalDetailHint}
                      </span>
                    </summary>
                    <dl className="grid gap-3 border-t border-[var(--border)] px-3 py-3 text-xs leading-relaxed sm:grid-cols-2">
                      <div>
                        <dt className="font-semibold text-[var(--foreground)]">{copy.unitLabel}</dt>
                        <dd className="text-[var(--muted)]">{metric.unit}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[var(--foreground)]">{copy.sourceLabel}</dt>
                        <dd className="text-[var(--muted)]">{metric.source}</dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="font-semibold text-[var(--foreground)]">{copy.formulaLabel}</dt>
                        <dd className="text-[var(--muted)]">{metric.formula}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[var(--foreground)]">{copy.windowLabel}</dt>
                        <dd className="text-[var(--muted)]">{metric.window}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[var(--foreground)]">
                          {copy.coverageLabel}
                        </dt>
                        <dd className="text-[var(--muted)]">
                          {metric.coverage.formattedThresholds} {metric.coverage.notes}
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="font-semibold text-[var(--foreground)]">
                          {copy.limitsLabel}
                        </dt>
                        <dd>
                          <ul className="list-disc space-y-1 pl-4 text-[var(--muted)]">
                            {metric.limitations.map((limit) => (
                              <li key={limit}>{limit}</li>
                            ))}
                          </ul>
                        </dd>
                      </div>
                    </dl>
                  </details>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </section>
  );
}
