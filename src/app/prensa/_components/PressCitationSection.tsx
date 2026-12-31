'use client';

import { formatDateTimeLabel } from '@/lib/format';
import { appRoutes } from '@/lib/routes';
import { buildPressCitation } from '@/lib/press-briefing';
import { PressCopyButton } from './PressCopyButton';

type PressCitationSectionProps = {
  brandName: string;
  systemName: string;
  cityName: string;
  siteUrl: string;
  loadedAt: string;
};

export function PressCitationSection({
  brandName,
  systemName,
  cityName,
  siteUrl,
  loadedAt,
}: PressCitationSectionProps) {
  const url = `${siteUrl}${appRoutes.prensa()}`;
  const citation = buildPressCitation({
    brandName,
    systemName,
    cityName,
    year: loadedAt.slice(0, 4),
    accessedDateLabel: formatDateTimeLabel(loadedAt),
    url,
  });

  return (
    <section
      id="cita"
      className="ui-section-card space-y-4"
      aria-labelledby="press-citation-title"
    >
      <div className="min-w-0">
        <h2 id="press-citation-title" className="text-xl font-black text-[var(--foreground)]">
          Cómo citar y enlaces permanentes
        </h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Usa esta cita general o las citas de cada cifra, descubrimiento e informe. Los enlaces
          `?fecha=YYYY-MM-DD` y los anclas de sección son permanentes.
        </p>
      </div>

      <p className="rounded-lg border border-[var(--border)] bg-[var(--secondary)] p-3 text-sm text-[var(--foreground)]">
        {citation}
      </p>

      <div className="flex flex-wrap gap-3">
        <PressCopyButton
          text={citation}
          label="Copiar cita"
          source="press_citation"
          ctaId="copy_general_citation"
        />
        <PressCopyButton
          text={url}
          label="Copiar enlace de la sala de prensa"
          source="press_citation"
          ctaId="copy_general_link"
        />
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-[var(--muted)]">
        <a className="underline underline-offset-2" href="#cifras">
          Enlace a cifras fechadas
        </a>
        <a className="underline underline-offset-2" href="#archivo">
          Enlace al archivo y comparador
        </a>
        <a className="underline underline-offset-2" href="#acontecimientos">
          Enlace a acontecimientos
        </a>
        <a className="underline underline-offset-2" href="#rankings">
          Enlace a rankings
        </a>
        <a className="underline underline-offset-2" href="#descubrimientos">
          Enlace a descubrimientos
        </a>
        <a className="underline underline-offset-2" href="#informe">
          Enlace al informe cerrado
        </a>
        <a className="underline underline-offset-2" href="#descargas">
          Enlace a descargas
        </a>
        <a className="underline underline-offset-2" href="#contacto">
          Enlace a contacto
        </a>
      </div>

      <p className="text-sm text-[var(--muted)]">
        Si usas una métrica concreta, enlaza a la página o informe consultado e incluye la hora de
        la última muestra. El «índice de actividad» no cuenta viajes ni equivale al número oficial
        de viajes.
      </p>
    </section>
  );
}
