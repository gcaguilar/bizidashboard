'use client';

import { useState } from 'react';
import { useLocation } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import {
  buildCopyActionEvent,
  resolveRouteKeyFromPathname,
  trackEvent,
} from '@/lib/analytics';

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

type DeveloperCopyButtonProps = {
  value: string;
  label?: string;
  copiedLabel?: string;
  ctaId: string;
  source?: string;
  className?: string;
};

export function DeveloperCopyButton({
  value,
  label = 'Copiar',
  copiedLabel = 'Copiado',
  ctaId,
  source = 'developer_citation',
  className,
}: DeveloperCopyButtonProps) {
  const pathname = useLocation().pathname;
  const routeKey = resolveRouteKeyFromPathname(pathname);
  const surface = pathname?.startsWith('/dashboard') ? 'dashboard' : 'public';
  const [state, setState] = useState<'idle' | 'copied' | 'error'>('idle');

  async function handleCopy() {
    const ok = await copyText(value);
    setState(ok ? 'copied' : 'error');
    trackEvent(
      buildCopyActionEvent({
        surface,
        routeKey,
        source,
        module: 'copy',
        ctaId,
        result: ok ? 'success' : 'error',
      }),
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={`min-h-11 ${className ?? ''}`.trim()}
        onClick={() => void handleCopy()}
        aria-label={label}
      >
        {state === 'copied' ? copiedLabel : label}
      </Button>
      <span
        role="status"
        aria-live="polite"
        className={`text-xs ${state === 'error' ? 'text-[var(--danger)]' : 'text-[var(--muted)]'}`}
      >
        {state === 'copied'
          ? 'Copiado al portapapeles.'
          : state === 'error'
            ? 'No se pudo copiar. Selecciona el texto manualmente.'
            : ''}
      </span>
    </div>
  );
}
