import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { expectOnlyBaseline, sourceFiles } from './helpers/source-ast';

const CANONICAL_LINK = 'src/app/_components/TrackedLink.tsx';
const BASELINE = ['src/app/dashboard/estaciones/$stationId.tsx:Link'];
const ROUTER_IMPORT = /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+['"]@tanstack\/react-router['"]/g;

function routerLinkImports(filename: string, source: string): string[] {
  if (filename === CANONICAL_LINK) return [];
  const violations: string[] = [];
  for (const match of source.matchAll(ROUTER_IMPORT)) {
    const specifiers = match[1].split(',').map((part) => part.trim());
    if (specifiers.some((part) => /^Link(?:\s+as\s+\w+)?$/.test(part))) {
      violations.push(`${filename}:Link`);
    }
  }
  return violations;
}

describe('internal links use TrackedLink', () => {
  it('detects router Link imports, including aliases', () => {
    expect(routerLinkImports('page.tsx', `import { Link } from '@tanstack/react-router';`))
      .toEqual(['page.tsx:Link']);
    expect(routerLinkImports('page.tsx', `import { Link as RouterLink } from '@tanstack/react-router';`))
      .toEqual(['page.tsx:Link']);
  });

  it('accepts TrackedLink and unrelated router hooks', () => {
    const source = `
      import { useNavigate } from '@tanstack/react-router';
      import { TrackedLink } from '@/app/_components/TrackedLink';
      import { Link } from './local-link';
    `;
    expect(routerLinkImports('page.tsx', source)).toEqual([]);
  });

  it('keeps direct TanStack Link imports out of src', () => {
    const violations = sourceFiles('src').flatMap((file) =>
      routerLinkImports(file, readFileSync(file, 'utf8'))
    );

    expectOnlyBaseline(
      violations,
      BASELINE,
      'Use TrackedLink for internal navigation instead of importing Link from @tanstack/react-router. Convention: src/app/_components/TrackedLink.tsx',
      'Link baseline only shrinks: replace the router Link in src/app/dashboard/estaciones/$stationId.tsx and remove it from the baseline.'
    );
  });
});
