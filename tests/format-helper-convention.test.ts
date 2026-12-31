import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  expectOnlyBaseline,
  parseModule,
  sourceFiles,
  walkAst,
  type AstNode,
} from './helpers/source-ast';

const CANONICAL_FORMAT = 'src/lib/format.ts';
const SHARED_HELPERS = new Set(['toNumber', 'clamp', 'roundTo']);
const BASELINE = [
  'src/analytics/queries/evolution.ts:toNumber',
  'src/lib/insights/math.ts:clamp',
  'src/lib/insights/math.ts:roundTo',
  'src/lib/wrapped/source.server.ts:toNumber',
  'src/server-functions/hourly-patterns.ts:toNumber',
];

function localHelperDeclarations(filename: string, source: string): string[] {
  if (filename === CANONICAL_FORMAT) return [];
  const violations: string[] = [];
  walkAst(parseModule(filename, source), (node) => {
    if (node.type === 'FunctionDeclaration') {
      const id = node.id as AstNode | null | undefined;
      if (id?.type === 'Identifier' && SHARED_HELPERS.has(String(id.name))) {
        violations.push(`${filename}:${String(id.name)}`);
      }
    }
    if (node.type === 'VariableDeclarator') {
      const id = node.id as AstNode | null | undefined;
      const init = node.init as AstNode | null | undefined;
      if (
        id?.type === 'Identifier' &&
        SHARED_HELPERS.has(String(id.name)) &&
        (init?.type === 'ArrowFunctionExpression' || init?.type === 'FunctionExpression')
      ) {
        violations.push(`${filename}:${String(id.name)}`);
      }
    }
  });
  return violations;
}

describe('shared numeric format helpers', () => {
  it('detects function declarations and arrow functions that shadow shared helpers', () => {
    const source = `
      function toNumber(value: unknown) { return Number(value); }
      const clamp = (value: number) => value;
    `;
    expect(localHelperDeclarations('src/example.ts', source)).toEqual([
      'src/example.ts:toNumber',
      'src/example.ts:clamp',
    ]);
  });

  it('accepts imports from the canonical format module', () => {
    const source = `
      import { clamp, roundTo, toNumber } from '@/lib/format';
      const average = (values: number[]) => values.reduce((a, b) => a + b, 0);
    `;
    expect(localHelperDeclarations('src/example.ts', source)).toEqual([]);
  });

  it('keeps local copies of shared numeric helpers out of src', () => {
    const violations = sourceFiles('src').flatMap((file) => {
      const source = readFileSync(file, 'utf8');
      if (!/\b(?:function|const)\s+(?:toNumber|clamp|roundTo)\b/.test(source)) return [];
      return localHelperDeclarations(file, source);
    });

    expectOnlyBaseline(
      violations,
      BASELINE,
      'Import toNumber, clamp and roundTo from @/lib/format instead of declaring local copies. Convention: src/lib/format.ts',
      'Format-helper baseline only shrinks: remove a file:symbol entry after deleting its local helper.'
    );
  });
});
