import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  expectOnlyBaseline,
  literalString,
  parseModule,
  sourceFiles,
  walkAst,
} from './helpers/source-ast';

const BASELINE = ['src/app/__root.tsx:text-red-600'];
const PALETTE_CLASS = /(?:^|\s)((?:text|bg|border|ring|fill|stroke|from|via|to)-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-\d{2,3}(?:\/\d+)?)(?=$|\s)/g;
const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

// Literal-colour exceptions documented in docs/redesign/design-system.md.
const LITERAL_COLOR_EXCEPTIONS = [
  'src/app/_components/wrapped/',
  'src/app/dashboard/_components/MapEngine.tsx',
  'src/app/estadisticas/evolucion/_components/EvolutionClient.tsx',
  'src/app/estadisticas/evolucion/_components/EvolutionMap.tsx',
  'src/components/PressHistory.tsx',
];

function isLiteralColorException(file: string): boolean {
  return LITERAL_COLOR_EXCEPTIONS.some((exception) =>
    exception.endsWith('/') ? file.startsWith(exception) : file === exception
  );
}

function colorViolations(filename: string, source: string): string[] {
  if (isLiteralColorException(filename)) return [];
  const violations = new Set<string>();
  walkAst(parseModule(filename, source), (node) => {
    const value = literalString(node);
    if (!value) return;
    for (const match of value.matchAll(PALETTE_CLASS)) {
      violations.add(`${filename}:${match[1]}`);
    }
    if (HEX_COLOR.test(value)) {
      violations.add(`${filename}:${value.toLowerCase()}`);
    }
  });
  return [...violations].sort();
}

describe('semantic colour tokens', () => {
  it('detects a Tailwind palette class and a hex colour literal', () => {
    const source = `
      export const Bad = () => <h1 className="font-black text-red-600">Error</h1>;
      export const swatch = '#ff0000';
    `;
    expect(colorViolations('src/app/Bad.tsx', source)).toEqual([
      'src/app/Bad.tsx:#ff0000',
      'src/app/Bad.tsx:text-red-600',
    ]);
  });

  it('accepts semantic tokens and documented graphics exceptions', () => {
    const source = `
      export const Good = () => <h1 className="text-[var(--danger)]">Error</h1>;
      export const swatch = 'var(--danger)';
    `;
    expect(colorViolations('src/app/Good.tsx', source)).toEqual([]);
    expect(colorViolations('src/app/_components/wrapped/illustrations.tsx', `const color = '#ff0000';`)).toEqual([]);
  });

  it('keeps UI colours on semantic tokens', () => {
    const files = [
      ...sourceFiles('src/app', ['.tsx']),
      ...sourceFiles('src/components', ['.tsx']),
      ...sourceFiles('src/app/_components/wrapped', ['.ts', '.tsx']),
    ];
    const violations = [...new Set(files)].flatMap((file) => {
      const source = readFileSync(file, 'utf8');
      if (!source.includes('#') && !/(text|bg|border|ring|fill|stroke|from|via|to)-/.test(source)) {
        return [];
      }
      return colorViolations(file, source);
    });

    expectOnlyBaseline(
      violations,
      BASELINE,
      'Use semantic colour tokens or .ui-* utilities instead of Tailwind palette classes and hex literals. Convention: docs/redesign/design-system.md',
      'Colour baseline only shrinks: replace text-red-600 in src/app/__root.tsx with a semantic token and remove it from the baseline.'
    );
  });
});
