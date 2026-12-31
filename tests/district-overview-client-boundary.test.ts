import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function readSource(relativePath: string): string {
  return readFileSync(path.join(process.cwd(), relativePath), 'utf8');
}

describe('DistrictOverview client boundary', () => {
  it('keeps the server loader behind a dynamic import in the server function', () => {
    const serverFn = readSource('src/server-functions/district-overview.ts');
    const component = readSource('src/app/_components/home/DistrictOverview.tsx');

    expect(serverFn).toContain(
      "await import(\n      '@/server-functions/district-overview.server'\n    )",
    );
    expect(serverFn).not.toMatch(/^import .*district-overview\.server/m);
    expect(component).not.toContain('district-overview.server');
    expect(component).not.toContain('@/lib/api');
    expect(component).not.toContain('@/lib/db');
    expect(component).not.toContain('@/lib/seo-districts');
    expect(component).not.toContain('@/lib/analytics-series');
    expect(component).not.toContain('@/lib/districts.server');
  });
});
