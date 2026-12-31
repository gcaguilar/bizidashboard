import { createServerFn } from '@tanstack/react-start';
import { combineDataStates } from '@/lib/data-state';
import { isValidMonthKey } from '@/lib/months';
import { appRoutes } from '@/lib/routes';
import { createRootBreadcrumbs } from '@/lib/breadcrumbs';
import { formatDateLabel } from '@/lib/format';
import { buildFallbackAvailableMonths } from '@/lib/shared-data-fallbacks';
import { buildFallbackDatasetSnapshot, buildFallbackStatus } from '@/services/shared-data';
import { getBrandName, getCityName, getSiteUrl, getSystemName } from '@/lib/site';
import { getApiVersionLabel, getDatasetVersionLabel } from '@/lib/system-status';
import {
  DEVELOPER_ENDPOINTS,
  DEVELOPER_ENDPOINT_GROUPS,
  getDeveloperAcademicUses,
  getDeveloperAccessPaths,
  getDeveloperAccessPolicies,
  getDeveloperChangelog,
  getDeveloperCitation,
  getDeveloperCodeExamples,
  getDeveloperCsvDownloads,
  getDeveloperMethodologyLinks,
  getDeveloperRelatedLinks,
  getDeveloperResourceLinks,
  getDeveloperUseCases,
} from '@/app/developers/_components/developers-content';

export const getDevelopersPageData = createServerFn({ method: 'GET' }).handler(async () => {
  const { fetchAvailableDataMonths, fetchSharedDatasetSnapshot, fetchStatus } = await import('@/lib/api');
  const nowIso = new Date().toISOString();
  const consultedAtLabel = formatDateLabel(nowIso);
  const siteUrl = getSiteUrl();
  const [dataset, availableMonths, status] = await Promise.all([
    fetchSharedDatasetSnapshot().catch(() => buildFallbackDatasetSnapshot(nowIso)),
    fetchAvailableDataMonths().catch(() => buildFallbackAvailableMonths(nowIso)),
    fetchStatus().catch(() => buildFallbackStatus(nowIso)),
  ]);
  const latestMonth = availableMonths.months.filter(isValidMonthKey)[0] ?? null;
  const endpointDocs = DEVELOPER_ENDPOINTS;
  const endpointGroups = DEVELOPER_ENDPOINT_GROUPS;
  const datasetVersion = getDatasetVersionLabel(dataset);
  const apiVersion = getApiVersionLabel();
  const codeLicense = process.env.npm_package_license ?? 'GPL-3.0-only';
  const developersDataState = combineDataStates([dataset.dataState, status.dataState]);
  const datasetTemporalCoverage =
    dataset.coverage.firstRecordedAt && dataset.coverage.lastRecordedAt
      ? `${dataset.coverage.firstRecordedAt}/${dataset.coverage.lastRecordedAt}`
      : undefined;
  const codeExamples = getDeveloperCodeExamples(siteUrl);
  const curlExamples = [codeExamples.curl];
  const pythonExample = codeExamples.python;
  const jsExample = codeExamples.javascript;
  const csvDownloads = getDeveloperCsvDownloads();
  const resourceLinks = getDeveloperResourceLinks();
  const accessPaths = getDeveloperAccessPaths();
  const accessPolicies = getDeveloperAccessPolicies();
  const methodologyLinks = getDeveloperMethodologyLinks();
  const useCases = getDeveloperUseCases();
  const academicUses = getDeveloperAcademicUses();
  const relatedLinks = getDeveloperRelatedLinks();
  const brandName = getBrandName();
  const cityName = getCityName();
  const systemName = getSystemName();
  const citationText = getDeveloperCitation({
    brandName,
    cityName,
    datasetVersion,
    consultedAtLabel,
    sourceUrl: dataset.source.gbfsDiscoveryUrl,
  });
  const changelog = getDeveloperChangelog({
    apiVersion,
    datasetVersion,
    totalDays: dataset.coverage.totalDays,
    totalSamples: dataset.stats.totalSamples,
  });
  const datasetDownloadEntries = csvDownloads.map((item) => ({
    name: item.label,
    url: `${siteUrl}${item.href}`,
  }));

  return {
    siteUrl,
    cityName,
    systemName,
    brandName,
    breadcrumbs: createRootBreadcrumbs({
      label: 'API y datos abiertos',
      href: appRoutes.developers(),
    }),
    latestMonth,
    endpointDocs,
    endpointGroups,
    datasetVersion,
    apiVersion,
    codeLicense,
    developersDataState,
    datasetTemporalCoverage,
    curlExamples,
    pythonExample,
    jsExample,
    codeExamples,
    csvDownloads,
    resourceLinks,
    accessPaths,
    accessPolicies,
    methodologyLinks,
    useCases,
    academicUses,
    relatedLinks,
    citationText,
    changelog,
    datasetDownloadEntries,
    dataset,
    consultedAtLabel,
  };
});
