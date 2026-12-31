import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MESSAGE_CATALOGS } from '@/lib/i18n/messages';

function readSource(relativePath: string): string {
  return readFileSync(path.join(process.cwd(), relativePath), 'utf8');
}

describe('public UX regressions', () => {
  it('does not render duplicate secondary nav in public pages', () => {
    const publicPages = [
      'src/app/estado.tsx',
      'src/app/informes/index.tsx',
      'src/app/informes.$month.tsx',
      'src/app/metodologia.tsx',
      'src/app/developers.tsx',
      'src/app/biciradar.tsx',
      'src/app/comparar.tsx',
      'src/app/estadisticas/index.tsx',
      'src/app/estadisticas/mapa.tsx',
      'src/app/estadisticas/estaciones/index.tsx',
    ];

    for (const file of publicPages) {
      const source = readSource(file);
      expect(source, file).not.toMatch(/<PublicSectionNav\b|<StatsSecondaryNav\b/);
    }
  });

  it('does not use SeoLandingPageComponent in principal statistics pages', () => {
    const pages = [
      'src/app/estadisticas/horarios.tsx',
      'src/app/estadisticas/viajes.tsx',
      'src/app/estadisticas/redistribucion.tsx',
      'src/app/estadisticas/barrios/index.tsx',
    ];

    for (const file of pages) {
      const source = readSource(file);
      expect(source, file).not.toMatch(/import.*SeoLandingPageComponent/);
    }
  });

  it('keeps the statistics hub sections unique', () => {
    const source = readSource('src/app/estadisticas/index.tsx');
    const copy = readSource('src/lib/i18n/stats.ts');
    const matches = copy.match(/Quiero entender el sistema/g) ?? [];
    expect(matches).toHaveLength(0);
    expect(source).toContain('statsHub.analyze.title');
    expect(source).toContain('statsHub.evolution.title');
    expect(copy).toContain('Quiero analizar uso y problemas');
    expect(copy).toContain('Quiero ver evolución');
  });

  it('monthly report page renders real metrics when a month has data', () => {
    const source = readSource('src/app/informes.$month.tsx');
    expect(source).toContain('monthRow ?');
    expect(source).toContain('Índice de actividad');
    expect(source).toContain('Ver la serie mensual');
  });

  it('about page is user-focused and not tech-stack oriented', () => {
    const source = readSource('src/app/about.tsx');
    expect(source).toContain('datos claros sobre ${system} ${city}');
    expect(source).not.toMatch(/TanStack Start|TanStack Router|TanStack Query|Prisma|Sentry/);
  });

  it('informes-mensuales-bizi-zaragoza is a redirect, not a landing page', () => {
    const source = readSource('src/app/informes-mensuales-bizi-zaragoza.tsx');
    expect(source).toContain('redirect');
    expect(source).toContain("appRoutes.reports()");
    expect(source).not.toMatch(/SeoLandingPageComponent/);
  });

  it('orphaned secondary nav components have been deleted', () => {
    const sectionNavPath = path.join(process.cwd(), 'src/app/_components/PublicSectionNav.tsx');
    const statsNavPath = path.join(process.cwd(), 'src/app/estadisticas/_components/StatsSecondaryNav.tsx');
    expect(() => readFileSync(sectionNavPath)).toThrow();
    expect(() => readFileSync(statsNavPath)).toThrow();
  });

  it('public navigation exposes shared header and footer sources', () => {
    const source = readSource('src/lib/public-navigation.ts');
    expect(source).not.toMatch(/getPublicNavItem/);
    expect(source).not.toMatch(/PUBLIC_PRIMARY_NAV_ITEMS/);
    expect(source).not.toMatch(/PUBLIC_UTILITY_NAV_ITEMS/);
    expect(source).toMatch(/PUBLIC_NAV_GROUPS/);
    expect(source).toMatch(/FOOTER_NAV_SECTIONS/);
    expect(source).toMatch(/FOOTER_NAV_GROUPS/);
    expect(source).toMatch(/getExploreHubSections/);
    expect(source).toMatch(/PUBLIC_NAV_ITEMS/);
    expect(source).toMatch(/PUBLIC_HUB_NAV_ITEMS/);
  });

  it('header exposes BiciRadar as a primary product and Redistribución as the public landing', () => {
    const source = readSource('src/lib/public-navigation.ts');
    expect(source).toContain('appRoutes.biciradar()');
    expect(source).toContain('appRoutes.statsRedistribucion()');
    expect(source).not.toContain('appRoutes.dashboardRedistribucion()');
    expect(source).toContain("label: 'BiciRadar'");
  });

  it('keeps the hubs in the footer and search while grouping public destinations', () => {
    const source = readSource('src/lib/public-navigation.ts');
    for (const route of [
      'statsBarrios',
      'statsHorarios',
      'statsViajes',
      'statsRedistribucion',
      'statsEvolucion',
      'statsHub',
      'exploreHub',
    ]) {
      expect(source, route).toContain(`appRoutes.${route}()`);
    }
    expect(source).toContain('PUBLIC_HUB_NAV_ITEMS');
    expect(source).toContain('PUBLIC_SEARCHABLE_PAGE_ITEMS');
  });

  it('keeps BiciRadar as an accessible public product distinct from the dashboard', () => {
    const routes = readSource('src/lib/routes.ts');
    const navigation = readSource('src/lib/public-navigation.ts');
    const biciradar = readSource('src/app/biciradar.tsx');

    expect(routes).toContain("biciradar: () => '/biciradar'");
    expect(navigation).toContain("{ id: 'biciradar', label: 'BiciRadar', href: appRoutes.biciradar()");
    expect(biciradar).toContain("createFileRoute('/biciradar')");
    expect(routes).toContain("dashboard: () => '/dashboard'");
  });

  it('keeps the MCP connector discoverable without changing its route', () => {
    const routes = readSource('src/lib/routes.ts');
    const navigation = readSource('src/lib/public-navigation.ts');
    const homeExplore = readSource('src/app/_components/HomeExploreSection.tsx');
    const mcp = readSource('src/app/mcp.tsx');

    expect(routes).toContain("mcp: () => '/mcp'");
    expect(navigation).toContain("label: 'Conector MCP'");
    expect(navigation).toContain('href: appRoutes.mcp()');
    expect(homeExplore).toContain("href: appRoutes.mcp()");
    expect(mcp).toContain("createFileRoute('/mcp')");
  });

  it('does not duplicate the developers destination in the global menu', () => {
    const navigation = readSource('src/lib/public-navigation.ts');
    expect(navigation.match(/href: appRoutes\.developers\(\)/g) ?? []).toHaveLength(1);
    expect(navigation).toContain("href: appRoutes.mcp()");
  });

  it('documents the observatory product boundary and protected public routes', () => {
    const decision = readSource('docs/product/datosbizi-observatorio.md');

    expect(decision).toContain('DatosBizi es un observatorio público');
    expect(decision).toContain('BiciRadar es el producto de consulta individual y proximidad');
    expect(decision).toContain('estimaciones');
    expect(decision).toContain('estado de los datos');
    expect(decision).toContain('equilibrio de la red');

    for (const route of [
      '`/`',
      '`/dashboard`',
      '`/comparar`',
      '`/informes`',
      '`/estado`',
      '`/metodologia`',
      '`/developers`',
      '`/biciradar`',
      '`/estadisticas/estaciones/:stationId`',
      '`/estadisticas/barrios/:districtSlug`',
    ]) {
      expect(decision).toContain(route);
    }
  });

  it('keeps BiciRadar as an accessible public product distinct from the dashboard', () => {
    const routes = readSource('src/lib/routes.ts');
    const navigation = readSource('src/lib/public-navigation.ts');
    const biciradar = readSource('src/app/biciradar.tsx');

    expect(routes).toContain("biciradar: () => '/biciradar'");
    expect(navigation).toContain("{ id: 'biciradar', label: 'BiciRadar', href: appRoutes.biciradar()");
    expect(biciradar).toContain("createFileRoute('/biciradar')");
    expect(routes).toContain("dashboard: () => '/dashboard'");
  });

  it('documents the observatory product boundary and protected public routes', () => {
    const decision = readSource('docs/product/datosbizi-observatorio.md');

    expect(decision).toContain('DatosBizi es un observatorio público');
    expect(decision).toContain('BiciRadar es el producto de consulta individual y proximidad');
    expect(decision).toContain('estimaciones');
    expect(decision).toContain('estado de los datos');
    expect(decision).toContain('equilibrio de la red');

    for (const route of [
      '`/`',
      '`/dashboard`',
      '`/comparar`',
      '`/informes`',
      '`/estado`',
      '`/metodologia`',
      '`/developers`',
      '`/biciradar`',
      '`/estadisticas/estaciones/:stationId`',
      '`/estadisticas/barrios/:districtSlug`',
    ]) {
      expect(decision).toContain(route);
    }
  });

  it('header and footer use route helpers and tracked links for internal navigation', () => {
    const header = readSource('src/components/Header.tsx');
    const footer = readSource('src/components/Footer.tsx');
    const publicNavigation = readSource('src/lib/public-navigation.ts');

    expect(header).toContain('getVisiblePublicNavGroups');
    expect(header).toContain('TrackedLink');
    expect(header).not.toMatch(/href:\s*['"]\//);
    expect(header).not.toMatch(/<a\s+[^>]*href=['"]\//);

    expect(footer).toContain('FOOTER_NAV_SECTIONS');
    expect(footer).toContain('PUBLIC_HUB_NAV_ITEMS');
    expect(footer).toContain('TrackedLink');
    expect(footer).not.toMatch(/href:\s*['"]\//);
    expect(publicNavigation).toContain('appRoutes.');
  });

  it('about page stays on the main design system', () => {
    const source = readSource('src/app/about.tsx');
    expect(source).not.toMatch(/island-|display-title|sea-/);
    expect(source).toContain('<InteriorHeader');
    expect(source).toContain('ui-section-card');
  });

  it('legacy Next metadata types are not imported in src', () => {
    const routeSource = readSource('src/lib/routes.ts');
    const seoSource = readSource('src/lib/seo.ts');
    const landingSource = readSource('src/lib/seo-landing.server.tsx');
    expect(routeSource).not.toContain("from 'next'");
    expect(seoSource).not.toContain("from 'next'");
    expect(landingSource).not.toContain("from 'next'");
  });

  it('estadisticas/mapa redirects to dashboard instead of showing empty landing', () => {
    const source = readSource('src/app/estadisticas/mapa.tsx');
    expect(source).toContain('redirect');
    expect(source).toContain('appRoutes.dashboard()');
    expect(source).not.toContain('PageShell');
    expect(source).not.toContain('MapaPage');
  });

  it('public map CTAs describe the dashboard destination as advanced map', () => {
    const files = [
      'src/app/index.tsx',
      'src/app/estadisticas/index.tsx',
      'src/app/estadisticas/barrios/index.tsx',
      'src/app/estadisticas/barrios/$districtSlug.tsx',
      'src/app/estadisticas/horarios.tsx',
    ];

    for (const file of files) {
      const source = readSource(file);
      expect(source, file).not.toMatch(/Ver mapa en vivo|Mapa en vivo|Abrir mapa en vivo|Ver disponibilidad en el mapa|Ver disponibilidad en mapa|Ver mapa por barrios/);
    }

    expect(readSource('src/app/index.tsx')).toContain("t('home.hero.networkStatus')");
    expect(MESSAGE_CATALOGS.es['home.hero.networkStatus']).toBe('Ver estado de la red');
    expect(readSource('src/app/estadisticas/index.tsx')).toContain('statsHub.needs.map.title');
    expect(readSource('src/lib/i18n/stats.ts')).toContain('Mapa avanzado');
  });

  it('public nav uses the four approved groups and item labels', () => {
    const publicNavigation = readSource('src/lib/public-navigation.ts');

    expect(publicNavigation).toContain("label: 'Moverme'");
    expect(publicNavigation).toContain("label: 'Explorar'");
    expect(publicNavigation).toContain("label: 'Analizar'");
    expect(publicNavigation).toContain("label: 'Datos abiertos'");
    expect(publicNavigation).toContain("label: 'Mapa'");
    expect(publicNavigation).toContain("label: 'Comparador'");
    expect(publicNavigation).toContain("label: 'Actividad'");
    expect(publicNavigation).toContain("label: 'API'");
    expect(publicNavigation).toContain("label: 'Redistribución'");
    expect(publicNavigation).not.toContain("label: 'Panel avanzado'");
    expect(publicNavigation).not.toContain("label: 'Dashboard'");
  });

  it('public navigation labels distinguish BiciRadar from dashboard', () => {
    const routes = readSource('src/lib/routes.ts');
    const publicNavigation = readSource('src/lib/public-navigation.ts');

    expect(routes).not.toContain("label: 'Dashboard'");
    expect(publicNavigation).not.toMatch(/label: 'Dashboard'|Dashboard >/);
    expect(publicNavigation).toContain("label: 'BiciRadar'");
    expect(publicNavigation).toContain("label: 'Mapa'");
    expect(publicNavigation).toContain("href: appRoutes.dashboard()");
  });

  it('explore destination labels distinguish dashboard tools from public pages', () => {
    const source = readSource('src/lib/public-navigation.ts');
    expect(source).toContain("destinationLabel: 'Mapa avanzado > Alertas'");
    expect(source).toContain("destinationLabel: 'Mapa avanzado > Flujo'");
    expect(source).not.toContain("destinationLabel: 'Pagina dedicada'");
    expect(source).not.toContain("destinationLabel: 'Dashboard >");
  });

  it('redistribution navigation points to the public statistics landing', () => {
    const source = readSource('src/lib/public-navigation.ts');
    expect(source).toContain("href: appRoutes.statsRedistribucion()");
    expect(source).not.toContain("href: appRoutes.dashboardRedistribucion()");
    expect(source).not.toContain("href: appRoutes.seoPage('redistribucion')");
  });

  it('new map CTAs use advancedMap instead of statsMapa', () => {
    const files = [
      'src/app/estadisticas/index.tsx',
      'src/app/estadisticas/barrios/index.tsx',
      'src/app/estadisticas/barrios/$districtSlug.tsx',
      'src/app/estadisticas/horarios.tsx',
    ];

    for (const file of files) {
      const source = readSource(file);
      expect(source, file).toContain('appRoutes.advancedMap()');
      expect(source, file).not.toContain('appRoutes.statsMapa()');
    }
  });

  it('dashboard footer year avoids client-only state hydration pattern', () => {
    const source = readSource('src/app/dashboard/_components/DashboardClient.tsx');
    expect(source).toContain('function FooterYear()');
    expect(source).not.toMatch(/FooterYear[\s\S]*useState\(/);
    expect(source).not.toMatch(/FooterYear[\s\S]*setYear\(/);
  });

  it('route registry avoids indexable legacy map and inconsistent labels', () => {
    const source = readSource('src/lib/routes.ts');
    expect(source).not.toMatch(/id: 'stats-mapa',[\s\S]*?label: 'Mapa'/);
    expect(source).not.toContain("label: 'Developers'");
    expect(source).not.toContain("label: 'Redistribucion'");
    expect(source).toContain("label: 'API'");
    expect(source).toContain("label: 'Redistribución'");
  });

  it('footer clarifies data freshness timestamp', () => {
    const source = readSource('src/components/Footer.tsx');
    expect(source).toContain("t('footer.lastSample'");
    expect(MESSAGE_CATALOGS.es['footer.lastSample']).toContain('Última muestra de datos de {system}');
    expect(source).not.toContain('Última actualización:');
  });

  it('dashboard status route redirects to the public status page', () => {
    const source = readSource('src/app/dashboard/status/index.tsx');
    expect(source).toContain('redirect');
    expect(source).toContain('appRoutes.status()');
    expect(source).not.toContain('Estado del dashboard');
  });

  it('Bici Radar no anuncia funciones offline ni acceso de testers', () => {
    const source = readSource('src/app/biciradar.tsx');
    expect(source).toContain('Alertas inteligentes');
    expect(source).toContain('Según ciudad');
    expect(source).toContain('Bicis eléctricas');
    expect(source).toContain('posición actual');
    expect(source).not.toContain('Modo offline');
    expect(source).not.toContain('En pruebas');
    expect(source).not.toContain('testers');
    expect(source).not.toContain('grupo de');
  });

  it('clipboard failures show a visible fallback', () => {
    const compare = readSource('src/app/comparar/_components/InteractiveComparePanel.tsx');
    const rebalancing = readSource('src/app/dashboard/redistribucion/_components/RebalancingTable.tsx');
    const alerts = readSource('src/app/dashboard/alertas/_components/AlertsHistoryClient.tsx');

    expect(compare).toContain('Selecciona y copia la URL compartible de arriba');
    expect(rebalancing).toContain('Usa Exportar CSV como alternativa');
    expect(alerts).toContain('Usa el CSV como alternativa');
  });

  it('alerts history avoids redundant URL replace navigation', () => {
    const alerts = readSource('src/app/dashboard/alertas/_components/AlertsHistoryClient.tsx');
    expect(alerts).toContain('if (viewQueryString === searchQueryString) {');
    expect(alerts).toContain('return;');
    expect(alerts).not.toContain('navUrl === currentUrl');
  });

  it('home positions the observatory separately from BiciRadar', () => {
    const source = readSource('src/app/index.tsx');
    const mapSection = readSource('src/app/_components/home/HomeMapSection.tsx');
    const liveSection = readSource('src/app/_components/home/HomeLiveSection.tsx');
    const diagnosis = readSource('src/app/_components/home/HomeDiagnosis.tsx');

    expect(source).toContain("t('home.hero.eyebrow'");
    expect(source).toContain("t('home.hero.title'");
    expect(MESSAGE_CATALOGS.es['home.hero.eyebrow']).toBe('Datos públicos de {system} {city}');
    expect(MESSAGE_CATALOGS.es['home.hero.title']).toBe('Entiende cómo está {system} {city} ahora');
    expect(source).toContain('<HomeStatusHero');
    expect(source).toContain('<HomeLiveSection');
    expect(mapSection).toContain('biciradar_handoff_clicked');
    expect(mapSection).toContain("t('home.map.cta')");
    expect(MESSAGE_CATALOGS.es['home.map.cta']).toContain('Bicis cerca de ti');
    expect(diagnosis).toContain("t('home.diagnosis.disclaimer')");
    expect(MESSAGE_CATALOGS.es['home.diagnosis.disclaimer']).toContain(
      'no es el número oficial de viajes',
    );
    expect(source).not.toContain('Usar mi ubicación');
    expect(liveSection).not.toContain('Usar mi ubicación');
    expect(mapSection).not.toContain('Usar mi ubicación');
  });

  it('public search describes station search accurately', () => {
    const source = readSource('src/app/_components/PublicSearchForm.tsx');
    expect(source).toContain("t('home.search.label')");
    expect(source).toContain("t('home.search.placeholder')");
    expect(MESSAGE_CATALOGS.es['home.search.label']).toBe('Buscar estación o barrio');
    expect(MESSAGE_CATALOGS.es['home.search.placeholder']).toBe('Busca una estación o barrio por nombre o ID');
    expect(source).not.toContain('Buscador global');
    expect(source).not.toContain('barrios, informes o endpoints API');
    expect(MESSAGE_CATALOGS.en['home.search.label']).toBe('Search station or district');
    expect(MESSAGE_CATALOGS.en['home.search.placeholder']).toBe(
      'Search a station or district by name or ID',
    );
  });

  it('public copy avoids stale dashboard wording in key visible strings', () => {
    const home = readSource('src/app/index.tsx');
    const status = readSource('src/app/estado.tsx');
    const report = readSource('src/app/informes.$month.tsx');
    const compare = readSource('src/app/comparar.tsx');
    const station = readSource('src/app/estadisticas/estaciones/$stationId.tsx');

    expect(home).not.toMatch(/mapa en vivo|buscador global/i);
    expect(status).not.toMatch(/afecten al dashboard|Entender metodologia|Aqui aparecen|senal de estabilidad|De donde salen|Ultimo informe/i);
    expect(report).not.toContain('entra al dashboard filtrado por mes');
    expect(compare).not.toContain('Abrir analisis en el dashboard');
    expect(station).not.toContain('abre el dashboard');
  });

  it('developers page uses user-facing API language consistently', () => {
    const source = readSource('src/app/developers.tsx');
    expect(source).toContain('API pública');
    expect(source).toContain('Histórico, CSV y versiones de datos');
    expect(source).toContain('getBrandName()');
    expect(source).not.toMatch(/API publica|La documentacion|historico agregado|BiziDashboard|Version API|Ultima generacion|Limites y politicas|Licencia del codigo/);
  });

  it('dashboard search placeholders use polished Spanish', () => {
    const header = readSource('src/app/dashboard/_components/DashboardHeader.tsx');
    const rankings = readSource('src/app/dashboard/_components/RankingsTable.tsx');
    expect(header).toContain('Buscar estación, ID o barrio');
    expect(rankings).toContain('Buscar estación');
    expect(header).not.toContain('Buscar estacion');
    expect(rankings).not.toContain('Buscar estacion');
  });

  it('dashboard empty states suggest a user action', () => {
    const alerts = readSource('src/app/dashboard/alertas/_components/AlertsHistoryClient.tsx');
    const rebalancing = readSource('src/app/dashboard/redistribucion/_components/RebalancingTable.tsx');

    expect(alerts).toContain('Limpia filtros o amplía el rango de fechas');
    expect(rebalancing).toContain('Limpia filtros o cambia clasificación y urgencia');
  });

  it('dashboard pages do not render the public Header', () => {
    const rootSource = readSource('src/app/__root.tsx');
    expect(rootSource).toContain('<Header />');
    expect(rootSource).not.toContain('isDashboard');
    expect(rootSource).not.toContain('startsWith(\'/dashboard\')');
  });

  it('dashboard station detail exposes a real h1 and a defined route title', () => {
    const routeSource = readSource('src/app/dashboard/estaciones/$stationId.tsx');
    const panelSource = readSource('src/app/dashboard/_components/StationDetailPanel.tsx');

    expect(routeSource).toContain('const title = `Estación ${stationId} - ${getBrandName()}`');
    expect(routeSource).toContain('title,');
    expect(panelSource).toContain('<h1 className="text-3xl font-bold tracking-tight text-[var(--foreground)]">{station.name}</h1>');
  });

  it('dashboard route links include redistribucion in all dashboard pages', () => {
    const dashboardPages = [
      'src/app/dashboard/_components/DashboardHeader.tsx',
      'src/app/dashboard/flujo/index.tsx',
      'src/app/dashboard/conclusiones/index.tsx',
      'src/app/dashboard/ayuda/_components/HelpCenterClient.tsx',
      'src/app/dashboard/alertas/_components/AlertsHistoryClient.tsx',
      'src/app/dashboard/estaciones/_components/StationsDirectoryClient.tsx',
    ];

    for (const file of dashboardPages) {
      const source = readSource(file);
      expect(source, file).toMatch(/redistribucion/);
    }
  });

  it('home explore section uses TrackedLink instead of native anchor', () => {
    const source = readSource('src/app/_components/HomeExploreSection.tsx');
    expect(source).toContain('TrackedLink');
    expect(source).not.toMatch(/<a\s/);
  });

  it('informes page uses TrackedLink for monthly report navigation', () => {
    const source = readSource('src/app/informes/index.tsx');
    expect(source).toContain('TrackedLink');
    expect(source).toContain('appRoutes.reportMonth');
  });

  it('interactive routes keep selective SSR and typed search schemas', () => {
    const dashboardRoute = readSource('src/app/dashboard/route.tsx');
    const dashboardIndex = readSource('src/app/dashboard/index.tsx');
    const flow = readSource('src/app/dashboard/flujo/index.tsx');
    const conclusions = readSource('src/app/dashboard/conclusiones/index.tsx');
    const rebalancing = readSource('src/app/dashboard/redistribucion/index.tsx');
    const alerts = readSource('src/app/dashboard/alertas/index.tsx');
    const compare = readSource('src/app/comparar.tsx');
    const explore = readSource('src/app/explorar.tsx');

    expect(dashboardRoute).toContain("ssr: 'data-only'");
    expect(compare).toContain("ssr: 'data-only'");
    expect(explore).toContain("ssr: 'data-only'");

    const typedSearchPattern = /validateSearch: (z\.object\(|\w*[Ss]earchSchema\b)/;
    expect(dashboardIndex).toMatch(typedSearchPattern);
    expect(flow).toMatch(typedSearchPattern);
    expect(conclusions).toMatch(typedSearchPattern);
    expect(rebalancing).toMatch(typedSearchPattern);
    expect(alerts).toMatch(typedSearchPattern);
    expect(compare).toMatch(typedSearchPattern);
    expect(explore).toMatch(typedSearchPattern);
  });
});
