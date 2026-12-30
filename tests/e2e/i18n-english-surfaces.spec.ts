import { expect, test } from '@playwright/test';

const surfaces: Array<{ path: string; heading: RegExp }> = [
  { path: '/en', heading: /Understand how .* is doing right now/ },
  { path: '/en/estadisticas/barrios', heading: /Districts in .* with the most/ },
  { path: '/en/eventos', heading: /Events and public holidays/ },
  { path: '/en/eventos/2026/cincomarzada', heading: /^Cincomarzada$/ },
  { path: '/en/informes', heading: /Monthly reports/ },
  { path: '/en/informes/2026-03', heading: /Report March 2026/ },
  { path: '/en/descubre', heading: /Discoveries from/ },
  { path: '/en/destinos', heading: /Destinations for/ },
  { path: '/en/destinos/plaza-del-pilar', heading: /Plaza del Pilar/ },
];

test.describe('English public surfaces', () => {
  for (const surface of surfaces) {
    test(`${surface.path} renders English canonical and hreflang`, async ({ page }) => {
      await page.goto(surface.path, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.getByRole('heading', { level: 1, name: surface.heading })).toBeVisible();
      const canonicalHref = await page.locator('link[rel="canonical"]').getAttribute('href');
      const alternateHref = await page
        .locator('link[rel="alternate"][hreflang="en"]')
        .getAttribute('href');
      expect(new URL(canonicalHref ?? '').pathname).toBe(surface.path);
      expect(new URL(alternateHref ?? '').pathname).toBe(surface.path);
      expect(new URL(canonicalHref ?? '').protocol).toMatch(/^https?:$/);
      const title = await page.title();
      expect(title).not.toMatch(/Informe|Descubrimientos|Acontecimientos|Destinos|Barrios/);
    });
  }

  test('footer and search chrome do not fall back to Spanish labels', async ({ page }) => {
    await page.goto('/en', { waitUntil: 'domcontentloaded' });
    const footer = page.locator('footer');
    await expect(footer).toContainText('Destinations');
    await expect(footer).toContainText('Events');
    await expect(footer).toContainText('Discoveries');
    await expect(footer.getByText('Descubrimientos', { exact: true })).toHaveCount(0);
  });
});
