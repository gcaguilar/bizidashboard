import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { WrappedExperience } from '@/app/_components/wrapped/WrappedExperience';
import { buildSampleWrappedPayload } from '@/lib/wrapped/sample';
import { buildWrappedPayload } from '@/lib/wrapped/build';
import { WRAPPED_YEAR, type WrappedSource } from '@/lib/wrapped/types';

describe('Bizi Wrapped — render de la experiencia', () => {
  it('renderiza la portada y las nueve escenas con datos de ejemplo', () => {
    const markup = renderToStaticMarkup(
      <WrappedExperience payload={buildSampleWrappedPayload()} />
    );
    expect(markup).toContain('BIZI');
    expect(markup).toContain('WRAPPED');
    expect(markup).toContain('Zaragoza, este año tampoco has parado.');
    expect(markup).toContain('Revivir nuestro 2026');
    expect(markup).toContain('DATOS DE EJEMPLO');
    expect(markup.match(/aria-roledescription="diapositiva"/g)).toHaveLength(9);
    expect(markup).toContain('Toca o desliza');
  });

  it('muestra una única escena honesta cuando no hay datos', () => {
    const source: WrappedSource = {
      year: WRAPPED_YEAR,
      coverage: {
        firstDate: null,
        lastDate: null,
        daysWithData: 0,
        activeStations: 0,
        generatedAt: '2026-12-01T00:00:00.000Z',
      },
      daily: [],
      hourly: [],
      stations: [],
    };
    const payload = buildWrappedPayload(source, { status: 'unavailable', isSample: false });
    const markup = renderToStaticMarkup(<WrappedExperience payload={payload} />);
    expect(markup).toContain('Aquí no hay cifras inventadas.');
    expect(markup.match(/aria-roledescription="diapositiva"/g)).toHaveLength(1);
  });
});
