import { expect, test, type Locator, type Page } from '@playwright/test';

function getPathname(url: string): string {
  return new URL(url).pathname;
}

function getSearchParam(url: string, key: string): string | null {
  return new URL(url).searchParams.get(key);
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

async function expectIndexState(
  page: Page,
): Promise<'degraded' | 'empty' | 'content'> {
  const degradedHeading = page.getByRole('heading', {
    name: 'Datos insuficientes o fuente no disponible',
    exact: true,
  });
  const emptyHeading = page.getByRole('heading', {
    name: 'Aún no hay descubrimientos con cobertura suficiente',
    exact: true,
  });
  const filterNav = page.getByRole('navigation', {
    name: 'Filtrar descubrimientos por tipo',
  });

  await expect(degradedHeading.or(emptyHeading).or(filterNav).first()).toBeVisible({
    timeout: 15_000,
  });

  if (await degradedHeading.isVisible()) return 'degraded';
  if (await emptyHeading.isVisible()) return 'empty';
  return 'content';
}

async function expectIndexHeading(page: Page): Promise<void> {
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: /Descubrimientos de .* en Zaragoza/,
    }),
  ).toBeVisible({ timeout: 15_000 });
}

test.describe('descubrimientos en escritorio', () => {
  test('índice carga por URL directa y muestra catálogo o un estado vacío honesto', async ({
    page,
  }) => {
    const response = await page.goto('/descubre', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBeLessThan(400);
    await expectIndexHeading(page);

    const breadcrumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(breadcrumbs).toContainText('Descubrimientos');
    await expect(breadcrumbs.getByRole('link', { name: 'Inicio', exact: true })).toHaveAttribute(
      'href',
      '/',
    );
    await expect(
      page.getByRole('link', { name: 'Ver informes mensuales', exact: true }).first(),
    ).toHaveAttribute('href', '/informes');
    await expect(
      page.getByRole('link', { name: 'Metodología del observatorio', exact: true }),
    ).toHaveAttribute('href', '/metodologia');
    await expect(
      page.getByRole('link', { name: 'Ver estado de los datos', exact: true }).first(),
    ).toHaveAttribute('href', '/estado');

    const state = await expectIndexState(page);
    if (state === 'degraded') {
      await expect(
        page.getByRole('heading', {
          name: 'Datos insuficientes o fuente no disponible',
          exact: true,
        }),
      ).toBeVisible();
      const status = page.locator('[role="status"]');
      await expect(
        status.getByRole('link', { name: 'Ver estado de los datos', exact: true }),
      ).toHaveAttribute('href', '/estado');
      await expect(
        status.getByRole('link', { name: 'Abrir el archivo de informes', exact: true }),
      ).toHaveAttribute('href', '/informes');
    } else if (state === 'empty') {
      await expect(
        page.getByRole('heading', {
          name: 'Aún no hay descubrimientos con cobertura suficiente',
          exact: true,
        }),
      ).toBeVisible();
      const status = page.locator('[role="status"]');
      await expect(
        status.getByRole('link', { name: 'Consultar informes mensuales', exact: true }),
      ).toHaveAttribute('href', '/informes');
      await expect(
        status.getByRole('link', { name: 'Ver estaciones', exact: true }),
      ).toHaveAttribute('href', '/estadisticas/estaciones');
    } else {
      await expect(
        page
          .getByRole('navigation', { name: 'Filtrar descubrimientos por tipo' })
          .getByRole('link', { name: /^Todos/ }),
      ).toBeVisible();
      await expect(
        page.getByRole('link', { name: 'Ver descubrimiento', exact: true }).first(),
      ).toBeVisible();
    }

    await expect(page.getByRole('heading', { name: 'Error interno' })).toHaveCount(0);
  });

  test('filtros por tipo se reflejan en la URL y se pueden limpiar', async ({ page }) => {
    await page.goto('/descubre', { waitUntil: 'domcontentloaded' });
    await expectIndexHeading(page);

    const filterNav = page.getByRole('navigation', {
      name: 'Filtrar descubrimientos por tipo',
    });
    if (!(await filterNav.isVisible())) {
      await expect(
        page.getByRole('heading', {
          name: /^(Datos insuficientes o fuente no disponible|Aún no hay descubrimientos con cobertura suficiente)$/,
        }),
      ).toBeVisible();
      return;
    }

    const allLink = filterNav.getByRole('link', { name: /^Todos/ });
    await expect(allLink).toHaveAttribute('aria-current', 'page');

    const typedFacets = filterNav.locator('a[href*="tipo="]');
    expect(await typedFacets.count()).toBeGreaterThan(0);
    const facet = typedFacets.first();
    const facetHref = await facet.getAttribute('href');
    expect(facetHref).toMatch(/^\/descubre\?tipo=/);
    const type = new URL(facetHref!, 'http://localhost').searchParams.get('tipo');
    expect(type).toBeTruthy();

    await facet.click();
    await expect.poll(() => getPathname(page.url())).toBe('/descubre');
    await expect.poll(() => getSearchParam(page.url(), 'tipo')).toBe(type);
    await expect(filterNav.locator('a[href*="tipo="]').first()).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(await filterNav.getByRole('link', { name: /^Todos/ }).getAttribute('aria-current')).toBeNull();

    await page.reload({ waitUntil: 'domcontentloaded' });
    const reloadedNav = page.getByRole('navigation', {
      name: 'Filtrar descubrimientos por tipo',
    });
    await expect(reloadedNav).toBeVisible({ timeout: 15_000 });
    await expect(
      reloadedNav.locator(`a[href="/descubre?tipo=${type}"]`),
    ).toHaveAttribute('aria-current', 'page');

    await reloadedNav.getByRole('link', { name: /^Todos/ }).click();
    await expect.poll(() => getSearchParam(page.url(), 'tipo')).toBeNull();
    await expect(
      reloadedNav.getByRole('link', { name: /^Todos/ }),
    ).toHaveAttribute('aria-current', 'page');
  });

  test('filtro directo sin hallazgos muestra estado vacío y vuelve a todos', async ({
    page,
  }) => {
    const response = await page.goto('/descubre?tipo=night_activity', {
      waitUntil: 'domcontentloaded',
    });
    expect(response?.status()).toBeLessThan(400);
    await expectIndexHeading(page);

    const state = await expectIndexState(page);
    if (state !== 'content') {
      await expect(
        page.getByRole('heading', {
          name: /^(Datos insuficientes o fuente no disponible|Aún no hay descubrimientos con cobertura suficiente)$/,
        }),
      ).toBeVisible();
      return;
    }

    await expect(
      page
        .getByRole('heading', { name: /^Sin hallazgos de este tipo en/ })
        .or(page.getByRole('heading', { name: 'Actividad nocturna', exact: true })),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Ver todos los descubrimientos', exact: true }).first(),
    ).toHaveAttribute('href', '/descubre');
  });

  test('tarjetas enlazan a la ficha de detalle con migas y secciones', async ({ page }) => {
    await page.goto('/descubre', { waitUntil: 'domcontentloaded' });
    await expectIndexHeading(page);

    const state = await expectIndexState(page);
    if (state !== 'content') {
      const recovery = page.locator('[role="status"]').getByRole('link').first();
      await expect(recovery).toBeVisible();
      await expect(recovery).toHaveAttribute('href', /\/(estado|informes|estadisticas\/estaciones)/);
      return;
    }

    const detailLink = page.getByRole('link', { name: 'Ver descubrimiento', exact: true }).first();
    await expect(detailLink).toBeVisible();
    const href = await detailLink.getAttribute('href');
    expect(href).toMatch(/^\/descubre\/\d{4}\/\d{2}\/[^/]+$/);

    const card = page
      .locator('article')
      .filter({ has: page.getByRole('link', { name: 'Ver descubrimiento', exact: true }) })
      .first();
    const title = (await card.getByRole('heading', { level: 3 }).innerText()).trim();
    await detailLink.click();

    await expect.poll(() => getPathname(page.url())).toBe(href);
    await expect(
      page.getByRole('heading', { level: 1, name: title, exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', {
        name: 'Descubrimientos',
        exact: true,
      }),
    ).toHaveAttribute('href', '/descubre');
    await expect(
      page.getByRole('heading', { level: 2, name: 'Interpretación', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', {
        level: 2,
        name: 'Cobertura y metodología',
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Compartir', exact: true })).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Todos los descubrimientos', exact: true }).first(),
    ).toHaveAttribute('href', '/descubre');

    await page
      .getByRole('navigation', { name: 'Breadcrumb' })
      .getByRole('link', { name: 'Descubrimientos', exact: true })
      .click();
    await expect.poll(() => getPathname(page.url())).toBe('/descubre');
  });

  test('descubrimiento inexistente responde 404 o 503 explícito, nunca 200 roto', async ({
    page,
  }) => {
    const response = await page.goto('/descubre/2026/03/no-existe', {
      waitUntil: 'domcontentloaded',
    });
    const status = response?.status();
    expect([404, 503]).toContain(status);

    if (status === 404) {
      await expect(
        page.getByRole('heading', {
          level: 1,
          name: 'No encontramos este descubrimiento',
          exact: true,
        }),
      ).toBeVisible({ timeout: 15_000 });
      await expect(
        page.getByRole('link', { name: 'Ver todos los descubrimientos', exact: true }),
      ).toHaveAttribute('href', '/descubre');
      await expect(
        page.getByRole('link', { name: 'Ver informes mensuales', exact: true }),
      ).toHaveAttribute('href', '/informes');
    } else {
      await expect(
        page.getByRole('heading', {
          level: 1,
          name: 'No se pudo cargar esta ficha',
          exact: true,
        }),
      ).toBeVisible({ timeout: 15_000 });
      await expect(
        page.getByRole('link', { name: 'Volver a Descubrimientos', exact: true }),
      ).toHaveAttribute('href', '/descubre');
      await expect(
        page.getByRole('link', { name: 'Ver estado de los datos', exact: true }),
      ).toHaveAttribute('href', '/estado');
    }

    await expect(page.getByRole('heading', { name: 'Error interno' })).toHaveCount(0);
  });

  test('navegación por teclado activa filtros o enlaces de recuperación', async ({ page }) => {
    await page.goto('/descubre', { waitUntil: 'domcontentloaded' });
    await expectIndexHeading(page);

    const state = await expectIndexState(page);
    if (state === 'content') {
      const filterNav = page.getByRole('navigation', {
        name: 'Filtrar descubrimientos por tipo',
      });
      const facet = filterNav.locator('a[href*="tipo="]').first();
      await expect(facet).toBeVisible();
      const facetHref = await facet.getAttribute('href');
      const type = new URL(facetHref!, 'http://localhost').searchParams.get('tipo');

      await tabTo(page, facet);
      await expect(facet).toBeFocused();
      await page.keyboard.press('Enter');
      await expect.poll(() => getSearchParam(page.url(), 'tipo')).toBe(type);
      await expect(
        filterNav.locator(`a[href="/descubre?tipo=${type}"]`),
      ).toHaveAttribute('aria-current', 'page');

      const allLink = filterNav.getByRole('link', { name: /^Todos/ });
      await tabTo(page, allLink);
      await expect(allLink).toBeFocused();
      await page.keyboard.press('Enter');
      await expect.poll(() => getSearchParam(page.url(), 'tipo')).toBeNull();
      await expect(allLink).toHaveAttribute('aria-current', 'page');
      return;
    }

    const recovery = page.locator('[role="status"]').getByRole('link').first();
    await expect(recovery).toBeVisible();
    const href = await recovery.getAttribute('href');
    expect(href).toBeTruthy();
    await tabTo(page, recovery);
    await expect(recovery).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(() => getPathname(page.url())).toBe(
      new URL(href!, 'http://localhost').pathname,
    );
  });

  test('responde en tema oscuro y permite cambiar a claro', async ({ page }) => {
    await page.addInitScript(() => {
      try {
        window.localStorage.setItem('bizidashboard-theme', 'dark');
      } catch {
        // Sin almacenamiento disponible el navegador usará su preferencia.
      }
    });

    await page.goto('/descubre', { waitUntil: 'domcontentloaded' });
    const html = page.locator('html');
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expectIndexHeading(page);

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

test.describe('descubrimientos en móvil', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('enlace del pie, filtros si hay catálogo y detalle o estado vacío', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    const footerLink = page
      .locator('footer')
      .getByRole('link', { name: 'Descubrimientos', exact: true });
    await expect(footerLink).toBeVisible({ timeout: 15_000 });
    await footerLink.click();

    await expect.poll(() => getPathname(page.url())).toBe('/descubre');
    await expectIndexHeading(page);

    const state = await expectIndexState(page);
    if (state === 'content') {
      const filterNav = page.getByRole('navigation', {
        name: 'Filtrar descubrimientos por tipo',
      });
      const facet = filterNav.locator('a[href*="tipo="]').first();
      await expect(facet).toBeVisible();
      await facet.click();
      await expect.poll(() => getSearchParam(page.url(), 'tipo')).not.toBeNull();
      await expect(
        page
          .getByRole('navigation', { name: 'Filtrar descubrimientos por tipo' })
          .locator('a[aria-current="page"]'),
      ).toHaveCount(1);

      await page
        .getByRole('navigation', { name: 'Filtrar descubrimientos por tipo' })
        .getByRole('link', { name: /^Todos/ })
        .click();
      await expect.poll(() => getSearchParam(page.url(), 'tipo')).toBeNull();

      const detailLink = page
        .getByRole('link', { name: 'Ver descubrimiento', exact: true })
        .first();
      await expect(detailLink).toBeVisible();
      const href = await detailLink.getAttribute('href');
      await detailLink.click();
      await expect.poll(() => getPathname(page.url())).toBe(href);
      await expect(
        page.getByRole('heading', { level: 1 }),
      ).toBeVisible({ timeout: 15_000 });
      await expect(
        page.getByRole('button', { name: 'Compartir', exact: true }),
      ).toBeVisible();
    } else {
      await expect(page.locator('[role="status"]').getByRole('link').first()).toBeVisible();
    }

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});
