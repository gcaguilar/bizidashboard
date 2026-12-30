import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  DistrictMonthlyEvolutionSection,
  DistrictReliabilitySection,
} from '@/app/estadisticas/barrios/_components/DistrictInsightsSections';
import { buildDistrictProfile } from '@/lib/district-reliability';
import type { DistrictSeoRow } from '@/lib/seo-districts';

const rows: DistrictSeoRow[] = [
  {
    slug: 'centro',
    name: 'Centro',
    stationCount: 1,
    bikesAvailable: 5,
    anchorsFree: 5,
    capacity: 20,
    avgTurnover: 80,
    avgAvailabilityRisk: 3,
    topStations: [],
  },
  {
    slug: 'delicias',
    name: 'Delicias',
    stationCount: 1,
    bikesAvailable: 5,
    anchorsFree: 5,
    capacity: 20,
    avgTurnover: 60,
    avgAvailabilityRisk: 4,
    topStations: [],
  },
];

const assignments = [
  { stationId: 's1', districtSlug: 'centro' },
  { stationId: 's2', districtSlug: 'delicias' },
];

const hourlyProfiles = [
  { stationId: 's1', hour: 8, sampleCount: 40, emptyShare: 0.1, fullShare: 0.1 },
  { stationId: 's2', hour: 18, sampleCount: 40, emptyShare: 0.2, fullShare: 0.1 },
];

const monthlyDemand = Array.from({ length: 12 }, (_, index) => {
  const date = new Date(Date.UTC(2026, index, 1));
  const monthKey = date.toISOString().slice(0, 7);
  const daysInMonth = new Date(Date.UTC(2026, index + 1, 0)).getUTCDate();
  return ['s1', 's2'].map((stationId) => ({
    stationId,
    monthKey,
    demandScore: 20 * (index + 1),
    avgOccupancy: 0.4,
    sampleCount: daysInMonth * 2,
    observedDays: daysInMonth,
  }));
}).flat();

const dailyDemand = ['2026-10', '2026-11', '2026-12'].flatMap((monthKey) =>
  ['s1', 's2'].flatMap((stationId) =>
    Array.from({ length: 30 }, (_, day) => ({
      stationId,
      day: `${monthKey}-${String(day + 1).padStart(2, '0')}`,
      demandScore: 10,
      sampleCount: 2,
      avgOccupancy: 0.4,
    })),
  ),
);

function buildProfile(locale: 'es' | 'en', fallback = false) {
  const profile = buildDistrictProfile({
    districtSlug: 'centro',
    rows,
    stationDistricts: assignments,
    hourlyProfiles,
    dailyDemand,
    monthlyDemand: fallback ? [] : monthlyDemand,
    monthlyDemandAvailable: !fallback,
    criticalEpisodes: {
      s1: {
        stationId: 's1',
        avgEmptyEpisodeMinutes: 30,
        maxEmptyEpisodeMinutes: 50,
        avgFullEpisodeMinutes: 20,
        maxFullEpisodeMinutes: 90,
        episodeCount: 5,
        emptyEpisodeCount: 3,
        fullEpisodeCount: 2,
      },
    },
    criticalEpisodesAvailable: true,
    rankingPeriod: {
      start: '2026-12-01T00:00:00.000Z',
      end: '2026-12-15T00:00:00.000Z',
    },
    rankingDataAvailable: true,
    generatedAt: '2026-12-30T10:00:00.000Z',
    recordedAt: '2026-12-30T10:00:00.000Z',
    nowIso: '2026-12-30T10:00:00.000Z',
    hourlyDays: 30,
    dailyDays: 90,
    locale,
  });
  if (!profile) throw new Error('Expected profile');
  return profile;
}

