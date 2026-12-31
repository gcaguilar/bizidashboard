import { appRoutes } from '@/lib/routes';
import { getInstanceConfig } from '@/lib/instance-config';
import { pressAction } from '@/lib/press-events';
import { PressCopyButton } from './PressCopyButton';

export function NewsContact({ citation }: { citation: string }) {
  const { brandName, links } = getInstanceConfig();
  return (
    <section
      id="contacto"
      className="grid gap-8 border-t border-[var(--border)] py-8 md:grid-cols-2"
    >
      <div id="citar" className="space-y-4">
        <h2 className="text-2xl font-black">Cómo citar</h2>
        <p className="break-words">{citation}</p>
        <PressCopyButton
          source="press"
          ctaId="press_citation_copy"
          text={citation}
          label="Copiar referencia"
        />
        <p>
          {brandName} es un observatorio independiente.{' '}
          <a className="underline" href={appRoutes.about()}>
            Sobre el proyecto
          </a>
        </p>
      </div>
      <div className="space-y-4">
        <h2 className="text-2xl font-black">Contacto de prensa</h2>
        <p>
          ¿Necesitas una cifra concreta, una entrevista o una aclaración sobre
          los datos?
        </p>
        <a
          className="ui-primary-button"
          href={links.contactUrl || appRoutes.contacto()}
          onClick={() => pressAction('press_contact_click')}
        >
          Contactar con prensa
        </a>
        {links.ownerUrl && (
          <a className="ui-inline-action" href={links.ownerUrl}>
            {links.ownerName || 'Responsable del proyecto'}
          </a>
        )}
      </div>
    </section>
  );
}
