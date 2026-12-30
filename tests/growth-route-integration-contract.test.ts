import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildLlmsTxt } from '@/app/llms[.]txt';

describe('growth route and asset integration', () => {
  it('registers widgets and dynamic OG in the generated route tree', () => {
    const tree = readFileSync('src/routeTree.gen.ts', 'utf8');
    for (const path of [
      '/embed/estacion/$id',
      '/embed/barrio/$slug',
      '/embed/informe/$mes',
      '/embed/descubrimiento/$slug',
      '/api/og/growth',
    ]) {
      expect(tree, path).toContain(`'${path}'`);
    }
  });

  it('connects dynamic social images to shareable page heads', () => {
    for (const file of [
      'src/app/destinos/$slug.tsx',
      'src/app/eventos.$year.$slug.tsx',
      'src/app/descubre.$year.$month.$slug.tsx',
      'src/app/informes.$month.tsx',
      'src/app/estadisticas/barrios/$districtSlug.tsx',
    ]) {
      const source = readFileSync(file, 'utf8');
      expect(source, file).toContain('growthOgPath(');
    }
  });

  it('announces English destination routes in llms.txt', () => {
    const text = buildLlmsTxt();
    expect(text).toContain('/en/destinos');
    expect(text).toContain('/en/destinos/{slug}');
  });
});
