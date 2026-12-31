import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { PageShell } from '@/components/layout/page-shell';
import { createPlannerTranslator } from '@/app/planificar/_components/planner-copy';
import { PlannerClient } from '@/app/planificar/_components/PlannerClient';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { appRoutes } from '@/lib/routes';
import { buildSeoHead } from '@/lib/seo-head';
import { getCityName, getSystemName } from '@/lib/site';

function resolveRouteLocale(match: unknown): Locale {
  return (
    (match as { context?: { locale?: Locale } } | undefined)?.context?.locale ??
    DEFAULT_LOCALE
  );
}

export const Route = createFileRoute('/planificar')({
  validateSearch: z.object({
    destino: z.string().optional(),
  }),
  head: ({ match }) => {
    const locale = resolveRouteLocale(match);
    const t = createPlannerTranslator(locale);
    const system = getSystemName();
    const city = getCityName();
    return buildSeoHead({
      title: t('planner.seo.title', { system, city }),
      description: t('planner.seo.description', { system, city }),
      path: appRoutes.planner(),
      locale,
    });
  },
  component: PlannerPage,
});

export function PlannerPage() {
  const search = Route.useSearch();
  return (
    <PageShell className="gap-6 py-8 md:py-12">
      <PublicPageViewTracker
        pageType="utility"
        template="planner"
        pageSlug="planificar"
      />
      <PlannerClient
        key={search?.destino ?? 'sin-destino'}
        initialDestinationSlug={search?.destino}
      />
    </PageShell>
  );
}
