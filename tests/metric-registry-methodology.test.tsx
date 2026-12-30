import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MetricRegistrySection } from '@/app/metodologia/_components/MetricRegistrySection';
import { METRIC_IDS } from '@/lib/metric-registry';

describe('Methodology metric registry section', () => {
  it('renders the registry, explicit fields and coverage states in Spanish', () => {
    const html = renderToStaticMarkup(<MetricRegistrySection locale="es" />);

    expect(html).toContain('Registro de métricas');
    expect(html).toContain('Estados de cobertura');
    expect(html).toContain('insuficiente');
    expect(html).toContain('provisional');
    expect(html).toContain('sin datos');
    expect(html).toContain('Unidad');
    expect(html).toContain('Fórmula');
    expect(html).toContain('Fuente');
    expect(html).toContain('Ventana');
    expect(html).toContain('Cobertura explícita');
    expect(html).toContain('Límites de interpretación');
    expect(html).toContain('Índice de actividad');
    expect(html).toContain('No es un recuento de viajes ni de movimientos reales');
    for (const id of METRIC_IDS) {
      expect(html).toContain(`data-metric-id="${id}"`);
    }
  });

  it('renders the same registry in English', () => {
    const html = renderToStaticMarkup(<MetricRegistrySection locale="en" />);

    expect(html).toContain('Metric registry');
    expect(html).toContain('Metric definitions, sources and coverage');
    expect(html).toContain('Coverage states');
    expect(html).toContain('insufficient');
    expect(html).toContain('no data');
    expect(html).toContain('Formula');
    expect(html).toContain('Source');
    expect(html).toContain('Window');
    expect(html).toContain('Explicit coverage');
    expect(html).toContain('Activity index');
    expect(html).not.toContain('Fórmula');
  });
});
