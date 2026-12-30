import { expect, test, type Locator, type Page } from '@playwright/test';

function getPathname(url: string): string {
  return new URL(url).pathname;
}

async function tabTo(page: Page, target: Locator, maxPresses = 220): Promise<void> {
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

test.describe('acontecimientos en escritorio', () => {
  test('índice, año y ficha cargan por URL directa con enlaces internos y fuentes', async ({
    page,
  }) => {
    const indexResponse = await page.goto('/eventos', { waitUntil: 'domcontentloaded' });
    expect(indexResponse?.status()).toBeLessThan(400);

    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Acontecimientos y festivos en Zaragoza',
        exact: true,
      }),
    ).toBeVisible({ timeout: 15_000 });

    const breadcrumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(breadcrumbs).toContainText('Eventos');
    await expect(breadcrumbs.getByRole('link', { name: 'Inicio', exact: true })).toHaveAttribute(
      'href',
      '/',
    );
    await expect(
      page.getByRole('heading', { level: 2, name: '2026 en Zaragoza', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: '2027 en Zaragoza', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Ver archivo de prensa', exact: true }),
    ).toHaveAttribute('href', '/prensa');
    await expect(
      page.getByRole('link', { name: 'Cómo medimos la actividad', exact: true }),
    ).toHaveAttribute('href', '/metodologia');

    const year2026Link = page.getByRole('link', {
      name: 'Ver calendario de 2026',
      exact: true,
    });
    await expect(year2026Link).toHaveAttribute('href', '/eventos/2026');
    await year2026Link.click();

    await expect.poll(() => getPathname(page.url())).toBe('/eventos/2026');
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Acontecimientos y festivos en Zaragoza en 2026',
        exact: true,
      }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('2026');
    await expect(
      page.getByRole('heading', { level: 3, name: 'Fiestas del Pilar', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Ver todos los años', exact: true }),
    ).toHaveAttribute('href', '/eventos');
    await expect(
      page.getByRole('link', { name: 'Ver 2027', exact: true }),
    ).toHaveAttribute('href', '/eventos/2027');

    const eventLink = page.getByRole('link', {
      name: 'Ver ficha de Cincomarzada',
      exact: true,
    });
    await expect(eventLink).toHaveAttribute('href', '/eventos/2026/cincomarzada');
    await eventLink.click();

    await expect.poll(() => getPathname(page.url())).toBe(
      '/eventos/2026/cincomarzada',
    );
    await expect(
      page.getByRole('heading', { level: 1, name: 'Cincomarzada', exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Fecha verificada', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Fecha, ámbito y fuente', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: /Contexto de actividad de/ }),
    ).toBeVisible();

    const sourceLink = page
      .getByRole('link', { name: /Ayuntamiento de Zaragoza · Cincomarzada 2026/ })
      .first();
    await expect(sourceLink).toHaveAttribute('href', /zaragoza\.es/);
    await expect(sourceLink).toHaveAttribute('target', '_blank');
    await expect(
      page.getByRole('link', { name: 'Ver eventos de 2026', exact: true }),
    ).toHaveAttribute('href', '/eventos/2026');
    await expect(
      page.getByRole('link', { name: 'Todos los años', exact: true }),
    ).toHaveAttribute('href', '/eventos');
    await expect(page.getByRole('heading', { name: 'Error interno' })).toHaveCount(0);
  });

  test('ficha de vacaciones escolares muestra la verificación y la fuente oficial', async ({
    page,
  }) => {
    const response = await page.goto(
      '/eventos/2026/vacaciones-escolares-semana-santa',
      { waitUntil: 'domcontentloaded' },
    );
    expect(response?.status()).toBeLessThan(400);

    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Vacaciones escolares de Semana Santa',
        exact: true,
      }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Fecha verificada', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Por verificar', { exact: true })).toHaveCount(0);
    await expect(
      page.getByText('Fecha pendiente de verificación oficial', { exact: true }),
    ).toHaveCount(0);
    await expect(
      page
        .getByRole('link', { name: /Gobierno de Aragón · calendario escolar 2025-2026/ })
        .first(),
    ).toHaveAttribute(
      'href',
      'https://www.boa.aragon.es/cgi-bin/EBOA/BRSCGI?CMD=VEROBJ&MLKOB=1392479120808',
    );
    await expect(
      page.getByRole('heading', { level: 2, name: /Contexto de actividad de/ }),
    ).toBeVisible();
  });

  test('año sin calendario y ficha inexistente cubren estado vacío y 404', async ({ page }) => {
    const emptyResponse = await page.goto('/eventos/1999', {
      waitUntil: 'domcontentloaded',
    });
    expect(emptyResponse?.status()).toBeLessThan(400);

    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Sin calendario publicado para 1999',
        exact: true,
      }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByText(/No tenemos un calendario verificado de festivos y acontecimientos/),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Ver 2026', exact: true }),
    ).toHaveAttribute('href', '/eventos/2026');
    const backToIndex = page.getByRole('link', {
      name: 'Volver al índice de eventos',
      exact: true,
    });
    await expect(backToIndex).toHaveAttribute('href', '/eventos');
    await backToIndex.click();
    await expect.poll(() => getPathname(page.url())).toBe('/eventos');

    const notFoundResponse = await page.goto('/eventos/2026/no-existe', {
      waitUntil: 'domcontentloaded',
    });
    expect(notFoundResponse?.status()).toBe(404);
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'No encontramos este acontecimiento',
        exact: true,
      }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByRole('link', { name: 'Ver calendario de eventos', exact: true }),
    ).toHaveAttribute('href', '/eventos');
    await expect(
      page.getByRole('link', { name: 'Abrir archivo de prensa', exact: true }),
    ).toHaveAttribute('href', '/prensa');
    await expect(page.getByRole('heading', { name: 'Error interno' })).toHaveCount(0);
  });

  test('navegación por teclado recorre índice, año, ficha y migas', async ({ page }) => {
    await page.goto('/eventos', { waitUntil: 'domcontentloaded' });

    const yearLink = page.getByRole('link', {
      name: 'Ver calendario de 2026',
      exact: true,
    });
    await expect(yearLink).toBeVisible({ timeout: 15_000 });
    await tabTo(page, yearLink);
    await expect(yearLink).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(() => getPathname(page.url())).toBe('/eventos/2026');

    const nextYearLink = page.getByRole('link', { name: 'Ver 2027', exact: true });
    await expect(nextYearLink).toBeVisible({ timeout: 15_000 });
    await tabTo(page, nextYearLink);
    await expect(nextYearLink).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(() => getPathname(page.url())).toBe('/eventos/2027');

    const detailLink = page.getByRole('link', {
      name: 'Ver ficha de Año Nuevo',
      exact: true,
    });
    await expect(detailLink).toBeVisible({ timeout: 15_000 });
    await tabTo(page, detailLink);
    await expect(detailLink).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(() => getPathname(page.url())).toBe('/eventos/2027/ano-nuevo');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Año Nuevo', exact: true }),
    ).toBeVisible({ timeout: 15_000 });

    const eventsBreadcrumb = page
      .getByRole('navigation', { name: 'Breadcrumb' })
      .getByRole('link', { name: 'Eventos', exact: true });
    await tabTo(page, eventsBreadcrumb);
    await expect(eventsBreadcrumb).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(() => getPathname(page.url())).toBe('/eventos');
  });

  test('responde en tema oscuro y permite cambiar a claro', async ({ page }) => {
    await page.addInitScript(() => {
      try {
        window.localStorage.setItem('bizidashboard-theme', 'dark');
      } catch {
        // Sin almacenamiento disponible el navegador usará su preferencia.
      }
    });

    await page.goto('/eventos/2026', { waitUntil: 'domcontentloaded' });
    const html = page.locator('html');
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Acontecimientos y festivos en Zaragoza en 2026',
        exact: true,
      }),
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

