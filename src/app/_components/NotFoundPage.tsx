import { TrackedLink } from '@/app/_components/TrackedLink';
import { PageShell } from '@/components/layout/page-shell';
import { InteriorHeader, RelatedContent } from '@/components/layout/interior';
import { appRoutes } from '@/lib/routes';

const relatedLinks = [
  {
    href: appRoutes.status(),
    label: 'Estado del sistema',
    description: 'Consulta la frescura, la cobertura y las incidencias activas.',
  },
  {
    href: appRoutes.faq(),
    label: 'Preguntas frecuentes',
    description: 'Respuestas directas sobre la red, los datos y el proyecto.',
  },
  {
    href: appRoutes.methodology(),
    label: 'Metodología',
    description: 'Cómo se calculan las métricas y los límites de cobertura.',
  },
  {
    href: appRoutes.contacto(),
    label: 'Contacto',
    description: 'Correcciones, prensa y colaboración.',
  },
];

export function NotFoundPage() {
  return (
    <PageShell>
      <InteriorHeader
        title="Página no encontrada"
        description="La ruta que buscas no existe o ha sido movida."
        actions={
          <TrackedLink href={appRoutes.home()} className="ui-primary-button">
            Volver al inicio
          </TrackedLink>
        }
      />
      <RelatedContent links={relatedLinks} />
    </PageShell>
  );
}
