import { createFileRoute } from '@tanstack/react-router';
import { McpInstallGuide } from '@/app/_components/McpInstallGuide';
import { PageShell } from '@/components/layout/page-shell';
import { buildSeoHead } from '@/lib/seo-head';
import { appRoutes } from '@/lib/routes';
import { getInstanceConfig } from '@/lib/instance-config';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';

export const Route = createFileRoute('/mcp')({
  head: () => buildSeoHead({
    title: `Conector MCP de ${getBrandName()} | ${getCityName()}`,
    description: `Conecta un asistente compatible con MCP a ${getBrandName()} para consultar disponibilidad, alertas, patrones, movilidad e informes de ${getSystemName()} ${getCityName()}.`,
    robots: getInstanceConfig().features.mcp ? undefined : 'noindex, follow',
    path: appRoutes.mcp(),
  }),
  component: McpPage,
});

function McpPage() {
  const instance = getInstanceConfig();
  if (!instance.features.mcp || !instance.links.mcpServerUrl) {
    return (
      <PageShell>
        <header className="ui-page-hero">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">MCP</p>
          <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)]">Conector MCP no configurado</h1>
          <p className="mt-3 text-sm text-[var(--muted)]">Esta instancia no tiene un servidor MCP configurado.</p>
        </header>
      </PageShell>
    );
  }
  return (
    <PageShell>
      <header className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">BiziDashboard MCP</p>
        <h1 className="mt-2 max-w-4xl text-3xl font-black leading-tight text-[var(--foreground)] md:text-5xl">
          Conecta {instance.systemName} {instance.cityName} a tu asistente de IA
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--muted)] md:text-base">
          Pregúntale a Claude cuántas bicis hay en tu estación, qué estaciones están fallando o cómo se mueve la ciudad. Conectarlo lleva un minuto y no necesitas instalar nada.
        </p>
        <a href="#install" className="ui-primary-button mt-2 w-full sm:w-auto">Instalar conector</a>
      </header>

      <McpInstallGuide />
    </PageShell>
  );
}