test.describe('acontecimientos en móvil', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('enlace del pie, menú móvil, año y ficha sin desbordamiento horizontal', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const footerLink = page
      .locator('footer')
      .getByRole('link', { name: 'Acontecimientos', exact: true });
    await expect(footerLink).toBeVisible({ timeout: 15_000 });
    await footerLink.click();

    await expect.poll(() => getPathname(page.url())).toBe('/eventos');
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Acontecimientos y festivos en Zaragoza',
        exact: true,
      }),
    ).toBeVisible({ timeout: 15_000 });

    const openMenu = page.getByRole('button', { name: 'Abrir menú de navegación' });
    await expect(openMenu).toBeVisible();
    await openMenu.click();
    await expect(page.locator('#mobile-nav-panel')).toBeVisible();
    await page.getByRole('button', { name: 'Cerrar menú de navegación' }).click();
    await expect(page.locator('#mobile-nav-panel')).toHaveCount(0);

    await page.getByRole('link', { name: 'Ver calendario de 2026', exact: true }).click();
    await expect.poll(() => getPathname(page.url())).toBe('/eventos/2026');

    const eventLink = page.getByRole('link', {
      name: 'Ver ficha de Cincomarzada',
      exact: true,
    });
    await expect(eventLink).toBeVisible({ timeout: 15_000 });
    await eventLink.click();

    await expect.poll(() => getPathname(page.url())).toBe(
      '/eventos/2026/cincomarzada',
    );
    await expect(
      page.getByRole('heading', { level: 1, name: 'Cincomarzada', exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByRole('link', { name: /Ayuntamiento de Zaragoza/ }).first(),
    ).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});
