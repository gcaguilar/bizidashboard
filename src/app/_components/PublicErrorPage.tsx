import { TrackedLink } from '@/app/_components/TrackedLink';
import { PageShell } from '@/components/layout/page-shell';
import { InteriorHeader, RelatedContent } from '@/components/layout/interior';
import { Alert } from '@/components/ui/alert';
import { appRoutes } from '@/lib/routes';
import { RouteErrorReporter } from '@/lib/route-error-reporting';

const relatedLinks = [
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
    href: appRoutes.developers(),
    label: 'API pública',
    description: 'Documentación para acceder a los datos.',
  },
  {
    href: appRoutes.contacto(),
    label: 'Contacto',
    description: 'Correcciones, prensa y colaboración.',
  },
];

export function PublicErrorPage({ error }: { error?: unknown }) {
  return (
    <PageShell>
      <RouteErrorReporter error={error ?? new Error('Route error (no error payload)')} area="route.public" />
      <InteriorHeader
        title="No se pudo cargar la página"
        description={
          <Alert variant="danger">
            Ocurrió un error al cargar los datos. Intenta recargar en unos minutos o revisa el estado del sistema.
          </Alert>
        }
        actions={
          <>
            <TrackedLink href={appRoutes.status()} className="ui-primary-button">
              Ver estado
            </TrackedLink>
            <TrackedLink href={appRoutes.home()} className="ui-inline-action">
              Volver al inicio
            </TrackedLink>
          </>
        }
      />
      <RelatedContent links={relatedLinks} />
    </PageShell>
  );
}
