import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function readSource(relativePath: string): string {
  return readFileSync(path.join(process.cwd(), relativePath), 'utf8');
}

describe('ActivityTrend client boundary', () => {
  it('keeps the server loader behind a dynamic import inside the server function', () => {
    const serverFn = readSource('src/server-functions/activity-trend.ts');

    expect(serverFn).toContain(
      "await import(\n      '@/lib/activity-trend-service.server'\n    )",
    );
    expect(serverFn).not.toMatch(/^import .*activity-trend-service/m);
    expect(serverFn).not.toMatch(
      /^import .*(history-read-model|@\/lib\/db|@\/lib\/cache\/cache|@\/lib\/api)/m,
    );
  });

  it('keeps server-only modules out of the component and its transitive client imports', () => {
    const component = readSource('src/app/_components/home/ActivityTrend.tsx');
    const content = readSource('src/app/_components/home/ActivityTrendContent.tsx');
    const model = readSource('src/lib/activity-trend.ts');
    const copy = readSource('src/lib/activity-trend-copy.ts');

    for (const source of [component, content, model, copy]) {
      expect(source).not.toContain('activity-trend-service');
      expect(source).not.toContain('history-read-model');
      expect(source).not.toContain('@/lib/db');
      expect(source).not.toContain('@/lib/cache/cache');
      expect(source).not.toContain('@/lib/api');
    }

    expect(content).not.toContain('@/server-functions/activity-trend.server');
  });
});
