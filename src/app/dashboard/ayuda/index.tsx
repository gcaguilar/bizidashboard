import { createFileRoute } from '@tanstack/react-router'
import { buildSeoHead } from '@/lib/seo-head'
import { HelpCenterClient } from '@/app/dashboard/ayuda/_components/HelpCenterClient';
import { getDashboardHelpPageData } from '@/server-functions/dashboard-ayuda';
import { getCityName, getSystemName } from '@/lib/site';

export const Route = createFileRoute('/dashboard/ayuda/')({
  head: () =>
    buildSeoHead({
      title: `Centro de ayuda - Dashboard ${getSystemName()} ${getCityName()}`,
      description: `Ayuda para entender alertas, rankings, movilidad, predicciones y metodología del dashboard de ${getSystemName()} ${getCityName()}.`,
      robots: 'noindex, nofollow',
    }),
  loader: () => getDashboardHelpPageData(),
  component: DashboardHelpPage,
});

function DashboardHelpPage() {
  const { historyMeta } = Route.useLoaderData();
  return <HelpCenterClient historyMeta={historyMeta} />;
}
