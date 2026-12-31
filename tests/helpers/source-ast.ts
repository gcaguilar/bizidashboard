import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { parseSync } from 'vite';
import { expect } from 'vitest';

export type AstNode = { type: string; [key: string]: unknown };

export function sourceFiles(root: string, extensions = ['.ts', '.tsx']): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(root, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name);
    if (file.endsWith('.d.ts') || file.endsWith('.gen.ts')) continue;
    if (extensions.some((extension) => file.endsWith(extension))) {
      files.push(relative('.', file).split(sep).join('/'));
    }
  }
  return files.sort();
}

export function parseModule(filename: string, source: string): AstNode {
  return parseSync(filename, source) as unknown as AstNode;
}

export function walkAst(value: unknown, visit: (node: AstNode) => void): void {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (const item of value) walkAst(item, visit);
    return;
  }
  const node = value as Record<string, unknown>;
  if (typeof node.type === 'string') visit(node as AstNode);
  for (const [key, child] of Object.entries(node)) {
    if (key === 'loc' || key === 'range') continue;
    walkAst(child, visit);
  }
}

export function readModule(file: string): { source: string; ast: AstNode } {
  const source = readFileSync(file, 'utf8');
  return { source, ast: parseModule(file, source) };
}

export function literalString(node: AstNode): string | null {
  if (node.type === 'Literal' && typeof node.value === 'string') {
    return node.value;
  }
  if (node.type === 'TemplateElement' && typeof node.value === 'object' && node.value) {
    const value = node.value as { raw?: unknown; cooked?: unknown };
    if (typeof value.raw === 'string') return value.raw;
  }
  return null;
}

export function importedName(imported: unknown): string | null {
  if (!imported || typeof imported !== 'object') return null;
  const node = imported as AstNode;
  if (node.type === 'Identifier' && typeof node.name === 'string') return node.name;
  if (node.type === 'Literal' && typeof node.value === 'string') return node.value;
  return null;
}

export function expectOnlyBaseline(
  violations: string[],
  baseline: string[],
  message: string,
  baselineNote: string
): void {
  const current = [...new Set(violations)].sort();
  const expected = [...new Set(baseline)].sort();
  const outside = current.filter((violation) => !expected.includes(violation));
  const stale = expected.filter((baselineItem) => !current.includes(baselineItem));
  expect(outside, message).toEqual([]);
  expect(stale, baselineNote).toEqual([]);
}
