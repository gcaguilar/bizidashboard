import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANALYTICS_EVENT_CATALOG } from '@/lib/analytics/events';

const names = Object.keys(ANALYTICS_EVENT_CATALOG);

function dictionaryRows(text: string) {
  const table = text.split(/^## Tabla completa\s*$/m)[1]?.split(/^## /m)[0] ?? '';
  return [...table.matchAll(/^\|\s*`([^`]+)`\s*\|/gm)].map(match => match[1]).sort();
}

describe('analytics documentation', () => {
  it('keeps one dictionary row per event', () => {
    const text = readFileSync('docs/analytics/event-dictionary.md', 'utf8');
    expect(dictionaryRows(text), 'Update the event table. Convention: docs/analytics/event-dictionary.md')
      .toEqual([...names].sort());
  });

  it('ignores mentions outside the dictionary table and preserves duplicates', () => {
    const row = '| `event` | details |\n';
    expect(dictionaryRows(`${row}## Tabla completa\n${row}${row}## Other\n${row}`))
      .toEqual(['event', 'event']);
  });

  for (const file of ['dashboards', 'instrumentation-map']) {
    it(`lists every event in ${file}.md`, () => {
      const text = readFileSync(`docs/analytics/${file}.md`, 'utf8');
      expect(missingEvents(names, text),
        `Document missing events in ${file}.md. Convention: docs/analytics/maintenance.md`)
        .toEqual([]);
    });
  }

  it('distinguishes an event from a longer event name', () => {
    expect(missingEvents(['view', 'page_view'], '`page_view`')).toEqual(['view']);
  });
});

function missingEvents(events: string[], text: string) {
  return events.filter(name => !text.includes(`\`${name}\``));
}
