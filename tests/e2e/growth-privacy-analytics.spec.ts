import { expect, test, type Page } from '@playwright/test';

const ANALYTICS_CONSENT_STORAGE_KEY = 'bizidashboard:analytics-consent:v1';

const GROWTH_ROUTES = [
  '/destinos',
  '/destinos/plaza-del-pilar',
  '/descubre',
  '/eventos',
  '/eventos/2026',
  '/eventos/2026/cincomarzada',
] as const;

type ExternalRequestRecord = {
  url: string;
  hostname: string;
  method: string;
  resourceType: string;
  postData: string | null;
};

function localOrigin(baseURL: string | undefined): string {
  return new URL(baseURL ?? 'http://localhost:3000').origin;
}

async function interceptExternalRequests(
  page: Page,
  baseURL: string | undefined,
): Promise<ExternalRequestRecord[]> {
  const requests: ExternalRequestRecord[] = [];
  const origin = localOrigin(baseURL);

  await page.route('**/*', async (route) => {
    const request = route.request();
    const rawUrl = request.url();

    if (!/^https?:/i.test(rawUrl)) {
      await route.continue();
      return;
    }

    const url = new URL(rawUrl);
    if (url.origin === origin) {
      await route.continue();
      return;
    }

    requests.push({
      url: rawUrl,
      hostname: url.hostname,
      method: request.method(),
      resourceType: request.resourceType(),
      postData: request.postData(),
    });

    // Everything external is stopped in the browser. Analytics API calls get a
    // local response so the SDK does not retry, but no packet leaves the host.
    if (request.resourceType() === 'script' || request.resourceType() === 'stylesheet') {
      await route.abort('blockedbyclient');
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '{"status":1}',
    });
  });

  return requests;
}

async function expectGrowthPageReady(page: Page, route: string): Promise<void> {
  const response = await page.goto(route, { waitUntil: 'domcontentloaded' });
  expect(response?.status(), route).toBeLessThan(400);
  await expect(page.locator('h1').first(), route).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(300);
}

async function readAnalyticsState(page: Page): Promise<{
  consent: string | null;
  posthogKeys: string[];
  analyticsUrls: string[];
}> {
  return page.evaluate(() => {
    const keys = (store: Storage): string[] => {
      try {
        return Array.from({ length: store.length }, (_, index) => store.key(index)).filter(
          (key): key is string => Boolean(key),
        );
      } catch {
        return [];
      }
    };

    const posthogKeys = [...keys(window.localStorage), ...keys(window.sessionStorage)].filter(
      (key) => key.toLowerCase().includes('posthog') || key.toLowerCase().startsWith('ph_'),
    );

    const scriptUrls = Array.from(document.scripts)
      .map((script) => script.src)
      .filter(Boolean);
    const resourceUrls = performance
      .getEntriesByType('resource')
      .map((entry) => entry.name);
    const analyticsUrls = [...scriptUrls, ...resourceUrls].filter((url) =>
      /posthog|umami|plausible|matomo|google-analytics|googletagmanager|segment\.io|mixpanel|amplitude/i.test(
        url,
      ),
    );

    let consent: string | null = null;
    try {
      consent = window.localStorage.getItem('bizidashboard:analytics-consent:v1');
    } catch {
      consent = null;
    }

    return { consent, posthogKeys, analyticsUrls };
  });
}

async function expectNoTracking(page: Page, context: string): Promise<void> {
  const state = await readAnalyticsState(page);
  expect(state.posthogKeys, `${context}: claves de PostHog`).toEqual([]);
  expect(state.analyticsUrls, `${context}: recursos de analítica`).toEqual([]);
}

async function hasAnalyticsBanner(page: Page): Promise<boolean> {
  const banner = page.locator('[data-analytics-consent="banner"]');
  try {
    await banner.waitFor({ state: 'visible', timeout: 2_000 });
    return true;
  } catch {
    return false;
  }
}

function allowedAnalyticsHosts(): Set<string> {
  const hosts = new Set([
    'eu.i.posthog.com',
    'eu.posthog.com',
    'eu-assets.i.posthog.com',
  ]);
  const customHost = process.env.POSTHOG_HOST?.trim();
  if (customHost) {
    try {
      hosts.add(new URL(customHost).hostname);
    } catch {
      // Si la variable no es una URL válida, se mantienen solo los hosts EU.
    }
  }
  return hosts;
}

