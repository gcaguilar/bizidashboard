import { createFileRoute, redirect } from '@tanstack/react-router';
import { appRoutes, resolveRedirectTarget } from '@/lib/routes';

export const Route = createFileRoute('/barrios/$districtSlug')({
  loader: ({ params, location }) => {
    const encodedSlug = encodeURIComponent(params.districtSlug);
    const target =
      resolveRedirectTarget(`/barrios/${encodedSlug}`) ??
      appRoutes.districtDetail(params.districtSlug);
    const search = location?.searchStr ?? '';
    const hash = location?.hash ? `#${location.hash}` : '';

    throw redirect({
      href: `${target}${search}${hash}`,
      replace: true,
      statusCode: 308,
    });
  },
});
