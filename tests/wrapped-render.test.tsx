import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WrappedExperience } from '@/app/_components/wrapped/WrappedExperience';
import { resetInstanceConfig } from '@/lib/instance-config';
import { buildSampleWrappedPayload } from '@/lib/wrapped/sample';
import { buildWrappedPayload } from '@/lib/wrapped/build';
import { getWrappedMethodNote, type WrappedSource } from '@/lib/wrapped/types';

describe('Bizi Wrapped — render de la experiencia', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetInstanceConfig();
  });

  it('renderiza la portada y las nueve escenas con datos de ejemplo', () => {
    const payload = buildSampleWrappedPayload();
    const markup = renderToStaticMarkup(<WrappedExperience payload={payload} />);
    expect(markup).toContain('bici pública');
    expect(markup).toContain('WRAPPED');
    expect(markup).toContain('Zaragoza, este año tampoco has parado.');
    expect(markup).toContain(`Revivir nuestro ${payload.year}`);
    expect(markup).toContain('DATOS DE EJEMPLO');
    expect(markup.match(/aria-roledescription="diapositiva"/g)).toHaveLength(9);
    expect(markup).toContain('Toca o desliza');
  });

  it('uses configured brand, city, system, year and host without hardcoded strings', () => {
    vi.stubEnv('CITY', 'valencia');
    vi.stubEnv('CITY_NAME', 'Valencia');
    vi.stubEnv('SYSTEM_NAME', 'Valenbisi');
    vi.stubEnv('BRAND_NAME', 'Observa Valencia');
    vi.stubEnv('APP_URL', 'https://observa.example');
    vi.stubEnv('WRAPPED_YEAR', '2030');
    resetInstanceConfig();

    const payload = buildSampleWrappedPayload();
    expect(payload.year).toBe(2030);
    const markup = renderToStaticMarkup(<WrappedExperience payload={payload} />);

    expect(markup).toContain('Valencia, este año tampoco has parado.');
    expect(markup).toContain('Revivir nuestro 2030');
    expect(markup).toContain('observa.example');
    expect(markup).not.toMatch(/Zaragoza|DatosBizi|datosbizi\.com|2026/);
    expect(getWrappedMethodNote()).toContain('Valenbisi Valencia');
    expect(getWrappedMethodNote()).not.toContain('Bizi Zaragoza');
  });

  it('muestra una única escena honesta cuando no hay datos', () => {
    const source: WrappedSource = {
      year: buildSampleWrappedPayload().year,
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
