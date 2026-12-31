'use client';

import { useQuery } from '@tanstack/react-query';
import { getPressBriefing } from '@/server-functions/press-briefing';
import { buildPressBriefingPlaceholder } from '@/lib/press-briefing';
import { PressInsightsSection } from './PressInsightsSection';
import { PressClosedReportSection } from './PressClosedReportSection';
import { PressDownloadsSection } from './PressDownloadsSection';

type PressBriefingSectionsProps = {
  siteUrl: string;
  brandName: string;
  systemName: string;
  cityName: string;
  accessedLabel: string;
  loadedAt: string;
  socialImagePath: string;
};

/**
 * Carga diferida del briefing de prensa (descubrimientos, informe cerrado y
 * exportaciones). El loader de la ruta no espera estas fuentes: se piden al
 * cliente después de hidratar usando solo caché/snapshots sellados.
 */
export function PressBriefingSections({
  siteUrl,
  brandName,
  systemName,
  cityName,
  accessedLabel,
  loadedAt,
  socialImagePath,
}: PressBriefingSectionsProps) {
  const { data, isError } = useQuery({
    queryKey: ['press-briefing'],
    queryFn: () => getPressBriefing(),
    staleTime: 5 * 60 * 1000,
  });
  const briefing =
    data ?? buildPressBriefingPlaceholder(isError ? 'error' : 'loading', loadedAt);

  return (
    <>
      <PressInsightsSection
        briefing={briefing.insights}
        siteUrl={siteUrl}
        brandName={brandName}
        systemName={systemName}
        cityName={cityName}
        accessedLabel={accessedLabel}
      />
      <PressClosedReportSection
        report={briefing.closedReport}
        state={briefing.closedReportState}
        siteUrl={siteUrl}
        brandName={brandName}
        systemName={systemName}
        cityName={cityName}
        accessedLabel={accessedLabel}
      />
      <PressDownloadsSection
        report={briefing.closedReport}
        siteUrl={siteUrl}
        socialImagePath={socialImagePath}
        loading={!data && !isError}
      />
    </>
  );
}
