import { createFileRoute } from '@tanstack/react-router';
import { SeoLandingPageComponent } from '@/app/_seo/SeoLandingPageComponent';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';
import { buildSeoHead } from '@/lib/seo-head';
import { appRoutes } from '@/lib/routes';
import { fetchSeoLandingData } from '@/server-functions/seo-landing';
import type { SeoPageSlug } from '@/lib/seo-pages';

export const Route = createFileRoute('/cuantas-estaciones-tiene')({
  loader: () => fetchSeoLandingData({ data: { slug: 'cuantas-estaciones-tiene' } }),
  head: ({ loaderData }) =>
    buildSeoHead({
      title: loaderData?.config.metadataTitle ?? `¿Cuántas estaciones tiene ${getSystemName()} ${getCityName()}? | ${getBrandName()}`,
      description: loaderData?.config.description ?? `Consulta cuántas estaciones tiene ${getSystemName()} ${getCityName()}.`,
      path: appRoutes.cuantasEstaciones(),
      robots: loaderData?.indexability.indexable ? undefined : 'noindex, follow',
    }),
  component: Page,
});

function Page() {
  const data = Route.useLoaderData();
  return (
    <SeoLandingPageComponent
      slug={data.config.slug as SeoPageSlug}
      config={data.config}
      content={data.content}
      indexability={data.indexability}
    />
  );
}
