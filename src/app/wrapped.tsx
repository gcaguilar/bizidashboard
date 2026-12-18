import { createFileRoute, redirect } from '@tanstack/react-router';
import { WrappedExperience } from '@/app/_components/wrapped/WrappedExperience';
import { appRoutes } from '@/lib/routes';
import { buildSeoHead } from '@/lib/seo-head';
import { getWrappedPageData } from '@/server-functions/wrapped';
import { getInstanceConfig } from '@/lib/instance-config';
import { getBrandName, getCityName, getSystemName, getWrappedYear } from '@/lib/site';

import wrappedCss from './_components/wrapped/wrapped.css?url';


export const Route = createFileRoute('/wrapped')({
  head: () => {
    const wrappedTitle = `${getBrandName()} Wrapped ${getWrappedYear()}`;
    const seo = buildSeoHead({
      title: `${wrappedTitle} · ${getCityName()} | ${getBrandName()}`,
      description: `Resumen anual de ${getSystemName()} en ${getCityName()} con datos reales del observatorio.`,
      socialTitle: wrappedTitle,
      socialDescription: `${getCityName()}, este año en datos.`,
      path: appRoutes.wrapped(),
    });
    return {
      ...seo,
      links: [...seo.links, { rel: 'stylesheet', href: wrappedCss }],
    };
  },
  loader: () => {
    if (!getInstanceConfig().features.wrapped) {
      throw redirect({ to: appRoutes.home(), replace: true, statusCode: 308 });
    }
    return getWrappedPageData();
  },
  component: WrappedPage,
  // Declarado al final para preservar la inferencia de loaderData en TanStack.
  headers: () => ({
    'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
  }),
});

function WrappedPage() {
  return <WrappedExperience payload={Route.useLoaderData()} />;
}
