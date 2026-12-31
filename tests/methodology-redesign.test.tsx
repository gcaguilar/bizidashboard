// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { MetricRegistrySection } from '@/app/metodologia/_components/MetricRegistrySection';
import { MethodologySectionNav } from '@/app/metodologia/_components/MethodologySectionNav';
import {
  getMethodologyCopy,
  getMethodologyRelatedLinks,
  METHODOLOGY_ANCHORS,
  metricAnchorId,
  SIMPLE_METRIC_EXPLANATIONS,
} from '@/app/metodologia/_components/methodology-copy';
import {
  getCoverageStateLegend,
  getMetricById,
  METRIC_IDS,
} from '@/lib/metric-registry';

afterEach(() => {
  cleanup();
});

describe('methodology copy module', () => {
  it('covers every registry metric with a plain-language explanation in both locales', () => {
    for (const id of METRIC_IDS) {
      const explanation = SIMPLE_METRIC_EXPLANATIONS[id];
      expect(explanation, id).toBeDefined();
      expect(explanation.es.trim().length, id).toBeGreaterThan(20);
      expect(explanation.en.trim().length, id).toBeGreaterThan(20);
      expect(explanation.en, id).not.toBe(explanation.es);
    }
  });

  it('has Spanish and English labels for navigation, search, details and related content', () => {
    const es = getMethodologyCopy('es');
    const en = getMethodologyCopy('en');
    expect(es.navLabel).toBe('En esta página');
    expect(en.navLabel).toBe('On this page');
    expect(es.registry.simpleLabel).toBe('En palabras sencillas');
    expect(en.registry.simpleLabel).toBe('In plain words');
    expect(es.registry.technicalDetail).toBe('Detalle técnico');
    expect(en.registry.technicalDetail).toBe('Technical details');
    expect(en.related.stations.label).not.toBe(es.related.stations.label);
    expect(en.related.reports.description).not.toBe(es.related.reports.description);
  });

  it('builds four related links with stable public routes and localized copy', () => {
    const es = getMethodologyRelatedLinks('es');
    const en = getMethodologyRelatedLinks('en');
    expect(es).toHaveLength(4);
    expect(es.map((link) => link.href)).toEqual([
      '/estadisticas/estaciones',
      '/estadisticas/barrios',
      '/informes',
      '/estado',
    ]);
    expect(en.map((link) => link.href)).toEqual(es.map((link) => link.href));
    expect(en.map((link) => link.label)).not.toEqual(es.map((link) => link.label));
  });
});

describe('methodology permanent anchors and technical detail', () => {
  it('renders stable section, coverage and metric anchors in the initial SSR markup', () => {
    const html = renderToStaticMarkup(<MetricRegistrySection locale="es" />);
    for (const anchor of [
      METHODOLOGY_ANCHORS.registry,
      METHODOLOGY_ANCHORS.coverage,
      METHODOLOGY_ANCHORS.vocabulary,
      METHODOLOGY_ANCHORS.metrics,
    ]) {
      expect(html).toContain(`id="${anchor}"`);
    }
    for (const state of getCoverageStateLegend('es')) {
      expect(html).toContain(`id="estado-${state.state}"`);
    }
    for (const id of METRIC_IDS) {
      expect(html).toContain(`id="${metricAnchorId(id)}"`);
      expect(html).toContain(`href="#${metricAnchorId(id)}"`);
    }
  });

  it('keeps official definitions, formula, source and coverage inside a native details element', () => {
    const metric = getMetricById('activity_index_total', 'es');
    expect(metric).not.toBeNull();
    const html = renderToStaticMarkup(<MetricRegistrySection locale="es" />);
    expect(html).toContain('<details');
    expect(html).toContain('<summary');
    expect(html).toContain('Detalle técnico');
    expect(html).toContain('Definición oficial, fórmula, fuente y cobertura');
    expect(html).toContain('En palabras sencillas');
    expect(html).toContain(SIMPLE_METRIC_EXPLANATIONS.activity_index_total.es);
    if (metric) {
      expect(html).toContain(metric.formula.replace(/&/g, '&amp;').replace(/</g, '&lt;'));
      expect(html).toContain(metric.source);
      expect(html).toContain(metric.coverage.formattedThresholds);
      expect(html).toContain(metric.coverage.notes);
    }
  });

  it('localizes the explorer chrome and explanations in English', () => {
    const html = renderToStaticMarkup(<MetricRegistrySection locale="en" />);
    expect(html).toContain('Search metrics');
    expect(html).toContain('In plain words');
    expect(html).toContain('Technical details');
    expect(html).toContain('Permanent link to');
    expect(html).toContain(SIMPLE_METRIC_EXPLANATIONS.activity_index_total.en);
    expect(html).not.toContain('Detalle técnico');
    expect(html).not.toContain('En palabras sencillas');
  });

  it('renders the in-page navigation with section anchors in both locales', () => {
    const html = renderToStaticMarkup(<MethodologySectionNav locale="en" />);
    expect(html).toContain('aria-label="On this page"');
    for (const anchor of [
      METHODOLOGY_ANCHORS.kinds,
      METHODOLOGY_ANCHORS.source,
      METHODOLOGY_ANCHORS.coverage,
      METHODOLOGY_ANCHORS.vocabulary,
      METHODOLOGY_ANCHORS.metrics,
      METHODOLOGY_ANCHORS.faq,
    ]) {
      expect(html).toContain(`href="#${anchor}"`);
    }
    expect(html).not.toContain('En esta página');
  });
});

describe('methodology metric search', () => {
  it('filters metrics by accent-insensitive text and reports results', () => {
    render(<MetricRegistrySection locale="es" />);
    const input = screen.getByLabelText('Buscar métrica');
    expect(document.querySelectorAll('[data-metric-id]')).toHaveLength(METRIC_IDS.length);

    fireEvent.change(input, { target: { value: 'umbral 45' } });
    const remaining = Array.from(document.querySelectorAll('[data-metric-id]')).map((node) =>
      node.getAttribute('data-metric-id'),
    );
    expect(remaining).toEqual(['critical_episode_duration']);
    expect(screen.getByRole('status').textContent).toContain('1 de 17 métricas');

    fireEvent.change(input, { target: { value: 'zzzz-sin-coincidencias' } });
    expect(document.querySelectorAll('[data-metric-id]')).toHaveLength(0);
    expect(screen.getByText('No hay métricas que coincidan')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('0 de 17 métricas');
  });

  it('supports the / shortcut, Escape and the clear button with focus management', () => {
    render(<MetricRegistrySection locale="es" />);
    const input = screen.getByLabelText('Buscar métrica') as HTMLInputElement;

    fireEvent.keyDown(window, { key: '/' });
    expect(document.activeElement).toBe(input);

    fireEvent.change(input, { target: { value: 'bicis' } });
    expect(document.querySelectorAll('[data-metric-id]').length).toBeLessThan(METRIC_IDS.length);
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input.value).toBe('');
    expect(document.querySelectorAll('[data-metric-id]')).toHaveLength(METRIC_IDS.length);

    fireEvent.change(input, { target: { value: 'actividad' } });
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar búsqueda' }));
    expect(input.value).toBe('');
    expect(document.activeElement).toBe(input);
  });

  it('searches English text with English labels', () => {
    render(<MetricRegistrySection locale="en" />);
    const input = screen.getByLabelText('Search metrics');
    fireEvent.change(input, { target: { value: '45 minutes' } });
    expect(document.querySelectorAll('[data-metric-id]')).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toContain('1 of 17 metrics');
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(document.querySelectorAll('[data-metric-id]')).toHaveLength(METRIC_IDS.length);
  });
});
