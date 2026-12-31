'use client';

import { useEffect, useState } from 'react';
import { FeedbackCta } from '@/app/_components/FeedbackCta';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { PageHeaderCard } from '@/components/layout/page-header-card';
import type { DashboardViewMode } from '@/lib/dashboard-modes';
import type { DashboardTimeWindow } from '@/lib/dashboard-search';
import { useT } from '@/lib/i18n/use-locale';
import { getDashboardCopy } from './dashboard-copy';
import { GitHubRepoButton } from './GitHubRepoButton';

type TimeWindowOption = {
  id: DashboardTimeWindow;
  label: string;
};

type DashboardHeaderProps = {
  timeWindows: TimeWindowOption[];
  activeWindowId: DashboardTimeWindow;
  onChangeWindow: (windowId: DashboardTimeWindow) => void;
  searchQuery: string;
  onChangeSearch: (value: string) => void;
  onlyWithBikes: boolean;
  onlyWithAnchors: boolean;
  onToggleOnlyWithBikes: (value: boolean) => void;
  onToggleOnlyWithAnchors: (value: boolean) => void;
  onlyFavorites?: boolean;
  onToggleOnlyFavorites?: (value: boolean) => void;
  onClearFilters?: () => void;
  filteredStationsCount: number;
  totalStationsCount: number;
  filteredOutCount: number;
  favoriteCount: number;
  activeAlertsCount: number;
  activeWindowLabel: string;
  isMobilityPreviewLoading: boolean;
  isRefreshingData: boolean;
  nearestMessage: string;
  datasetSummaryLabel: string;
  onUseGeolocation: () => void;
  canUseGeolocation: boolean;
  onJumpToNearest: () => void;
  canJumpToNearest: boolean;
  nextRefreshAt?: Date;
  refreshDurationMs?: number;
  mode?: DashboardViewMode;
};

// Keep primary dashboard sections documented here for UX contract tests:
// dashboard, stations, flow, conclusions, redistribucion, help.