test.describe('consentimiento analítico en superficies de crecimiento', () => {
  test('sin decisión previa no carga analítica ni contacta terceros en las nuevas superficies', async ({
    page,
    baseURL,
  }) => {
    const externalRequests = await interceptExternalRequests(page, baseURL);

    for (const route of GROWTH_ROUTES) {
      await expectGrowthPageReady(page, route);
      const state = await readAnalyticsState(page);
      expect(state.consent, `${route}: consentimiento inicial`).toBeNull();
      await expectNoTracking(page, route);
      expect(externalRequests, `${route}: peticiones externas antes de consentir`).toEqual([]);
    }

    const banner = page.locator('[data-analytics-consent="banner"]');
    if (await banner.isVisible()) {
      await expect(banner.getByRole('button', { name: 'Aceptar analítica', exact: true })).toBeVisible();
      await expect(banner.getByRole('button', { name: 'Rechazar analítica', exact: true })).toBeVisible();
      await expect(banner.getByRole('button', { name: 'Configurar', exact: true })).toBeVisible();
      expect(externalRequests).toEqual([]);
    }
  });

  test('rechazar desde el banner bloquea el SDK y persiste al recargar y navegar', async ({
    page,
    baseURL,
  }) => {
    const externalRequests = await interceptExternalRequests(page, baseURL);

    await expectGrowthPageReady(page, '/destinos');
    const banner = page.locator('[data-analytics-consent="banner"]');

    if (await hasAnalyticsBanner(page)) {
      await banner.getByRole('button', { name: 'Rechazar analítica', exact: true }).click();
      await expect(banner).toBeHidden();
    } else {
      test.info().annotations.push({
        type: 'note',
        description:
          'POSTHOG_KEY no está configurado en este entorno; se valida el estado denegado persistido.',
      });
      await page.evaluate((key) => window.localStorage.setItem(key, 'denied'), ANALYTICS_CONSENT_STORAGE_KEY);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 15_000 });
    }

    await expect
      .poll(() => readAnalyticsState(page).then((state) => state.consent))
      .toBe('denied');
    await expectNoTracking(page, '/destinos tras rechazar');
    expect(externalRequests, 'peticiones externas tras rechazar').toEqual([]);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 15_000 });
    await expect(banner).toHaveCount(0);
    expect((await readAnalyticsState(page)).consent).toBe('denied');
    await expectNoTracking(page, '/destinos recargado');

    for (const route of GROWTH_ROUTES) {
      await expectGrowthPageReady(page, route);
      expect((await readAnalyticsState(page)).consent, `${route}: estado persistido`).toBe('denied');
      await expectNoTracking(page, `${route} tras rechazar`);
    }

    expect(externalRequests, 'peticiones externas durante la navegación rechazada').toEqual([]);
  });

  test('una preferencia denegada guardada evita cualquier intento de tracking', async ({
    page,
    baseURL,
  }) => {
    const externalRequests = await interceptExternalRequests(page, baseURL);
    await page.addInitScript((key) => {
      try {
        window.localStorage.setItem(key, 'denied');
      } catch {
        // Sin almacenamiento disponible la app no debe cargar analítica igualmente.
      }
    }, ANALYTICS_CONSENT_STORAGE_KEY);

    for (const route of GROWTH_ROUTES) {
      await expectGrowthPageReady(page, route);
      expect((await readAnalyticsState(page)).consent, `${route}: consentimiento`).toBe('denied');
      await expectNoTracking(page, `${route} con consentimiento denegado`);
    }

    expect(externalRequests, 'peticiones externas con consentimiento denegado').toEqual([]);
  });

  test('aceptar solo contacta PostHog EU interceptado y revocar detiene nuevos envíos', async ({
    page,
    baseURL,
  }) => {
    const externalRequests = await interceptExternalRequests(page, baseURL);

    await expectGrowthPageReady(page, '/destinos');
    const banner = page.locator('[data-analytics-consent="banner"]');
    const configured = await hasAnalyticsBanner(page);
    test.skip(
      !configured,
      'Requiere POSTHOG_KEY y build de producción para ejercitar el flujo de aceptación.',
    );

    await banner.getByRole('button', { name: 'Aceptar analítica', exact: true }).click();
    await expect
      .poll(() => page.evaluate((key) => window.localStorage.getItem(key), ANALYTICS_CONSENT_STORAGE_KEY))
      .toBe('granted');

    // El SDK se importa en un chunk local; el primer evento debe intentar salir
    // hacia el host configurado y queda respondido localmente por el interceptor.
    await expect
      .poll(
        () => externalRequests.filter((request) => /posthog/i.test(request.hostname)).length,
        { timeout: 10_000 },
      )
      .toBeGreaterThan(0);

    const allowedHosts = allowedAnalyticsHosts();
    for (const request of externalRequests) {
      expect(
        allowedHosts.has(request.hostname),
        `Solicitud externa no permitida: ${request.method} ${request.url}`,
      ).toBe(true);
    }

    const preferencesButton = page.getByRole('button', {
      name: 'Preferencias de analítica',
      exact: true,
    });
    await expect(preferencesButton).toBeVisible();
    await preferencesButton.click();

    const dialog = page.locator('[data-analytics-consent="dialog"]');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Revocar consentimiento', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect
      .poll(() => readAnalyticsState(page).then((state) => state.consent))
      .toBe('denied');

    await expect
      .poll(() => readAnalyticsState(page).then((state) => state.posthogKeys))
      .toEqual([]);

    // Deja que un posible lote en vuelo se resuelva antes de fijar la línea base.
    await page.waitForTimeout(750);
    const requestsAfterRevoke = externalRequests.length;

    await page
      .getByRole('link', { name: 'Descubrimientos', exact: true })
      .first()
      .click();
    await expect.poll(() => new URL(page.url()).pathname).toBe('/descubre');
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(500);
    await expectNoTracking(page, '/descubre tras revocar');

    await expectGrowthPageReady(page, '/eventos/2026');
    await page.waitForTimeout(500);
    await expectNoTracking(page, '/eventos/2026 tras revocar');

    expect(
      externalRequests.length,
      'No deben salir nuevas peticiones después de revocar',
    ).toBe(requestsAfterRevoke);
  });
});