describe('district extended monthly and separated reliability UI', () => {
  it('renders twelve-month status, coverage, table and chart in Spanish', () => {
    const profile = buildProfile('es');
    const monthly = renderToStaticMarkup(
      React.createElement(DistrictMonthlyEvolutionSection, {
        monthly: profile.monthly,
        districtName: profile.name,
        locale: 'es',
      }),
    );
    expect(monthly).toContain('Evolución mensual y mediana de la ciudad');
    expect(monthly).toContain('Ventana: últimos 12 meses (o máximo disponible)');
    expect(monthly).toContain('Estado: completo');
    expect(monthly).toContain('Fuente: DailyStationStat (histórico mensual, máximo 12 meses)');
    expect(monthly).toContain('Cobertura del periodo:');
    expect(monthly).toContain('meses con datos');
    expect(monthly).toContain('Actividad media diaria');
    expect(monthly).toContain('Ocupación');
    expect(monthly).toContain('Mediana ciudad');
  });

  it('renders separated empty/full episode averages, maxima, weights and period in Spanish', () => {
    const profile = buildProfile('es');
    const reliability = renderToStaticMarkup(
      React.createElement(DistrictReliabilitySection, {
        reliability: profile.reliability,
        locale: 'es',
      }),
    );
    expect(reliability).toContain('Episodios sin bicis (empty)');
    expect(reliability).toContain('Episodios sin anclajes (full)');
    expect(reliability).toContain('Sin bicis (empty): media 30 min · máxima 50 min · 3 episodios');
    expect(reliability).toContain('Sin anclajes (full): media 20 min · máxima 90 min · 2 episodios');
    expect(reliability).toContain('0,075');
    expect(reliability).toContain('Periodo: últimos 30 días');
    expect(reliability).toContain('media 70% y máxima 30%');
    expect(reliability).toContain('Cobertura horaria mínima');
  });

  it('renders the same extended surfaces in English without Spanish copy', () => {
    const profile = buildProfile('en');
    const monthly = renderToStaticMarkup(
      React.createElement(DistrictMonthlyEvolutionSection, {
        monthly: profile.monthly,
        districtName: profile.name,
        locale: 'en',
      }),
    );
    const reliability = renderToStaticMarkup(
      React.createElement(DistrictReliabilitySection, {
        reliability: profile.reliability,
        locale: 'en',
      }),
    );
    expect(monthly).toContain('Window: last 12 months (or maximum available)');
    expect(monthly).toContain('Status: complete');
    expect(monthly).toContain('Source: DailyStationStat');
    expect(monthly).toContain('Period coverage:');
    expect(monthly).toContain('Average daily activity');
    expect(reliability).toContain('Empty episodes (no bikes)');
    expect(reliability).toContain('Full episodes (no docks)');
    expect(reliability).toContain('Empty (no bikes): average 30 min · maximum 50 min · 3 episodes');
    expect(reliability).toContain('Full (no docks): average 20 min · maximum 90 min · 2 episodes');
    expect(reliability).toContain('Period: last 30 days');
    expect(reliability).toContain('average 70% and maximum 30%');
    for (const fragment of [
      'Evolución mensual',
      'Cobertura',
      'Ocupación',
      'Actividad media',
      'Últimos',
      'últimos',
      'Episodios',
      'Periodo',
      'Sin bicis',
      'Sin anclajes',
    ]) {
      expect(`${monthly}${reliability}`, fragment).not.toContain(fragment);
    }
  });

  it('shows the partial fallback notice when monthly history is unavailable', () => {
    const profile = buildProfile('es', true);
    const monthly = renderToStaticMarkup(
      React.createElement(DistrictMonthlyEvolutionSection, {
        monthly: profile.monthly,
        districtName: profile.name,
        locale: 'es',
      }),
    );
    expect(profile.monthly.status).toBe('partial');
    expect(monthly).toContain('Estado: parcial');
    expect(monthly).toContain('histórico mensual de 12 meses');
    expect(monthly).toContain('Ventana: últimos 90 días');
    expect(monthly).toContain('Fuente: demanda diaria agregada');
  });
});
