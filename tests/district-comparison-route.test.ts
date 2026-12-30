import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { appRoutes } from '@/lib/routes';

describe('district comparison route contract', () => {
  it('exposes the canonical shareable path through appRoutes', () => {
    expect(appRoutes.districtCompare('centro', 'delicias')).toBe(
      '/comparar/barrios/centro/delicias',
    );
    expect(appRoutes.districtCompare('barrio con espacio', 'otro/barrio')).toBe(
      '/comparar/barrios/barrio%20con%20espacio/otro%2Fbarrio',
    );
  });

  it('uses a non-nested file route, validates districts, canonicalizes and stays noindex', () => {
    const source = readFileSync('src/app/comparar_.barrios.$a.$b.tsx', 'utf8');
    expect(source).toContain("createFileRoute('/comparar_/barrios/$a/$b')");
    const tree = readFileSync('src/routeTree.gen.ts', 'utf8');
    expect(tree).toContain("path: '/comparar/barrios/$a/$b'");
    expect(source).toContain("robots: 'noindex, follow'");
    expect(source).toContain('resolveDistrictComparisonPair');
    expect(source).toContain('throw notFound()');
    expect(source).toContain('statusCode: 308');
    expect(source).toContain('appRoutes.districtCompare');
    expect(source).toContain('CompareMetricColumns');
    expect(source).toContain('getDistrictComparisonPageData');
  });

  it('links district sheets to the canonical comparison and keeps combinations out of the sitemap', () => {
    const districtSheet = readFileSync(
      'src/app/estadisticas/barrios/$districtSlug.tsx',
      'utf8',
    );
    expect(districtSheet).toContain('resolveDistrictComparisonPair');
    expect(districtSheet).toContain('appRoutes.districtCompare');

    const sitemap = readFileSync('src/app/sitemap[.]xml.ts', 'utf8');
    expect(sitemap).not.toContain('/comparar/barrios');
    expect(sitemap).not.toContain('districtCompare');
  });

  it('links the interactive comparator only through stable analytics tokens', () => {
    const panel = readFileSync(
      'src/app/comparar/_components/InteractiveComparePanel.tsx',
      'utf8',
    );
    expect(panel).toContain('resolveDistrictComparisonPair');
    expect(panel).toContain("destination: 'district_comparison'");
    expect(panel).not.toMatch(/destination:\s*(?:leftOption|rightOption)\.id/);
  });
});
