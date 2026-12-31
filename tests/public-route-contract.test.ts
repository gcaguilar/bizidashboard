import { readdirSync, readFileSync } from 'node:fs';
import { parseSync } from 'vite';
import { expect, it } from 'vitest';

function routePaths(source: string) {
  const paths: string[] = [];
  for (const statement of parseSync('route.tsx', source).program.body) {
    if (statement.type !== 'ExportNamedDeclaration' || statement.declaration?.type !== 'VariableDeclaration') continue;
    for (const { id, init } of statement.declaration.declarations) {
      if (id.type !== 'Identifier' || id.name !== 'Route' || init?.type !== 'CallExpression') continue;
      const call = init.callee;
      if (call.type !== 'CallExpression' || call.callee.type !== 'Identifier' || call.callee.name !== 'createFileRoute') continue;
      const path = call.arguments[0];
      if (path?.type === 'Literal' && typeof path.value === 'string') paths.push(path.value.replace(/\/$/, '') || '/');
    }
  }
  return paths;
}

it('preserves public route declarations', () => {
  const doc = readFileSync('docs/product/datosbizi-observatorio.md', 'utf8');
  const contract = doc.split('## Contrato de rutas públicas')[1].split('\n## ')[0];
  const required = [...contract.matchAll(/`(\/[^`*]*?)`/g)].map(([, path]) => path.replaceAll('/:', '/$'));
  expect(required.length).toBeGreaterThan(0);
  const paths = new Set<string>();
  for (const file of readdirSync('src/app', { recursive: true, encoding: 'utf8' })) {
    if (!/\.tsx?$/.test(file)) continue;
    const source = readFileSync(`src/app/${file}`, 'utf8');
    if (source.includes('createFileRoute')) {
      for (const path of routePaths(source)) paths.add(path);
    }
  }
  expect(required.filter(path => !paths.has(path)),
    'Restore missing public routes. Convention: CONTEXT.md').toEqual([]);
});

it('recognizes index routes and ignores commented declarations', () => {
  expect(routePaths(`// createFileRoute('/old')
    export const Route = createFileRoute('/informes/')({})`)).toEqual(['/informes']);
});
