'use client';

import { useId, useState } from 'react';
import { useLocation } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  buildCopyActionEvent,
  buildTabChangeEvent,
  resolveRouteKeyFromPathname,
  trackEvent,
} from '@/lib/analytics';
import type { DeveloperCodeExamples as DeveloperCodeExamplesInput } from './developers-content';

type ExampleTabId = keyof DeveloperCodeExamplesInput;

const EXAMPLE_TABS: Array<{
  id: ExampleTabId;
  label: string;
  filename: string;
}> = [
  { id: 'curl', label: 'cURL', filename: 'ejemplo.sh' },
  { id: 'python', label: 'Python', filename: 'ejemplo.py' },
  { id: 'javascript', label: 'JavaScript', filename: 'ejemplo.mjs' },
];

function copyWithDocumentFallback(value: string): boolean {
  if (typeof document.execCommand !== 'function') {
    return false;
  }

  const textArea = document.createElement('textarea');
  textArea.value = value;
  textArea.setAttribute('readonly', '');
  textArea.style.position = 'fixed';
  textArea.style.opacity = '0';
  textArea.style.pointerEvents = 'none';
  document.body.appendChild(textArea);
  textArea.select();

  try {
    return document.execCommand('copy');
  } finally {
    textArea.remove();
  }
}

async function copyText(value: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Algunos clientes embebidos exponen Clipboard pero deniegan el permiso.
    }
  }

  return typeof document !== 'undefined' && copyWithDocumentFallback(value);
}

type Props = {
  examples: DeveloperCodeExamplesInput;
  title?: string;
  eyebrow?: string;
  description?: string;
};

export function DeveloperCodeExamples({
  examples,
  title = 'Empieza con un ejemplo',
  eyebrow = 'Primeros pasos',
  description = 'Ejemplos ejecutables contra la API pública. Elige lenguaje, cópialos y ejecútalos tal cual; estas lecturas no necesitan clave.',
}: Props) {
  const headingId = `developer-examples-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const pathname = useLocation().pathname;
  const routeKey = resolveRouteKeyFromPathname(pathname);
  const surface = pathname?.startsWith('/dashboard') ? 'dashboard' : 'public';
  const [copiedTab, setCopiedTab] = useState<ExampleTabId | null>(null);
  const [errorTab, setErrorTab] = useState<ExampleTabId | null>(null);

  async function handleCopy(tab: ExampleTabId) {
    const ok = await copyText(examples[tab]);
    setCopiedTab(ok ? tab : null);
    setErrorTab(ok ? null : tab);
    trackEvent(
      buildCopyActionEvent({
        surface,
        routeKey,
        source: 'developer_examples',
        module: 'code_examples',
        ctaId: `copy_${tab}`,
        result: ok ? 'success' : 'error',
      }),
    );
  }

  return (
    <section
      className="ui-section-card"
      id="primeros-pasos"
      aria-labelledby={headingId}
    >
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
          {eyebrow}
        </p>
        <h2 id={headingId} className="text-xl font-black text-[var(--foreground)]">
          {title}
        </h2>
        <p className="mt-2 max-w-4xl text-sm text-[var(--muted)]">{description}</p>
      </div>

      <Tabs
        defaultValue="curl"
        onValueChange={(value) => {
          if (value !== 'curl' && value !== 'python' && value !== 'javascript') {
            return;
          }
          trackEvent(
            buildTabChangeEvent({
              surface,
              routeKey,
              source: 'developer_examples',
              tab: value,
              module: 'code_examples',
              action: 'select',
            }),
          );
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList
            aria-label="Ejemplos de la API por lenguaje"
            className="flex flex-wrap gap-1 rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-1"
          >
            {EXAMPLE_TABS.map((tab) => (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className="min-h-11 rounded-lg px-4 py-2 text-sm font-semibold"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <p className="text-xs text-[var(--muted)]">
            Copia y pega en tu terminal o editor; la URL es la de esta instancia.
          </p>
        </div>

        {EXAMPLE_TABS.map((tab) => {
          const isCopied = copiedTab === tab.id;
          const hasError = errorTab === tab.id;

          return (
            <TabsContent key={tab.id} value={tab.id} className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-xs text-[var(--muted)]">{tab.filename}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11"
                  onClick={() => void handleCopy(tab.id)}
                  aria-label={`Copiar ejemplo en ${tab.label}`}
                >
                  {isCopied ? 'Copiado' : 'Copiar'}
                </Button>
              </div>
              <pre className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-3 text-xs leading-relaxed text-[var(--foreground)]">
                <code>{examples[tab.id]}</code>
              </pre>
              <p
                role="status"
                aria-live="polite"
                className={`min-h-5 text-xs ${hasError ? 'text-[var(--danger)]' : 'text-[var(--muted)]'}`}
              >
                {isCopied
                  ? 'Ejemplo copiado al portapapeles.'
                  : hasError
                    ? 'No se pudo copiar. Selecciona el texto y cópialo manualmente.'
                    : ''}
              </p>
            </TabsContent>
          );
        })}
      </Tabs>
    </section>
  );
}
