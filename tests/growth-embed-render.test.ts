import { describe, expect, it } from 'vitest';
import {
  escapeEmbedHtml,
  normalizeEmbedTheme,
  renderEmbedDocument,
  renderEmbedNotFoundDocument,
  resolveEmbedThemeFromSearch,
  type EmbedPageModel,
} from '@/lib/embed';

const model: EmbedPageModel = {
  kind: 'station',
  eyebrow: 'Estación',
  title: 'Plaza España',
  subtitle: 'Centro',
  badge: 'Disponible',
  stats: [
    { label: 'Bicis', value: '8' },
    { label: 'Huecos', value: '12', detail: 'libres' },
  ],
  summary: 'Resumen público',
  note: 'Nota metodológica',
  canonicalPath: '/estadisticas/estaciones/1',
  updatedAt: '2026-12-30T10:15:00.000Z',
};

describe('embed HTML rendering', () => {
  it('escapes every dynamic value and never emits raw HTML', () => {
    expect(escapeEmbedHtml('<script>alert("x")</script>&\'')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;&amp;&#39;',
    );

    const html = renderEmbedDocument(
      {
        ...model,
        title: '<script>alert(1)</script>',
        eyebrow: '<img src=x onerror=alert(2)>',
        badge: 'A & B',
        stats: [{ label: '<b>Bicis</b>', value: '<i>8</i>', detail: '"detalle"' }],
        summary: '<script>steal()</script>',
        note: '</p><script>alert(3)</script>',
        canonicalPath: '/estadisticas/estaciones/%3Cscript%3E',
        updatedAt: '<svg onload=alert(4)>',
      },
      { theme: 'light', siteUrl: 'https://datosbizi.com', brand: '<b>DatosBizi</b>' },
    );

    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<svg onload');
    expect(html).not.toContain('<b>Bicis</b>');
    expect(html).not.toContain('<i>8</i>');
    expect(html).not.toContain('<b>DatosBizi</b>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;b&gt;DatosBizi&lt;/b&gt;');
  });

  it('renders noindex, attribution, canonical link, update date, stats and theme', () => {
    const html = renderEmbedDocument(model, {
      theme: 'dark',
      siteUrl: 'https://datosbizi.com',
      brand: 'DatosBizi',
    });

    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).toContain('<html lang="es" data-theme="dark">');
    expect(html).toContain('<link rel="canonical" href="https://datosbizi.com/estadisticas/estaciones/1">');
    expect(html).toContain('href="https://datosbizi.com/estadisticas/estaciones/1"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('>DatosBizi</a>');
    expect(html).toContain('Actualizado:');
    expect(html).toContain('Plaza España');
    expect(html).toContain('<dt>Bicis</dt><dd>8</dd>');
    expect(html).toContain('Resumen público');
    expect(html).toContain('Nota metodológica');
    expect(html).toContain('data-embed-kind="station"');
  });

  it('supports light, dark and auto themes from query parameters', () => {
    expect(resolveEmbedThemeFromSearch('')).toBe('auto');
    expect(resolveEmbedThemeFromSearch('?tema=claro')).toBe('light');
    expect(resolveEmbedThemeFromSearch('?theme=dark')).toBe('dark');
    expect(resolveEmbedThemeFromSearch('?tema=oscuro')).toBe('dark');
    expect(resolveEmbedThemeFromSearch('?tema=auto')).toBe('auto');
    expect(resolveEmbedThemeFromSearch('?tema=%22%3E%3Cscript%3E')).toBe('auto');
    expect(normalizeEmbedTheme(null)).toBe('auto');
    expect(normalizeEmbedTheme('light')).toBe('light');
    expect(normalizeEmbedTheme('dark')).toBe('dark');
  });

  it('normalizes and escapes an invalid theme value instead of reflecting it', () => {
    const html = renderEmbedDocument(model, {
      theme: '"><script>alert(1)</script>' as never,
      siteUrl: 'https://datosbizi.com',
      brand: 'DatosBizi',
    });
    expect(html).toContain('<html lang="es" data-theme="auto">');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('alert(1)');
  });

  it('contains both light/dark variable definitions and responsive layout', () => {
    const html = renderEmbedDocument(model, { theme: 'auto' });
    expect(html).toContain('html[data-theme="dark"]');
    expect(html).toContain('prefers-color-scheme:dark');
    expect(html).toContain('grid-template-columns:repeat(auto-fit');
    expect(html).toContain('color-scheme:light dark');
  });

  it('does not turn a protocol-relative path into an external attribution link', () => {
    const html = renderEmbedDocument(
      { ...model, canonicalPath: '//evil.example/phish' },
      { siteUrl: 'https://datosbizi.com', brand: 'DatosBizi' },
    );
    expect(html).not.toContain('//evil.example');
    expect(html).toContain('href="https://datosbizi.com/"');
  });

  it('renders a safe noindex not-found document without stack details', () => {
    const html = renderEmbedNotFoundDocument('dark');
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).toContain('data-theme="dark"');
    expect(html).toContain('No hemos encontrado este contenido público');
    expect(html).not.toContain('Error:');
    expect(html).not.toContain('<script');
  });
});
