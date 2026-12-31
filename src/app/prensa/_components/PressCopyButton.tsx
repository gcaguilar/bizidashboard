'use client';

import { useEffect, useRef, useState } from 'react';
import { buildCopyActionEvent, trackEvent } from '@/lib/analytics';

type CopyStatus = 'idle' | 'copied' | 'error';

async function writeClipboard(text: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall through to the selection fallback for browsers without permission.
    }
  }

  if (typeof document === 'undefined') {
    throw new Error('Clipboard unavailable');
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  textarea.style.pointerEvents = 'none';
  document.body.appendChild(textarea);
  textarea.select();

  try {
    const command = (
      document as Document & { execCommand?: (commandId: string) => boolean }
    ).execCommand;
    if (!command || !command.call(document, 'copy')) {
      throw new Error('Clipboard copy failed');
    }
  } finally {
    textarea.remove();
  }
}

export type PressCopyButtonProps = {
  text: string;
  label: string;
  copiedLabel?: string;
  errorLabel?: string;
  ariaLabel?: string;
  className?: string;
  source: string;
  ctaId: string;
  module?: string;
};

/**
 * Botón de copia para citas y enlaces permanentes de la sala de prensa.
 * Anuncia el resultado con `role="status"` y registra el evento permitido
 * `copy_action` sin enviar texto copiado ni URLs.
 */
export function PressCopyButton({
  text,
  label,
  copiedLabel = 'Copiado',
  errorLabel = 'No se pudo copiar',
  ariaLabel,
  className = 'ui-inline-action',
  source,
  ctaId,
  module = 'press',
}: PressCopyButtonProps) {
  const [status, setStatus] = useState<CopyStatus>('idle');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  function scheduleReset() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => setStatus('idle'), 3000);
  }

  async function handleCopy() {
    try {
      await writeClipboard(text);
      setStatus('copied');
      trackEvent(
        buildCopyActionEvent({
          surface: 'public',
          routeKey: 'prensa',
          source,
          module,
          ctaId,
          result: 'success',
        })
      );
    } catch {
      setStatus('error');
      trackEvent(
        buildCopyActionEvent({
          surface: 'public',
          routeKey: 'prensa',
          source,
          module,
          ctaId,
          result: 'error',
        })
      );
    }
    scheduleReset();
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        className={className}
        onClick={() => {
          void handleCopy();
        }}
        aria-label={ariaLabel}
      >
        {label}
      </button>
      <span
        role="status"
        aria-live="polite"
        className="text-xs text-[var(--muted)]"
      >
        {status === 'copied' ? copiedLabel : status === 'error' ? errorLabel : ''}
      </span>
    </span>
  );
}
