import { createFileRoute } from '@tanstack/react-router';
import { WrappedExperience } from '@/app/_components/wrapped/WrappedExperience';
import { appRoutes } from '@/lib/routes';
import { buildSeoHead } from '@/lib/seo-head';
import { getWrappedPageData } from '@/server-functions/wrapped';

import wrappedCss from './_components/wrapped/wrapped.css?url';

const WRAPPED_DESCRIPTION =
  'Bizi Wrapped 2026: la historia de cómo Zaragoza se ha movido en bici este año, contada con datos reales del observatorio de Bizi Zaragoza.';

export const Route = createFileRoute('/wrapped')({
  head: () => {
    const seo = buildSeoHead({
      title: 'Bizi Wrapped 2026 · Zaragoza, este año tampoco has parado | DatosBizi',
      description: WRAPPED_DESCRIPTION,
      socialTitle: 'Bizi Wrapped 2026',
      socialDescription: 'Zaragoza, este año tampoco has parado.',
      path: appRoutes.wrapped(),
    });
    return {
      ...seo,
      links: [...seo.links, { rel: 'stylesheet', href: wrappedCss }],
    };
  },
  loader: () => getWrappedPageData(),
  component: WrappedPage,
  // Declarado al final para preservar la inferencia de loaderData en TanStack.
  headers: () => ({
    'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
  }),
});

function WrappedPage() {
  return <WrappedExperience payload={Route.useLoaderData()} />;
}