export function DashboardHeader({
  timeWindows,
  activeWindowId,
  onChangeWindow,
  searchQuery,
  onChangeSearch,
  onlyWithBikes,
  onlyWithAnchors,
  onToggleOnlyWithBikes,
  onToggleOnlyWithAnchors,
  onlyFavorites = false,
  onToggleOnlyFavorites,
  onClearFilters,
  filteredStationsCount,
  totalStationsCount,
  filteredOutCount,
  favoriteCount,
  activeAlertsCount,
  activeWindowLabel,
  isMobilityPreviewLoading,
  isRefreshingData,
  nearestMessage,
  datasetSummaryLabel,
  onUseGeolocation,
  canUseGeolocation,
  onJumpToNearest,
  canJumpToNearest,
  nextRefreshAt,
  refreshDurationMs = 300_000,
  mode = 'overview',
}: DashboardHeaderProps) {
  const { locale } = useT();
  const copy = getDashboardCopy(locale);
  const [countdownMs, setCountdownMs] = useState(refreshDurationMs);
  const hasAvailabilityFilter = filteredOutCount > 0;
  const hasActiveFilters = onlyWithBikes || onlyWithAnchors || onlyFavorites;
  const searchLabel =
    locale === 'en' ? 'Search station, identifier or district' : 'Buscar estación, identificador o barrio';
  const searchPlaceholder =
    locale === 'en' ? 'Search station, ID or district...' : 'Buscar estación, ID o barrio...';
  const modeTitle =
    mode === 'overview'
      ? copy.header.title
      : locale === 'en'
        ? `View: ${copy.modes.options[mode].label}`
        : `Vista de ${copy.modes.options[mode].label.toLowerCase()}`;

  useEffect(() => {
    const targetMs = nextRefreshAt ? nextRefreshAt.getTime() : Date.now() + refreshDurationMs;
    const id = window.setInterval(() => {
      setCountdownMs(Math.max(0, targetMs - Date.now()));
    }, 1000);
    return () => window.clearInterval(id);
  }, [nextRefreshAt, refreshDurationMs]);

  const refreshProgress = ((refreshDurationMs - Math.max(0, countdownMs)) / refreshDurationMs) * 100;
  const safeMs = Math.max(0, countdownMs);
  const refreshCountdownLabel = safeMs < 60_000 ? `${Math.ceil(safeMs / 1000)}s` : `${Math.ceil(safeMs / 60_000)} min`;

  return (
    <PageHeaderCard className="rounded-2xl border-[var(--border)] bg-[var(--card)]/95 px-3 py-3 md:px-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--primary)]">
            {copy.header.eyebrow}
          </p>
          <h2 className="truncate text-lg font-black tracking-tight text-[var(--foreground)] md:text-xl">
            {modeTitle}
          </h2>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <FeedbackCta
            source="dashboard_header"
            ctaId="feedback_header_open"
            module="dashboard_header"
            className="ui-inline-action min-h-9 px-2.5 py-1.5 text-xs"
            pendingClassName="ui-inline-action min-h-9 cursor-not-allowed px-2.5 py-1.5 text-xs opacity-70"
          >
            Feedback
          </FeedbackCta>
          <GitHubRepoButton />
        </div>
      </div>

      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--muted)]">
        <span className="font-semibold text-[var(--foreground)]">
          {copy.header.stationsSummary(
            String(filteredStationsCount),
            String(totalStationsCount),
            hasAvailabilityFilter ? String(filteredOutCount) : ''
          )}
        </span>
        <span aria-hidden="true">·</span>
        <span>★ {copy.header.favoritesChip(String(favoriteCount))}</span>
        <span aria-hidden="true">·</span>
        <span>{copy.header.alertsChip(String(activeAlertsCount))}</span>
        <span aria-hidden="true">·</span>
        <span>{activeWindowLabel}</span>
      </p>

      <div className="mt-2 flex flex-col gap-2 border-t border-[var(--border)]/70 pt-2 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label={copy.header.timeWindowLabel}
          aria-busy={isMobilityPreviewLoading}
          className="flex flex-wrap items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--primary)]/8 p-0.5"
        >
          {timeWindows.map((window) => (
            <Button
              key={window.id}
              role="tab"
              aria-selected={activeWindowId === window.id}
              onClick={() => onChangeWindow(window.id)}
              variant={activeWindowId === window.id ? 'default' : 'ghost'}
              size="sm"
              className="min-h-9 rounded-md px-2.5"
            >
              {window.label}
            </Button>
          ))}
          {isMobilityPreviewLoading ? (
            <span
              role="status"
              aria-live="polite"
              className="ml-1 inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--secondary)] px-2 py-1 text-[11px] font-semibold text-[var(--muted)]"
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--primary)]"
              />
              Actualizando {activeWindowLabel.toLowerCase()}…
            </span>
          ) : null}
        </div>

        <p
          className="hidden min-w-0 truncate text-[11px] text-[var(--muted)] sm:block"
          title={datasetSummaryLabel}
        >
          {isRefreshingData ? copy.header.statusUpdating : datasetSummaryLabel}
        </p>
      </div>

      <div className="mt-2 grid gap-2 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div className="min-w-0">
          <label htmlFor="dashboard-search" className="sr-only">
            {searchLabel}
          </label>
          <Input
            id="dashboard-search"
            type="search"
            className="min-h-11 w-full border-[var(--border)] bg-[var(--secondary)] py-2"
            placeholder={searchPlaceholder}
            value={searchQuery}
            onChange={(event) => onChangeSearch(event.target.value)}
          />
        </div>

        <div
          role="group"
          aria-label={copy.header.filtersLabel}
          className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--secondary)]/60 px-1 py-0.5"
        >
          <label className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-transparent px-2 py-1.5 text-xs font-semibold text-[var(--foreground)] hover:border-[var(--border)]">
            <Checkbox
              checked={onlyWithBikes}
              onChange={(event) => onToggleOnlyWithBikes(event.target.checked)}
              className="h-4 w-4 accent-[var(--primary)]"
            />
            {copy.header.filterBikes}
          </label>
          <label className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-transparent px-2 py-1.5 text-xs font-semibold text-[var(--foreground)] hover:border-[var(--border)]">
            <Checkbox
              checked={onlyWithAnchors}
              onChange={(event) => onToggleOnlyWithAnchors(event.target.checked)}
              className="h-4 w-4 accent-[var(--primary)]"
            />
            {copy.header.filterAnchors}
          </label>
          <label className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-transparent px-2 py-1.5 text-xs font-semibold text-[var(--foreground)] hover:border-[var(--border)]">
            <Checkbox
              checked={onlyFavorites}
              onChange={(event) => onToggleOnlyFavorites?.(event.target.checked)}
              className="h-4 w-4 accent-[var(--primary)]"
            />
            {copy.header.filterFavorites}
          </label>
          {hasActiveFilters && onClearFilters ? (
            <button
              type="button"
              onClick={onClearFilters}
              className="min-h-10 shrink-0 rounded-full px-2 py-1.5 text-xs font-bold text-[var(--primary)] underline-offset-2 hover:underline"
            >
              {copy.header.clearFilters}
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)]/70 pt-2">
        <p className="min-w-0 flex-1 truncate text-[11px] text-[var(--foreground)]" title={nearestMessage}>
          {nearestMessage}
        </p>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {canJumpToNearest ? (
            <Button onClick={onJumpToNearest} variant="cta" size="sm">
              {copy.header.geolocationJump}
            </Button>
          ) : canUseGeolocation ? (
            <Button onClick={onUseGeolocation} variant="cta" size="sm">
              {copy.header.geolocationUse}
            </Button>
          ) : null}
          <div className="w-28 md:w-36">
            <div className="mb-0.5 flex items-center justify-between gap-1 text-[10px] text-[var(--muted)]">
              <span className="hidden sm:inline">{copy.header.refreshTitle}</span>
              <span>
                {isRefreshingData
                  ? copy.header.refreshUpdating
                  : copy.header.refreshNext(refreshCountdownLabel)}
              </span>
            </div>
            <Progress
              className="bg-[var(--border)]"
              value={Math.max(0, Math.min(100, refreshProgress))}
              indicatorClassName="bg-[var(--primary)] duration-500"
            />
          </div>
        </div>
      </div>
    </PageHeaderCard>
  );
}
