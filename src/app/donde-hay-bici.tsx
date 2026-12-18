import { createFileRoute } from '@tanstack/react-router';
import { SeoLandingPageComponent } from '@/app/_seo/SeoLandingPageComponent';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';
import { buildSeoHead } from '@/lib/seo-head';
import { appRoutes } from '@/lib/routes';
import { fetchSeoLandingData } from '@/server-functions/seo-landing';
import type { SeoPageSlug } from '@/lib/seo-pages';

export const Route = createFileRoute('/donde-hay-bici')({
  loader: () => fetchSeoLandingData({ data: { slug: 'donde-hay-bici' } }),
  head: ({ loaderData }) =>
    buildSeoHead({
      title: loaderData?.config.metadataTitle ?? `Dónde hay bici en ${getCityName()} | ${getBrandName()}`,
      description: loaderData?.config.description ?? `Consulta dónde hay bicis y huecos de ${getSystemName()} ${getCityName()} ahora.`,
      path: appRoutes.dondeHayBici(),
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
