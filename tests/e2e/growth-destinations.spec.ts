import { expect, test, type Locator, type Page } from '@playwright/test';

const PILOT_DESTINATIONS = [
  { slug: 'estacion-delicias', name: 'Estación Zaragoza-Delicias' },
  { slug: 'campus-san-francisco', name: 'Campus San Francisco (Universidad de Zaragoza)' },
  { slug: 'hospital-miguel-servet', name: 'Hospital Universitario Miguel Servet' },
  { slug: 'plaza-del-pilar', name: 'Plaza del Pilar' },
  { slug: 'parque-grande', name: 'Parque Grande José Antonio Labordeta' },
] as const;

function getPathname(url: string): string {
  return new URL(url).pathname;
}

async function tabTo(page: Page, target: Locator, maxPresses = 180): Promise<void> {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });

  for (let index = 0; index < maxPresses; index += 1) {
    await page.keyboard.press('Tab');
    if (await target.evaluate((node) => node === document.activeElement)) {
      return;
    }
  }

  throw new Error(`No se pudo alcanzar el elemento con Tab tras ${maxPresses} intentos.`);
}

test.describe('destinos en escritorio', () => {
  test('índice y ficha cargan por URL directa con enlaces internos y externos', async ({ page }) => {
    const indexResponse = await page.goto('/destinos', { waitUntil: 'domcontentloaded' });
    expect(indexResponse?.status()).toBeLessThan(400);

    await expect(
      page.getByRole('heading', { level: 1, name: /Destinos de .* en Zaragoza/ }),
    ).toBeVisible({ timeout: 15_000 });

    const breadcrumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(breadcrumbs).toContainText('Destinos');
    await expect(breadcrumbs.getByRole('link', { name: 'Inicio', exact: true })).toHaveAttribute(
      'href',
      '/',
    );

    for (const destination of PILOT_DESTINATIONS) {
      const card = page.locator('article').filter({
        has: page.getByRole('heading', { level: 2, name: destination.name, exact: true }),
      });
      await expect(card).toBeVisible();
      await expect(
        card.getByRole('link', {
          name: `Ver detalle de ${destination.name}`,
          exact: true,
        }),
      ).toHaveAttribute('href', `/destinos/${destination.slug}`);
    }

    await page
      .getByRole('link', { name: 'Ver detalle de Plaza del Pilar', exact: true })
      .click();
    await expect.poll(() => getPathname(page.url())).toBe('/destinos/plaza-del-pilar');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Plaza del Pilar', exact: true }),
    ).toBeVisible({ timeout: 15_000 });

    const detailBreadcrumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(
      detailBreadcrumbs.getByRole('link', { name: 'Destinos', exact: true }),
    ).toHaveAttribute('href', '/destinos');
    await expect(detailBreadcrumbs).toContainText('Plaza del Pilar');

    await expect(page.getByRole('button', { name: 'Compartir', exact: true })).toBeVisible();
    const osmLink = page.getByRole('link', {
      name: 'Ver zona en OpenStreetMap',
      exact: true,
    });
    await expect(osmLink).toHaveAttribute('href', /openstreetmap\.org/);
    await expect(osmLink).toHaveAttribute('target', '_blank');
    await expect(
      page.getByRole('heading', { level: 2, name: 'Mapa y localización', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', {
        level: 2,
        name: 'Preguntas frecuentes sobre Plaza del Pilar',
        exact: true,
      }),
    ).toBeVisible();

    // La ficha debe mostrar disponibilidad o un estado vacío/degradado explícito,
    // nunca una sección de cifras en blanco.
    await expect(
      page
        .getByText(
          /^(Estaciones cercanas|Disponibilidad no disponible ahora mismo|Datos de estaciones desactualizados|Sin datos de disponibilidad suficientes|Sin estaciones cercanas dentro del radio)$/,
        )
        .first(),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Error interno' })).toHaveCount(0);
  });

  test('navegación por teclado activa enlaces y preguntas frecuentes', async ({ page }) => {
    await page.goto('/destinos', { waitUntil: 'domcontentloaded' });

    const detailLink = page.getByRole('link', {
      name: 'Ver detalle de Campus San Francisco (Universidad de Zaragoza)',
      exact: true,
    });
    await expect(detailLink).toBeVisible({ timeout: 15_000 });

    await tabTo(page, detailLink);
    await expect(detailLink).toBeFocused();
    await page.keyboard.press('Enter');

    await expect.poll(() => getPathname(page.url())).toBe('/destinos/campus-san-francisco');
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Campus San Francisco (Universidad de Zaragoza)',
        exact: true,
      }),
    ).toBeVisible({ timeout: 15_000 });

    const details = page.locator('details').first();
    const summary = details.locator('summary');
    await expect(summary).toBeVisible();

    await tabTo(page, summary);
    await expect(summary).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(details).toHaveJSProperty('open', true);
    await page.keyboard.press('Space');
    await expect(details).toHaveJSProperty('open', false);
  });

  test('destino inexistente responde 404 y ofrece enlaces de recuperación', async ({ page }) => {
    const response = await page.goto('/destinos/no-existe', {
      waitUntil: 'domcontentloaded',
    });
    expect(response?.status()).toBe(404);

    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'No encontramos este destino',
        exact: true,
      }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByText(/No hay ninguna ficha publicada para «no existe»/),
    ).toBeVisible();

    const backLink = page.getByRole('link', {
      name: 'Ver destinos publicados',
      exact: true,
    });
    await expect(backLink).toHaveAttribute('href', '/destinos');
    await expect(
      page.getByRole('link', { name: 'Abrir Biciradar', exact: true }),
    ).toHaveAttribute('href', '/biciradar');
    await backLink.click();

    await expect.poll(() => getPathname(page.url())).toBe('/destinos');
    await expect(
      page.getByRole('heading', { level: 1, name: /Destinos de .* en Zaragoza/ }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Error interno' })).toHaveCount(0);
  });

  test('responde en tema oscuro y permite cambiar a claro', async ({ page }) => {
    await page.addInitScript(() => {
      try {
        window.localStorage.setItem('bizidashboard-theme', 'dark');
      } catch {
        // Sin almacenamiento disponible el navegador usará su preferencia.
      }
    });

    await page.goto('/destinos', { waitUntil: 'domcontentloaded' });
    const html = page.locator('html');
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(
      page.getByRole('heading', { level: 1, name: /Destinos de .* en Zaragoza/ }),
    ).toBeVisible({ timeout: 15_000 });

    const toggle = page.getByRole('button', {
      name: /^Cambiar tema a (claro|oscuro)$/,
    });
    await expect(toggle).toBeEnabled({ timeout: 15_000 });
    await expect(toggle).toHaveAttribute('aria-label', 'Cambiar tema a claro');
    await toggle.click();

    await expect(html).not.toHaveClass(/\bdark\b/);
    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(toggle).toHaveAttribute('aria-label', 'Cambiar tema a oscuro');
    await expect
      .poll(() => page.evaluate(() => window.localStorage.getItem('bizidashboard-theme')))
      .toBe('light');
  });
});

test.describe('destinos en móvil', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('enlace del pie, detalle y adaptación sin desbordamiento horizontal', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const footerLink = page
      .locator('footer')
      .getByRole('link', { name: 'Destinos', exact: true });
    await expect(footerLink).toBeVisible({ timeout: 15_000 });
    await footerLink.click();

    await expect.poll(() => getPathname(page.url())).toBe('/destinos');
    await expect(
      page.getByRole('heading', { level: 1, name: /Destinos de .* en Zaragoza/ }),
    ).toBeVisible({ timeout: 15_000 });

    const detailLink = page.getByRole('link', {
      name: 'Ver detalle de Estación Zaragoza-Delicias',
      exact: true,
    });
    await expect(detailLink).toBeVisible();
    await detailLink.click();

    await expect.poll(() => getPathname(page.url())).toBe('/destinos/estacion-delicias');
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Estación Zaragoza-Delicias',
        exact: true,
      }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByRole('link', { name: 'Ver zona en OpenStreetMap', exact: true }),
    ).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});
