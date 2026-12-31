'use client';

import { TrackedLink } from '@/app/_components/TrackedLink';
import { appRoutes } from '@/lib/routes';

type PressContactSectionProps = {
  brandName: string;
  systemName: string;
  cityName: string;
  contactUrl: string | null;
  ownerUrl: string | null;
  socialImageUrl: string;
};

export function PressContactSection({
  brandName,
  systemName,
  cityName,
  contactUrl,
  ownerUrl,
  socialImageUrl,
}: PressContactSectionProps) {
  return (
    <section
      id="contacto"
      className="ui-section-card space-y-4"
      aria-labelledby="press-contact-title"
    >
      <div className="min-w-0">
        <h2 id="press-contact-title" className="text-xl font-black text-[var(--foreground)]">
          Contacto de prensa
        </h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Para entrevistas, datos adicionales, aclaraciones metodológicas o gráficos a medida,
          usa los canales configurados de {brandName}.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        {contactUrl ? (
          <a
            href={contactUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ui-primary-button"
          >
            Contacto de prensa
          </a>
        ) : null}
        {ownerUrl ? (
          <a
            href={ownerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ui-inline-action"
          >
            Contactar con el proyecto
          </a>
        ) : null}
        <TrackedLink
          href={appRoutes.contacto()}
          className="ui-inline-action"
          ctaEvent={{
            source: 'press_contact',
            ctaId: 'contact_page',
            destination: 'contact',
            sourceRole: 'hub',
            destinationRole: 'utility',
            transitionKind: 'within_public',
          }}
        >
          Ir a contacto
        </TrackedLink>
        <TrackedLink
          href={appRoutes.methodology()}
          className="ui-inline-action"
          ctaEvent={{
            source: 'press_contact',
            ctaId: 'methodology',
            destination: 'methodology',
            sourceRole: 'hub',
            destinationRole: 'utility',
            transitionKind: 'within_public',
          }}
        >
          Ver metodología
        </TrackedLink>
        <a href={socialImageUrl} className="ui-inline-action" download>
          Descargar imagen social
        </a>
      </div>

      <div className="space-y-2 border-t border-[var(--border)] pt-4 text-sm text-[var(--muted)]">
        <h3 className="text-base font-bold text-[var(--foreground)]">Independencia</h3>
        <p>
          {brandName} no representa a la administración ni al operador de {systemName} {cityName}.
          Es un proyecto independiente que reutiliza datos publicados en formato GBFS y agregados
          propios.
        </p>
        <p>
          Las cifras son una foto fechada: indica siempre la fecha y hora de la última muestra o
          extracción. La disponibilidad cambia cada pocos minutos.
        </p>
      </div>
    </section>
  );
}
