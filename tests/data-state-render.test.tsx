import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/i18n/use-locale', async () => {
  const { createTranslator } = await import('@/lib/i18n/messages');
  return {
    useLocale: () => 'es',
    useT: () => ({ locale: 'es', t: createTranslator('es') }),
  };
});

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { MetricEvidence } from '@/app/_components/MetricEvidence';
import { StationBestTime } from '@/app/estadisticas/estaciones/_components/StationBestTime';
import { StationDistrictComparison } from '@/app/estadisticas/estaciones/_components/StationDistrictComparison';

describe('DataStateNotice and MetricEvidence coverage states', () => {
  it('renders insufficient and provisional labels and descriptions in Spanish', () => {
    const insufficient = renderToStaticMarkup(
      <DataStateNotice state="insufficient" subject="el histórico" />
    );
    expect(insufficient).toContain('data-state="insufficient"');
    expect(insufficient).toContain('Insuficiente');
    expect(insufficient).toContain('Cobertura insuficiente');
    expect(insufficient).toContain('el histórico');

    const provisional = renderToStaticMarkup(
      <DataStateNotice state="provisional" subject="el histórico" />
    );
    expect(provisional).toContain('data-state="provisional"');
    expect(provisional).toContain('Provisional');
    expect(provisional).toContain('Datos provisionales');
  });

  it('renders the English labels and descriptions for the new states', () => {
    const insufficient = renderToStaticMarkup(
      <DataStateNotice state="insufficient" locale="en" subject="the history" />
    );
    expect(insufficient).toContain('Insufficient');
    expect(insufficient).toContain('Insufficient coverage');
    expect(insufficient).not.toContain('Insuficiente');

    const provisional = renderToStaticMarkup(
      <DataStateNotice state="provisional" locale="en" subject="the history" />
    );
    expect(provisional).toContain('Provisional');
    expect(provisional).toContain('Provisional data');
  });

  it('shows optional coverage state in MetricEvidence without changing the base contract', () => {
    const base = renderToStaticMarkup(
      <MetricEvidence type="estimado" coverage="30 días" window="abril" />
    );
    expect(base).toContain('Estimado');
    expect(base).toContain('Cobertura: 30 días');
    expect(base).toContain('Ventana: abril');

    const insufficient = renderToStaticMarkup(
      <MetricEvidence
        type="estimado"
        coverage="5 de 30 días"
        window="abril"
        state="insufficient"
        locale="es"
      />
    );
    expect(insufficient).toContain('Insuficiente');
    expect(insufficient).toContain('data-state="insufficient"');

    const provisional = renderToStaticMarkup(
      <MetricEvidence
        type="observed"
        coverage="latest snapshot"
        window="today"
        state="provisional"
        locale="en"
      />
    );
    expect(provisional).toContain('Observed');
    expect(provisional).toContain('Provisional');
    expect(provisional).toContain('period in progress');
  });

  it('renders insufficient and partial notices in station historical components', () => {
    const lowSamplePatterns = [
      {
        stationId: '1',
        dayType: 'WEEKDAY',
        hour: 8,
        bikesAvg: 5,
        anchorsAvg: 5,
        occupancyAvg: 0.5,
        sampleCount: 1,
      },
    ];
    const bestTime = renderToStaticMarkup(
      <StationBestTime patterns={lowSamplePatterns} peakHours={[]} />
    );
    expect(bestTime).toContain('data-state="insufficient"');
    expect(bestTime).toContain('Insuficiente');

    const partialPatterns = Array.from({ length: 20 }, (_, hour) => ({
      stationId: '1',
      dayType: 'WEEKDAY',
      hour,
      bikesAvg: 5,
      anchorsAvg: 5,
      occupancyAvg: 0.5,
      sampleCount: 5,
    }));
    const partialBestTime = renderToStaticMarkup(
      <StationBestTime patterns={partialPatterns} peakHours={[]} />
    );
    expect(partialBestTime).toContain('data-state="partial"');
    expect(partialBestTime).toContain('station-best-time');

    const metrics = {
      occupancy: 0.5,
      emptyShare: 0.1,
      fullShare: 0.1,
      movement: 100,
    };
    const district = renderToStaticMarkup(
      <StationDistrictComparison
        stationMetrics={metrics}
        districtName="Centro"
        peerMetrics={[metrics]}
      />
    );
    expect(district).toContain('data-state="insufficient"');
    expect(district).toContain('Insuficiente');
  });
});
