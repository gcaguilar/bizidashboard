import { describe, expect, it } from 'vitest';
import {
  expectOnlyBaseline,
  literalString,
  parseModule,
  readModule,
  sourceFiles,
  walkAst,
} from './helpers/source-ast';

const BASELINE = ['src/app/api/rebalancing-report/index.ts'];

function csvContentTypes(filename: string, source: string): string[] {
  const violations: string[] = [];
  walkAst(parseModule(filename, source), (node) => {
    const value = literalString(node);
    if (value && /^text\/csv(?:;|$)/i.test(value)) {
      violations.push(filename);
    }
  });
  return [...new Set(violations)];
}

describe('CSV responses use the CSV module', () => {
  it('detects a hand-built CSV response', () => {
    const source = `
      export function handler() {
        return new Response(body, {
          headers: { 'Content-Type': 'text/csv; charset=utf-8' },
        });
      }
    `;
    expect(csvContentTypes('route.ts', source)).toEqual(['route.ts']);
  });

  it('accepts csvResponse and non-CSV responses', () => {
    const source = `
      import { csvResponse } from '@/lib/csv';
      export const handler = () => csvResponse({ headers: ['a'], rows: [] });
      export const json = () => new Response('{}', { headers: { 'Content-Type': 'application/json' } });
    `;
    expect(csvContentTypes('route.ts', source)).toEqual([]);
  });

  it('keeps API CSV responses out of hand-built Content-Type headers', () => {
    const violations = sourceFiles('src/app/api').flatMap((file) => {
      const { source } = readModule(file);
      return csvContentTypes(file, source);
    });

    expectOnlyBaseline(
      violations,
      BASELINE,
      'Use csvResponse or csvSectionsResponse from @/lib/csv instead of hand-building a text/csv response. Convention: CONTEXT.md',
      'CSV baseline only shrinks: remove src/app/api/rebalancing-report/index.ts once it uses the CSV module.'
    );
  });
});
