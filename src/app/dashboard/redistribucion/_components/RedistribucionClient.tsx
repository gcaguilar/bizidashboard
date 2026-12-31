'use client';

import { Alert } from '@/components/ui/alert';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { TrackedAnchor } from '@/app/_components/TrackedAnchor';
import {
  Select,
  SelectContent,
  SelectIcon,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { appRoutes } from '@/lib/routes';
import { captureExceptionWithContext } from '@/lib/sentry-reporting';
import { formatDateTimeLabel } from '@/lib/format';
import { buildLoginHref, useDeveloperSession } from '@/lib/use-developer-session';
import {
  buildExportClickEvent,
  buildFilterChangeEvent,
  buildQualityEvent,
  buildTabChangeEvent,
  trackEvent,
} from '@/lib/analytics';
import { DashboardPageViewTracker } from '@/app/dashboard/_components/DashboardPageViewTracker';
import { useT } from '@/lib/i18n/use-locale';
import { PageShell } from '@/components/layout/page-shell';
import {
  DEFAULT_ANALYSIS_DAYS,
  rebalancingReportQueryOptions,
} from '../rebalancing-report-query';
import { ClassificationLegend } from './ClassificationLegend';
import { RebalancingSummaryCards } from './RebalancingSummaryCards';
import { RebalancingTable } from './RebalancingTable';
import { TransferTable } from './TransferTable';
import { KpiCards } from './KpiCards';
import { RedistributionEstimatesNotice } from './RedistributionEstimatesNotice';
import { getDashboardRedistributionCopy } from './dashboard-redistribution-copy';

type Tab = 'estaciones' | 'transferencias' | 'kpis' | 'metodologia';

type TableParams = {
  sort?: string;
  filter?: string;
  search?: string;
  page?: number;
  pageSize?: number;
};

type Props = {
  districtNames: string[];
  tableParams?: TableParams;
  initialDistrict?: string;
  initialDays?: number;
  onFilterChange?: (next: { district: string; days: number }) => void;
};

const ANALYSIS_WINDOWS = [7, 15, 30, 60] as const;
// Windows past this point hit the credentialed branch of /api/rebalancing-report.
const ANONYMOUS_MAX_WINDOW_DAYS = 30;
const ALL_DISTRICTS_VALUE = '__all_districts__';

export function RedistribucionClient({
  districtNames,
  tableParams,
  initialDistrict,
  initialDays,
  onFilterChange,
}: Props) {
  const { locale } = useT();
  const copy = getDashboardRedistributionCopy(locale);
  const [activeTab, setActiveTab] = useState<Tab>('estaciones');
  const [fallbackDistrict, setFallbackDistrict] = useState<string>('');
  const [fallbackDays, setFallbackDays] = useState<number>(DEFAULT_ANALYSIS_DAYS);
  const isFilterStateControlled = onFilterChange !== undefined;
  const selectedDistrict = isFilterStateControlled
    ? initialDistrict ?? ''
    : fallbackDistrict;
  const selectedDays = isFilterStateControlled
    ? initialDays ?? DEFAULT_ANALYSIS_DAYS
    : fallbackDays;
  const session = useDeveloperSession();

  const districtFilter = selectedDistrict || null;

  const reportQuery = useQuery({
    ...rebalancingReportQueryOptions(districtFilter, selectedDays),
    // Conserva el informe anterior mientras se recalcula con los nuevos filtros.
    placeholderData: (previous) => previous,
  });

  const report = reportQuery.data;
  const isReportLoading = reportQuery.isFetching;
  const loadError = reportQuery.error ? copy.loadError : null;

  useEffect(() => {
    if (reportQuery.error) {
      captureExceptionWithContext(reportQuery.error, {
        area: 'dashboard.redistribucion',
        operation: 'refreshReport',
        extra: {
          days: selectedDays,
          district: districtFilter,
        },
      });
      trackEvent(buildQualityEvent('data_load_error', {
        surface: 'dashboard',
        routeKey: 'dashboard_redistribucion',
        source: 'redistribucion_report',
        module: 'redistribucion_report',
        operation: 'loadRebalancingReport',
        errorCategory: 'network',
        result: 'error',
      }));
    }
  }, [districtFilter, reportQuery.error, selectedDays]);

  function handleDistrictChange(value: string) {
    if (isFilterStateControlled) {
      onFilterChange?.({ district: value, days: selectedDays });
    } else {
      setFallbackDistrict(value);
    }
  }

  function handleDaysChange(value: number) {
    if (isFilterStateControlled) {
      onFilterChange?.({ district: selectedDistrict, days: value });
    } else {
      setFallbackDays(value);
    }
  }

  const isUpdatingReport = isReportLoading;

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'estaciones', label: copy.tabs.stations(report?.summary.totalStations ?? 0) },
    { id: 'transferencias', label: copy.tabs.transfers(report?.transfers.length ?? 0) },
    { id: 'kpis', label: copy.tabs.kpis },
    { id: 'metodologia', label: copy.tabs.methodology },
  ];

  return (
    <PageShell maxWidthClassName="max-w-[1280px]" className="bg-[var(--background)] sm:px-6">
      <DashboardPageViewTracker
        routeKey="dashboard_redistribucion"
        pageType="dashboard"
        template="redistribucion_report"
      />
      {/* Header */}
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--primary)]">
              {copy.estimates.badge}
            </p>
            <h1 className="text-2xl font-black text-[var(--foreground)]">{copy.title}</h1>
            <p className="mt-0.5 text-sm text-[var(--muted)]">
              {copy.subtitle(selectedDays)}{' '}
              <time dateTime={report?.generatedAt ?? ''}>
                {report ? formatDateTimeLabel(report.generatedAt) : copy.loading}
              </time>
            </p>
          </div>
          {session.status === 'authenticated' ? (
            <TrackedAnchor
              href={appRoutes.api.rebalancingReport({
                district: selectedDistrict || null,
                days: selectedDays,
                format: 'csv',
              })}
              download
              trackingEvent={buildExportClickEvent({
                surface: 'dashboard',
                routeKey: 'dashboard_redistribucion',
                source: 'redistribucion_header',
                ctaId: 'rebalancing_csv',
                entityType: 'api',
                module: 'redistribucion_export',
              })}
              className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-hover,var(--card))]"
            >
              {copy.downloadCsv}
            </TrackedAnchor>
          ) : (
            <a
              href={buildLoginHref('/dashboard/redistribucion')}
              className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-hover,var(--card))]"
              title={copy.loginTitle}
            >
              {locale === 'en' ? 'Sign in to download CSV' : 'Inicia sesión para descargar CSV'}
            </a>
          )}
        </div>

        {/* Filters */}
        <div className="mt-4 flex flex-wrap gap-3">
          <Select
            value={selectedDistrict || ALL_DISTRICTS_VALUE}
            onValueChange={(value) => {
              const nextValue = value === ALL_DISTRICTS_VALUE ? '' : value ?? '';
              trackEvent(
                buildFilterChangeEvent({
                  surface: 'dashboard',
                  routeKey: 'dashboard_redistribucion',
                  module: 'district_filter',
                  source: 'redistribucion_filters',
                  destination: nextValue ? 'filtered' : 'all',
                  filterCategory: 'district',
                })
              );
              handleDistrictChange(nextValue);
            }}
          >
            <SelectTrigger
              aria-label={copy.filters.districtAria}
              className="min-h-9 min-w-[230px] bg-[var(--card)]"
            >
              <SelectValue />
              <SelectIcon />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_DISTRICTS_VALUE}>{copy.filters.allDistricts}</SelectItem>
              {districtNames.map((d) => (
                <SelectItem key={d} value={d}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={String(selectedDays)}
            onValueChange={(value) => {
              const nextValue = Number(value);
              trackEvent(
                buildFilterChangeEvent({
                  surface: 'dashboard',
                  routeKey: 'dashboard_redistribucion',
                  module: 'analysis_window',
                  source: 'redistribucion_filters',
                  period: `${nextValue}_days`,
                })
              );
              handleDaysChange(nextValue);
            }}
          >
            <SelectTrigger
              aria-label={copy.filters.daysAria}
              className="min-h-9 min-w-[190px] bg-[var(--card)]"
            >
              <SelectValue />
              <SelectIcon />
            </SelectTrigger>
            <SelectContent>
              {ANALYSIS_WINDOWS.map((d) => {
                const needsAccount =
                  d > ANONYMOUS_MAX_WINDOW_DAYS && session.status !== 'authenticated';

                return (
                  <SelectItem key={d} value={String(d)} disabled={needsAccount}>
                    {copy.filters.daysOption(d, needsAccount)}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>

          {isUpdatingReport && (
            <span className="self-center text-xs text-[var(--muted)] animate-pulse" role="status">
              {copy.updating}
            </span>
          )}
        </div>

        <RedistributionEstimatesNotice className="mt-4" />

        {loadError ? (
          <Alert variant="warning" className="mt-4">{loadError}</Alert>
        ) : null}
      </div>

      {/* Summary cards */}
      {report ? (
        <div className="mb-6">
          <RebalancingSummaryCards summary={report.summary} />
        </div>
      ) : (
        <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-24 rounded-xl border border-[var(--border)] bg-[var(--card)] animate-pulse" />
          ))}
        </div>
      )}

      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          const isTab = tabs.some((tab) => tab.id === value);
          if (!isTab || value === activeTab) {
            return;
          }

          const nextTab = value as Tab;
          trackEvent(
            buildTabChangeEvent({
              surface: 'dashboard',
              routeKey: 'dashboard_redistribucion',
              source: 'redistribucion_tabs',
              tab: nextTab,
              module: 'redistribucion_report',
            })
          );
          setActiveTab(nextTab);
        }}
      >
        <TabsList className="mb-4 gap-1" aria-label={copy.tabs.listLabel}>
          {tabs.map((tab) => (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              className="rounded-t-lg px-4 py-2 text-sm font-medium transition-colors"
            >
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent className="space-y-6" value="estaciones">
          <ClassificationLegend />
          {report ? (
            <RebalancingTable diagnostics={report.diagnostics} initialParams={tableParams} />
          ) : (
            <div className="space-y-2">
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="h-12 rounded bg-[var(--border)] opacity-60" />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent className="space-y-6" value="transferencias">
          <RedistributionEstimatesNotice variant="compact" />
          {report ? <TransferTable transfers={report.transfers} /> : null}
        </TabsContent>

        <TabsContent className="space-y-6" value="kpis">
          <RedistributionEstimatesNotice variant="compact" />
          {report ? <KpiCards kpis={report.kpis} baseline={report.baselineComparison} /> : null}
        </TabsContent>

        <TabsContent className="space-y-6" value="metodologia">
          <MetodologiaPanel />
        </TabsContent>
      </Tabs>
    </PageShell>
  );
}

// ─── Methodology tab ─────────────────────────────────────────────────────────

function MetodologiaPanel() {
  const { locale } = useT();
  const copy = getDashboardRedistributionCopy(locale).methodology;

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 text-[var(--foreground)] shadow-[var(--shadow-soft)]">
        <h2 className="text-lg font-black text-[var(--foreground)]">{copy.title}</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">{copy.intro}</p>
      </section>
      <div className="grid gap-3 md:grid-cols-2">
        {copy.sections.map((section) => (
          <article
            key={section.title}
            className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-[var(--shadow-soft)]"
          >
            <h3 className="text-sm font-black text-[var(--foreground)]">{section.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">{section.body}</p>
          </article>
        ))}
      </div>
      <section className="grid gap-3 md:grid-cols-2">
        <article className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-[var(--shadow-soft)]">
          <h3 className="text-sm font-black text-[var(--foreground)]">{copy.permissionsTitle}</h3>
          <ul className="mt-2 space-y-1.5 text-xs text-[var(--muted)]">
            {copy.permissions.map((item) => (
              <li key={item} className="flex gap-1.5">
                <span aria-hidden="true" className="shrink-0 text-[var(--primary)]">›</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </article>
        <article className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-[var(--shadow-soft)]">
          <h3 className="text-sm font-black text-[var(--foreground)]">{copy.limitationsTitle}</h3>
          <ul className="mt-2 space-y-1.5 text-xs text-[var(--muted)]">
            {copy.limitations.map((item) => (
              <li key={item} className="flex gap-1.5">
                <span aria-hidden="true" className="shrink-0 text-[var(--warning)]">›</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </article>
      </section>
    </div>
  );
}
