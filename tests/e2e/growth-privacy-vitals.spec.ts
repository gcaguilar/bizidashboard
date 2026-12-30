import { expect, test, type Page } from '@playwright/test';

const ANALYTICS_CONSENT_STORAGE_KEY = 'bizidashboard:analytics-consent:v1';

// Objetivos de laboratorio documentados en docs/growth/10-performance.md.
// No se mezclan con Core Web Vitals de campo (PostHog $web_vitals).
const LAB_TARGETS = {
  lcpMs: 2500,
  cls: 0.1,
  inpMs: 200,
} as const;

const GROWTH_SURFACES = [
  { name: 'destinos hub', route: '/destinos' },
  { name: 'destino detalle', route: '/destinos/plaza-del-pilar' },
  { name: 'descubrimientos hub', route: '/descubre' },
  { name: 'eventos hub', route: '/eventos' },
  { name: 'eventos año', route: '/eventos/2026' },
  { name: 'evento detalle', route: '/eventos/2026/cincomarzada' },
] as const;

const VITALS_INIT_SCRIPT = `
(() => {
  const state = { lcp: null, cls: 0, fcp: null, inp: null };
  window.__growthLabVitals = state;

  try {
    window.localStorage.setItem('${ANALYTICS_CONSENT_STORAGE_KEY}', 'denied');
  } catch {}

  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        state.lcp = entry.startTime;
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch {}

  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue;
        state.cls += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch {}

  try {
    const fcp = performance.getEntriesByName('first-contentful-paint')[0];
    if (fcp) {
      state.fcp = fcp.startTime;
    } else {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.name === 'first-contentful-paint') {
            state.fcp = entry.startTime;
          }
        }
      }).observe({ type: 'paint', buffered: true });
    }
  } catch {}
})();
`;

type LabMetrics = {
  fcpMs: number | null;
  lcpMs: number | null;
  cls: number | null;
  inpMs: number | null;
  inpStatus: string;
  ttfbMs: number | null;
  domContentLoadedMs: number | null;
  loadEventEndMs: number | null;
  navDurationMs: number | null;
  transferSizeBytes: number | null;
  decodedBodySizeBytes: number | null;
};

function roundMs(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : null;
}

async function interceptExternalRequests(page: Page, baseURL: string | undefined): Promise<string[]> {
  const requests: string[] = [];
  const origin = new URL(baseURL ?? 'http://localhost:3000').origin;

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

    requests.push(rawUrl);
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

async function readLabMetrics(page: Page): Promise<LabMetrics> {
  const raw = await page.evaluate(() => {
    const state = (
      window as unknown as {
        __growthLabVitals?: {
          lcp: number | null;
          cls: number;
          fcp: number | null;
          inp: number | null;
        };
      }
    ).__growthLabVitals;
    const nav = performance.getEntriesByType('navigation')[0] as
      | PerformanceNavigationTiming
      | undefined;
    return {
      lcp: state?.lcp ?? null,
      cls: state?.cls ?? null,
      fcp: state?.fcp ?? null,
      inp: state?.inp ?? null,
      responseStart: nav?.responseStart ?? null,
      domContentLoaded: nav?.domContentLoadedEventEnd ?? null,
      loadEventEnd: nav?.loadEventEnd ?? null,
      duration: nav?.duration ?? null,
      transferSize: nav?.transferSize ?? null,
      decodedBodySize: nav?.decodedBodySize ?? null,
    };
  });

  return {
    fcpMs: roundMs(raw.fcp),
    lcpMs: roundMs(raw.lcp),
    cls: typeof raw.cls === 'number' ? Number(raw.cls.toFixed(4)) : null,
    inpMs: roundMs(raw.inp),
    inpStatus: raw.inp === null ? 'not_measured_no_interaction' : 'measured_lab_interaction',
    ttfbMs: roundMs(raw.responseStart),
    domContentLoadedMs: roundMs(raw.domContentLoaded),
    loadEventEndMs: roundMs(raw.loadEventEnd),
    navDurationMs: roundMs(raw.duration),
    transferSizeBytes: typeof raw.transferSize === 'number' ? raw.transferSize : null,
    decodedBodySizeBytes:
      typeof raw.decodedBodySize === 'number' ? raw.decodedBodySize : null,
  };
}

test.describe('rendimiento local de laboratorio en superficies de crecimiento', () => {
  for (const surface of GROWTH_SURFACES) {
    test(`${surface.name} (${surface.route}) cumple el presupuesto de laboratorio`, async ({
      page,
      baseURL,
    }) => {
      const externalRequests = await interceptExternalRequests(page, baseURL);
      await page.addInitScript({ content: VITALS_INIT_SCRIPT });

      const response = await page.goto(surface.route, {
        waitUntil: 'load',
        timeout: 60_000,
      });
      expect(response?.status(), `${surface.route}: estado HTTP`).toBeLessThan(400);
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 15_000 });

      await expect
        .poll(
          () =>
            page.evaluate(
              () =>
                (
                  window as unknown as {
                    __growthLabVitals?: { lcp: number | null };
                  }
                ).__growthLabVitals?.lcp ?? null,
            ),
          { timeout: 5_000 },
        )
        .not.toBeNull();
      await page.waitForTimeout(500);

      const metrics = await readLabMetrics(page);
      const labEvidence = {
        measurementContext: 'lab',
        route: surface.route,
        metrics,
        targets: LAB_TARGETS,
        fieldMetrics: {
          included: false,
          reason:
            'Este test mide laboratorio local; los Core Web Vitals de campo vía PostHog $web_vitals se documentan por separado.',
        },
      };

      await test.info().attach('lab-metrics', {
        body: JSON.stringify(labEvidence, null, 2),
        contentType: 'application/json',
      });

      expect(metrics.fcpMs, `${surface.route}: FCP medible`).not.toBeNull();
      expect(metrics.fcpMs!, `${surface.route}: FCP laboratorio`).toBeGreaterThan(0);
      expect(metrics.lcpMs, `${surface.route}: LCP medible`).not.toBeNull();
      expect(metrics.lcpMs!, `${surface.route}: LCP laboratorio`).toBeGreaterThan(0);
      expect(metrics.cls, `${surface.route}: CLS medible`).not.toBeNull();
      expect(metrics.cls!, `${surface.route}: CLS laboratorio`).toBeGreaterThanOrEqual(0);

      expect(
        metrics.lcpMs!,
        `${surface.route}: LCP de laboratorio supera ${LAB_TARGETS.lcpMs}ms`,
      ).toBeLessThanOrEqual(LAB_TARGETS.lcpMs);
      expect(
        metrics.cls!,
        `${surface.route}: CLS de laboratorio supera ${LAB_TARGETS.cls}`,
      ).toBeLessThanOrEqual(LAB_TARGETS.cls);

      // Sin interacción simulada no hay INP válido: se informa null, no un 0 inventado.
      expect(metrics.inpMs, `${surface.route}: INP sin interacción`).toBeNull();
      expect(metrics.inpStatus).toBe('not_measured_no_interaction');

      expect(
        externalRequests,
        `${surface.route}: peticiones externas con consentimiento denegado`,
      ).toEqual([]);
    });
  }
});
