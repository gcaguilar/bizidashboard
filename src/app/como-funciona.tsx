import { createFileRoute } from '@tanstack/react-router';
import { SeoLandingPageComponent } from '@/app/_seo/SeoLandingPageComponent';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';
import { buildSeoHead } from '@/lib/seo-head';
import { appRoutes } from '@/lib/routes';
import { fetchSeoLandingData } from '@/server-functions/seo-landing';
import type { SeoPageSlug } from '@/lib/seo-pages';

export const Route = createFileRoute('/como-funciona')({
  loader: () => fetchSeoLandingData({ data: { slug: 'como-funciona' } }),
  head: ({ loaderData }) =>
    buildSeoHead({
      title: loaderData?.config.metadataTitle ?? `Cómo funciona ${getSystemName()} ${getCityName()} | ${getBrandName()}`,
      description: loaderData?.config.description ?? `Cómo funciona ${getSystemName()} ${getCityName()}: estaciones, anclajes y datos abiertos.`,
      path: appRoutes.comoFuncionaBizi(),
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
