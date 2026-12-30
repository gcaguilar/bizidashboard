import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const DEFAULT_ROUTES = [
  '/destinos',
  '/destinos/plaza-del-pilar',
  '/descubre',
  '/eventos',
  '/eventos/2026',
  '/eventos/2026/cincomarzada',
];

const LAB_TARGETS = {
  lcpMs: 2500,
  cls: 0.1,
  inpMs: 200,
};

const ANALYTICS_CONSENT_STORAGE_KEY = 'bizidashboard:analytics-consent:v1';

const CONSENT_DENIED_INIT_SCRIPT = `
try {
  window.localStorage.setItem('${ANALYTICS_CONSENT_STORAGE_KEY}', 'denied');
} catch {}
`;

function createVitalsCollector() {
  return `
(() => {
  const state = { lcp: null, cls: 0, fcp: null, inp: null };
  window.__growthLabVitals = state;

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
}

function parseArgs(argv) {
  const args = {
    baseUrl:
      process.env.GROWTH_VITALS_BASE_URL ??
      process.env.VITALS_BASE_URL ??
      process.env.APP_URL ??
      'http://localhost:3000',
    outputPath:
      process.env.GROWTH_VITALS_OUTPUT_PATH ?? 'ops/growth-web-vitals-lab.json',
    routes: null,
    runs: 1,
    check: false,
    help: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const current = argv[index];
    const next = argv[index + 1];

    if (current === '--help' || current === '-h') {
      args.help = true;
    } else if (current === '--base-url' && next) {
      args.baseUrl = next;
      index += 1;
    } else if (current === '--output' && next) {
      args.outputPath = next;
      index += 1;
    } else if (current === '--routes' && next) {
      args.routes = next
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean);
      index += 1;
    } else if (current === '--runs' && next) {
      const runs = Number.parseInt(next, 10);
      if (!Number.isInteger(runs) || runs < 1) {
        throw new Error('--runs debe ser un entero positivo.');
      }
      args.runs = runs;
      index += 1;
    } else if (current === '--check') {
      args.check = true;
    } else {
      throw new Error(`Argumento no reconocido: ${current}`);
    }
  }

  if (args.routes) {
    for (const route of args.routes) {
      if (!route.startsWith('/')) {
        throw new Error(`Ruta inválida (debe empezar por /): ${route}`);
      }
    }
  }

  return args;
}

function printHelp() {
  console.log(`Uso: node scripts/growth-vitals.mjs [opciones]

Recoge métricas de laboratorio (no de campo) de las nuevas superficies públicas
con Chromium y Playwright, bloqueando/interceptando cualquier petición externa y
con el consentimiento analítico denegado.

Opciones:
  --base-url <url>     URL base ya arrancada (defecto: GROWTH_VITALS_BASE_URL,
                       VITALS_BASE_URL, APP_URL o http://localhost:3000)
  --routes <lista>     Rutas separadas por comas (defecto: hub y fichas piloto)
  --runs <n>           Repeticiones por ruta (defecto: 1)
  --output <ruta>      JSON de salida (defecto: ops/growth-web-vitals-lab.json)
  --check              Sale con código 1 si se incumple el presupuesto medible
  --help               Muestra esta ayuda`);
}

function roundMs(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null;
  }
  return Math.round(value);
}

function numberOrNull(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

async function measureRoute(browser, baseUrl, route, run) {
  const baseOrigin = new URL(baseUrl).origin;
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    serviceWorkers: 'block',
  });
  const externalRequests = [];

  try {
    await context.addInitScript({ content: CONSENT_DENIED_INIT_SCRIPT });
    await context.addInitScript({ content: createVitalsCollector() });

    await context.route('**/*', async (routeHandler) => {
      const request = routeHandler.request();
      const rawUrl = request.url();
      if (!/^https?:/i.test(rawUrl)) {
        await routeHandler.continue();
        return;
      }

      const url = new URL(rawUrl);
      if (url.origin === baseOrigin) {
        await routeHandler.continue();
        return;
      }

      externalRequests.push(rawUrl);
      if (request.resourceType() === 'script' || request.resourceType() === 'stylesheet') {
        await routeHandler.abort('blockedbyclient');
        return;
      }
      await routeHandler.fulfill({
        status: 200,
        contentType: 'application/json',
        body: '{"status":1}',
      });
    });

    const page = await context.newPage();
    const url = new URL(route, baseUrl).toString();
    const start = Date.now();
    const response = await page.goto(url, { waitUntil: 'load', timeout: 60_000 });

    await page
      .waitForFunction(
        () => {
          const state = window.__growthLabVitals;
          return Boolean(state && typeof state.lcp === 'number');
        },
        null,
        { timeout: 5_000 },
      )
      .catch(() => {});
    await page.waitForTimeout(750);

    const vitals = await page.evaluate(() => {
      const state = window.__growthLabVitals ?? {};
      const nav = performance.getEntriesByType('navigation')[0];
      return {
        lcp: state.lcp ?? null,
        cls: state.cls ?? null,
        fcp: state.fcp ?? null,
        inp: state.inp ?? null,
        responseStart: nav?.responseStart ?? null,
        domContentLoaded: nav?.domContentLoadedEventEnd ?? null,
        loadEventEnd: nav?.loadEventEnd ?? null,
        duration: nav?.duration ?? null,
        transferSize: nav?.transferSize ?? null,
        decodedBodySize: nav?.decodedBodySize ?? null,
      };
    });

    const status = response?.status() ?? null;
    return {
      route,
      run,
      url,
      status,
      measuredAt: new Date().toISOString(),
      elapsedMs: Date.now() - start,
      measurementContext: 'lab',
      analyticsConsent: 'denied',
      externalRequestsBlocked: externalRequests,
      metrics: {
        fcpMs: roundMs(vitals.fcp),
        lcpMs: roundMs(vitals.lcp),
        cls:
          typeof vitals.cls === 'number' && Number.isFinite(vitals.cls)
            ? Number(vitals.cls.toFixed(4))
            : null,
        // Sin interacción no hay INP medible; se deja null en vez de inventar 0.
        inpMs: null,
        inpStatus: vitals.inp === null ? 'not_measured_no_interaction' : 'measured',
        ttfbMs: roundMs(vitals.responseStart),
        domContentLoadedMs: roundMs(vitals.domContentLoaded),
        loadEventEndMs: roundMs(vitals.loadEventEnd),
        navDurationMs: roundMs(vitals.duration),
        transferSizeBytes: numberOrNull(vitals.transferSize),
        decodedBodySizeBytes: numberOrNull(vitals.decodedBodySize),
      },
    };
  } finally {
    await context.close();
  }
}

function checkResult(entry) {
  const { metrics, status, externalRequestsBlocked } = entry;
  return {
    httpOk: typeof status === 'number' && status < 400,
    lcpWithinTarget:
      typeof metrics.lcpMs === 'number' && metrics.lcpMs <= LAB_TARGETS.lcpMs,
    clsWithinTarget:
      typeof metrics.cls === 'number' && metrics.cls <= LAB_TARGETS.cls,
    // No se evalúa INP si no hay interacción medida.
    inpWithinTarget: null,
    noExternalRequests: externalRequestsBlocked.length === 0,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const routes = args.routes ?? DEFAULT_ROUTES;
  const browser = await chromium.launch({ headless: true });
  const results = [];

  try {
    for (const route of routes) {
      for (let run = 1; run <= args.runs; run += 1) {
        results.push(await measureRoute(browser, args.baseUrl, route, run));
      }
    }
  } finally {
    await browser.close();
  }

  const checks = results.map((entry) => {
    const evaluated = checkResult(entry);
    const ok = Object.entries(evaluated).every(
      ([key, value]) => key === 'inpWithinTarget' || value === true,
    );
    return {
      route: entry.route,
      run: entry.run,
      status: entry.status,
      measurementContext: 'lab',
      fcpMs: entry.metrics.fcpMs,
      lcpMs: entry.metrics.lcpMs,
      cls: entry.metrics.cls,
      inpMs: null,
      inpStatus: entry.metrics.inpStatus,
      ttfbMs: entry.metrics.ttfbMs,
      ok,
      ...evaluated,
    };
  });

  const ok = checks.every((check) => check.ok);
  const report = {
    schemaVersion: 1,
    measurementContext: 'lab',
    measuredAt: new Date().toISOString(),
    baseUrl: args.baseUrl,
    methodology: {
      source: 'Playwright Chromium local (laboratorio)',
      viewport: '1280x800',
      cache: 'contexto de navegador nuevo por ruta y repetición',
      networkThrottling: 'ninguno',
      cpuThrottling: 'ninguno',
      analytics: 'consentimiento denegado y peticiones externas interceptadas',
      inp: 'No se mide INP sin interacción; se informa null y no se estima.',
      fieldSeparation:
        'Estas cifras de laboratorio no son Core Web Vitals de campo; los datos reales vía PostHog $web_vitals se documentan por separado.',
    },
    targets: LAB_TARGETS,
    fieldMetrics: {
      included: false,
      values: null,
      reason:
        'El script local no consulta ni inventa métricas de usuarios reales; usar PostHog $web_vitals para campo.',
    },
    summary: {
      ok,
      routes: routes.length,
      runs: results.length,
      measurementContext: 'lab',
      checks,
    },
    results,
  };

  const outputAbsPath = path.resolve(process.cwd(), args.outputPath);
  await fs.mkdir(path.dirname(outputAbsPath), { recursive: true });
  await fs.writeFile(outputAbsPath, JSON.stringify(report, null, 2), 'utf8');

  console.log(
    JSON.stringify(
      {
        output: outputAbsPath,
        measurementContext: 'lab',
        fieldMetricsIncluded: false,
        summary: report.summary,
      },
      null,
      2,
    ),
  );

  if (args.check && !ok) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
