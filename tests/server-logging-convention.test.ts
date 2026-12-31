import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  expectOnlyBaseline,
  parseModule,
  sourceFiles,
  walkAst,
  type AstNode,
} from './helpers/source-ast';

const CANONICAL_LOGGER = 'src/lib/logger.ts';
const SERVER_DIRS = ['src/analytics', 'src/jobs', 'src/lib', 'src/server-functions', 'src/services'];
const CONSOLE_METHODS = new Set(['debug', 'error', 'info', 'log', 'warn']);
const BASELINE = [
  'src/lib/data-fetcher.ts',
  'src/lib/geo/nominatim.ts',
  'src/lib/mobility-conclusions.ts',
  'src/lib/og-cards.ts',
  'src/server-functions/dashboard.ts',
];

function consoleCalls(filename: string, source: string): string[] {
  if (filename === CANONICAL_LOGGER) return [];
  let found = false;
  walkAst(parseModule(filename, source), (node) => {
    if (node.type !== 'CallExpression') return;
    const callee = node.callee as AstNode | null | undefined;
    if (callee?.type !== 'MemberExpression') return;
    const object = callee.object as AstNode | null | undefined;
    const property = callee.property as AstNode | null | undefined;
    if (
      object?.type === 'Identifier' &&
      object.name === 'console' &&
      property?.type === 'Identifier' &&
      CONSOLE_METHODS.has(String(property.name))
    ) {
      found = true;
    }
  });
  return found ? [filename] : [];
}

describe('structured server logging', () => {
  it('detects console calls', () => {
    const source = `export const fail = (error: unknown) => console.warn('failed', error);`;
    expect(consoleCalls('src/example.ts', source)).toEqual(['src/example.ts']);
  });

  it('accepts the shared logger and non-console calls', () => {
    const source = `
      import { logger } from '@/lib/logger';
      export const fail = (error: unknown) => logger.warn('failed', { error: String(error) });
      const label = 'console.error is only text here';
    `;
    expect(consoleCalls('src/example.ts', source)).toEqual([]);
  });

  it('keeps direct console calls out of server modules', () => {
    const violations = [...new Set(SERVER_DIRS)].flatMap((dir) =>
      sourceFiles(dir).flatMap((file) => {
        const source = readFileSync(file, 'utf8');
        if (!source.includes('console.')) return [];
        return consoleCalls(file, source);
      })
    );

    expectOnlyBaseline(
      violations,
      BASELINE,
      'Use logger from @/lib/logger with a stable event name and context instead of console.*. Convention: src/lib/logger.ts',
      'Server-logging baseline only shrinks: remove each file after replacing its console calls with logger.'
    );
  });
});
