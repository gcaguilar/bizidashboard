// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { HourlyPatternsView } from '@/app/estadisticas/horarios/_components/HourlyPatternsView';
import {
  buildHourlyQuestions,
  getHourlyCopy,
} from '@/app/estadisticas/horarios/_components/hourly-copy';
import {
  buildHourlyPatternsModel,
  type HourlyRawData,
  type HourlyPeriodDays,
} from '@/app/estadisticas/horarios/_components/hourly-model';

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    navigationEvent: _navigationEvent,
    ctaEvent: _ctaEvent,
    ...props
  }: {
    children: React.ReactNode;
    href?: string;
    navigationEvent?: unknown;
    ctaEvent?: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

function rawFixture(): HourlyRawData {
  return {
    coverage: {
      firstAt: '2026-04-01T00:00:00.000Z',
      lastAt: '2026-04-05T23:00:00.000Z',
      observedDays: 5,
      observedStations: 2,
      sampleCount: 1200,
      bucketCount: 240,
    },
    hourly: [
      { hour: 8, occupancyAvg: 0.62, bikesAvg: 12.4, anchorsAvg: 7.2, demandAvg: 6.4, sampleCount: 40 },
      { hour: 9, occupancyAvg: 0.35, bikesAvg: 7.1, anchorsAvg: 12.8, demandAvg: 2.1, sampleCount: 30 },
      { hour: 17, occupancyAvg: 0.7, bikesAvg: 14.5, anchorsAvg: 5.8, demandAvg: 4.5, sampleCount: 24 },
      { hour: 18, occupancyAvg: 0.5, bikesAvg: 10.2, anchorsAvg: 9.4, demandAvg: 1.5, sampleCount: 1 },
    ],
    byDayType: [
      { dayType: 'weekday', hour: 8, occupancyAvg: 0.6, bikesAvg: 12, anchorsAvg: 8, demandAvg: 7, sampleCount: 20 },
      { dayType: 'weekday', hour: 9, occupancyAvg: 0.4, bikesAvg: 8, anchorsAvg: 12, demandAvg: 3, sampleCount: 18 },
      { dayType: 'weekend', hour: 11, occupancyAvg: 0.55, bikesAvg: 11, anchorsAvg: 9, demandAvg: 2, sampleCount: 16 },
      { dayType: 'weekend', hour: 12, occupancyAvg: 0.65, bikesAvg: 13, anchorsAvg: 7, demandAvg: 1, sampleCount: 2 },
    ],
    heatmap: [
      { dayOfWeek: 1, hour: 8, occupancyAvg: 0.6, bikesAvg: 12, anchorsAvg: 8, demandAvg: 5, sampleCount: 12 },
      { dayOfWeek: 6, hour: 12, occupancyAvg: 0.8, bikesAvg: 16, anchorsAvg: 4, demandAvg: 9, sampleCount: 10 },
      { dayOfWeek: 0, hour: 12, occupancyAvg: 0.2, bikesAvg: 4, anchorsAvg: 16, demandAvg: 1, sampleCount: 1 },
    ],
    stations: [
      {
        stationId: 's1',
        stationName: 'Plaza Uno',
        capacity: 20,
        occupancyAvg: 0.55,
        bikesAvg: 11,
        anchorsAvg: 9,
        demandAvg: 8.2,
        emptyShare: 0.02,
        fullShare: 0.04,
        sampleCount: 90,
      },
      {
        stationId: 's2',
        stationName: 'Calle Dos',
        capacity: 24,
        occupancyAvg: 0.15,
        bikesAvg: 3.6,
        anchorsAvg: 20.4,
        demandAvg: 2.4,
        emptyShare: 0.35,
        fullShare: 0.1,
        sampleCount: 80,
      },
      {
        stationId: 's3',
        stationName: 'Poco muestreada',
        capacity: 10,
        occupancyAvg: 0,
        bikesAvg: 0,
        anchorsAvg: 10,
        demandAvg: 0,
        emptyShare: 1,
        fullShare: 0,
        sampleCount: 1,
      },
    ],
  };
}

function fixtureModel(periodDays: HourlyPeriodDays = 7) {
  return buildHourlyPatternsModel({
    raw: rawFixture(),
    periodDays,
    generatedAt: '2026-04-06T10:00:00.000Z',
  });
}

describe('hourly patterns model', () => {
  it('groups 24 hours, day types and weekly heatmap using real coverage', () => {
    const model = fixtureModel(7);

    expect(model.hasData).toBe(true);
    expect(model.hourly).toHaveLength(24);
    expect(model.heatmap).toHaveLength(7 * 24);
    expect(model.coverage.observedDays).toBe(5);
    expect(model.coverage.ratio).toBeCloseTo(5 / 7, 4);
    expect(model.coverage.isPartial).toBe(true);
    expect(model.coverage.heatmapCellsReliable).toBe(2);
    expect(model.coverage.heatmapCellsWithData).toBe(3);

    // Una muestra insuficiente no se convierte en cero.
    expect(model.hourly[18]).toMatchObject({
      reliable: false,
      demandAvg: null,
      bikesAvg: null,
      sampleCount: 1,
    });
    expect(model.heatmap.find((cell) => cell.dayOfWeek === 0 && cell.hour === 12)).toMatchObject({
      reliable: false,
      occupancyAvg: null,
      sampleCount: 1,
    });
    expect(model.heatmap.find((cell) => cell.dayOfWeek === 2 && cell.hour === 3)).toMatchObject({
      reliable: false,
      sampleCount: 0,
    });

    expect(model.summary.peakActivityHour).toBe(8);
    expect(model.summary.peakBikesHour).toBe(17);
    expect(model.summary.peakAnchorsHour).toBe(9);
    expect(model.byDayType.find((entry) => entry.dayType === 'weekday')?.coveredHours).toBe(2);
    expect(model.byDayType.find((entry) => entry.dayType === 'weekend')?.coveredHours).toBe(1);
  });

  it('separates activity and availability station rankings and drops poorly sampled stations', () => {
    const model = fixtureModel(7);
    expect(model.stationsByActivity.map((station) => station.id)).toEqual(['s1', 's2']);
    expect(model.stationsByRisk.map((station) => station.id)).toEqual(['s2', 's1']);
    expect(model.stationsByActivity[0]?.demandAvg).toBe(8.2);
    expect(model.stationsByActivity[0]?.occupancyAvg).toBe(0.55);
  });

  it('builds data-backed questions and differentiates activity from availability', () => {
    const model = fixtureModel(7);
    const esCopy = getHourlyCopy('es');
    const questions = buildHourlyQuestions(model, esCopy, 'es');
    const byId = Object.fromEntries(questions.map((item) => [item.id, item]));

    expect(byId.activity?.answer).toContain('08:00');
    expect(byId.activity?.answer).toContain('6,4');
    expect(byId.bikes?.answer).toContain('17:00');
    expect(byId.anchors?.answer).toContain('09:00');
    expect(byId.weekend?.answer).toContain('laborables');
    expect(byId.difference?.answer).toContain('disponibilidad');
    expect(byId.difference?.answer).toContain('actividad');

    const enQuestions = buildHourlyQuestions(model, getHourlyCopy('en'), 'en');
    expect(enQuestions[0]?.question).toBe('When does the network move the most?');
    expect(enQuestions[0]?.answer).toContain('08:00');
  });
});

describe('hourly patterns view', () => {
  it('renders 24h profile, weekly heatmap, questions, stations and localized copy', () => {
    const model = fixtureModel(7);
    const copy = getHourlyCopy('es');
    const markup = renderToStaticMarkup(
      <HourlyPatternsView
        model={model}
        copy={copy}
        locale="es"
        selectedPeriod={7}
        onSelectPeriod={() => undefined}
      />
    );

    expect(markup).toContain('Perfil de las 24 horas');
    expect(markup).toContain('Mapa de calor semanal');
    expect(markup).toContain('Preguntas que responde este horario');
    expect(markup).toContain('Estaciones para consultar');
    expect(markup).toContain('href="/estadisticas/estaciones/s1"');
    expect(markup).toContain('href="/estadisticas/estaciones/s2"');
    expect(markup).toContain('5 de 7 días con datos');
    expect(markup).toContain('2 de 168 celdas del mapa semanal');
    expect(markup).toContain('Ver tabla de datos horarios');
    expect(markup).toContain('aria-pressed="true"');
    expect(markup).not.toContain('Poco muestreada');
  });

  it('handles periods, day type and metric controls and shows English copy', () => {
    const model = fixtureModel(7);
    const copy = getHourlyCopy('es');
    const onSelectPeriod = vi.fn();
    const { rerender } = render(
      <HourlyPatternsView
        model={model}
        copy={copy}
        locale="es"
        selectedPeriod={7}
        onSelectPeriod={onSelectPeriod}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '30 días' }));
    expect(onSelectPeriod).toHaveBeenCalledWith(30);

    fireEvent.click(screen.getByRole('button', { name: 'Fin de semana' }));
    expect(screen.getByRole('button', { name: 'Fin de semana' }).getAttribute('aria-pressed')).toBe('true');
    expect(
      screen.getByRole('img', { name: /Fin de semana.*Disponibilidad/ })
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Actividad' }));
    expect(screen.getByRole('button', { name: 'Actividad' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(/índice de actividad estimado/i)).toBeTruthy();

    rerender(
      <HourlyPatternsView
        model={model}
        copy={getHourlyCopy('en')}
        locale="en"
        selectedPeriod={7}
        onSelectPeriod={onSelectPeriod}
      />
    );
    expect(screen.getByText('24-hour profile')).toBeTruthy();
    expect(screen.getByText('Weekly heatmap')).toBeTruthy();
    expect(screen.getByText('Questions this schedule answers')).toBeTruthy();
  });
});
