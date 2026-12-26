import { expect, test, type Page } from '@playwright/test';

async function dismissCookieBanner(page: Page) {
  const essentialOnly = page.getByRole('button', { name: 'Essential Only' });
  if (await essentialOnly.isVisible().catch(() => false)) await essentialOnly.click();
}

async function firstProduct(page: Page): Promise<{ slug: string; name: string }> {
  const response = await page.request.get('/api/products');
  expect(response.ok()).toBeTruthy();
  const body = await response.json();
  const products = (Array.isArray(body) ? body : body.products) as Array<{ slug: string; name: string; available: boolean }>;
  const product = products.find((item) => item.available);
  expect(product, 'seeded catalogue has an available product').toBeTruthy();
  return product!;
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw new Error(`Uncaught page error: ${err.message}`);
  });
});

test('home page renders with SEO metadata and no console errors', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  await page.goto('/');
  await dismissCookieBanner(page);
  await expect(page).toHaveTitle(/Bakes N Blooms/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /bakesnblooms\.in/);
  await expect(page.locator('script[type="application/ld+json"]').first()).toBeAttached();
  await expect(page.getByRole('main')).toBeVisible();
  // Third-party requests (analytics, map tiles) may be blocked locally; only app errors matter.
  expect(consoleErrors.filter((text) => !/googletagmanager|google-analytics|cloudflareinsights|Failed to load resource/i.test(text))).toEqual([]);
});

test('cookie banner remembers an essential-only choice', async ({ page }) => {
  await page.goto('/');
  const banner = page.getByRole('region', { name: /cookie consent/i }).or(page.getByLabel(/cookie consent/i)).first();
  await expect(banner).toBeVisible();
  await page.getByRole('button', { name: 'Essential Only' }).click();
  await expect(banner).toBeHidden();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Essential Only' })).toBeHidden();
});

test('shop lists products from the live catalogue', async ({ page }) => {
  const product = await firstProduct(page);
  await page.goto('/shop');
  await dismissCookieBanner(page);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText(product.name).first()).toBeVisible();
});

test('product page adds to cart and the cart builds a WhatsApp order', async ({ page }) => {
  const product = await firstProduct(page);
  await page.goto(`/product/${product.slug}`);
  await dismissCookieBanner(page);
  await expect(page.getByRole('heading', { level: 1, name: product.name })).toBeVisible();

  await page.getByRole('button', { name: /Add to order/ }).click();
  await page.goto('/cart');

  await expect(page.getByText(product.name).first()).toBeVisible();
  const checkout = page.getByRole('link', { name: /Continue to WhatsApp with 1 items/ }).first();
  await expect(checkout).toBeVisible();
  const href = await checkout.getAttribute('href');
  expect(href).toMatch(/^https:\/\/(wa\.me|api\.whatsapp\.com)\//);
  expect(decodeURIComponent(href!)).toContain(product.name);

  await page.getByRole('button', { name: 'Increase quantity' }).first().click();
  await expect(page.getByRole('link', { name: /Continue to WhatsApp with 2 items/ }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Remove item' }).first().click();
  await expect(page.getByRole('link', { name: /Continue to WhatsApp/ })).toHaveCount(0);
});

test('the cart survives a page reload', async ({ page }) => {
  const product = await firstProduct(page);
  await page.goto(`/product/${product.slug}`);
  await dismissCookieBanner(page);
  await page.getByRole('button', { name: /Add to order/ }).click();
  await page.goto('/cart');
  await page.reload();
  await expect(page.getByText(product.name).first()).toBeVisible();
});

test('unknown routes show the not-found page with a noindex robots tag', async ({ page }) => {
  const response = await page.goto('/this-page-does-not-exist');
  expect(response?.status()).toBe(404);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('sitemap, robots and merchant feed are served by the Worker', async ({ request }) => {
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBeTruthy();
  expect(await sitemap.text()).toContain('<urlset');

  const robots = await request.get('/robots.txt');
  expect(robots.ok()).toBeTruthy();
  expect(await robots.text()).toMatch(/Sitemap:/);

  const feed = await request.get('/feeds/google-shopping.xml');
  expect(feed.ok()).toBeTruthy();
  expect(await feed.text()).toContain('<rss');
});

test('HTML responses carry the security headers', async ({ request }) => {
  const response = await request.get('/');
  const headers = response.headers();
  expect(headers['content-security-policy']).toContain("object-src 'none'");
  expect(headers['content-security-policy']).not.toMatch(/script-src[^;]*'unsafe-inline'/);
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
});

test('pages load without Content-Security-Policy violations', async ({ page }) => {
  await page.addInitScript(() => {
    const store: string[] = [];
    (window as unknown as { cspViolations: string[] }).cspViolations = store;
    document.addEventListener('securitypolicyviolation', (event) => {
      store.push(`${event.effectiveDirective} blocked ${event.blockedURI || 'inline'} (${event.sourceFile}:${event.lineNumber})`);
    });
  });
  const violations: string[] = [];
  const collect = async (label: string) => {
    const found = await page.evaluate(() => (window as unknown as { cspViolations?: string[] }).cspViolations ?? []);
    violations.push(...found.map((entry) => `${label}: ${entry}`));
  };

  const product = await firstProduct(page);
  for (const path of ['/', '/shop', `/product/${product.slug}`, '/contact', '/cart', '/links', '/showroom']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await dismissCookieBanner(page);
    await collect(path);
  }

  // Delivery checker opens the Leaflet map, which uses inline style attributes on its markers.
  await page.goto('/');
  await dismissCookieBanner(page);
  const deliveryButton = page.getByRole('button', { name: /check delivery|delivery/i }).first();
  if (await deliveryButton.isVisible().catch(() => false)) {
    await deliveryButton.click();
    await page.waitForTimeout(1500);
  }
  await collect('delivery map');

  expect(violations).toEqual([]);
});

test('no page scrolls sideways at common screen widths', async ({ page }) => {
  for (const width of [320, 360, 768, 1280, 1366, 1440, 1600]) {
    await page.setViewportSize({ width, height: 768 });
    for (const path of ['/', '/shop', '/contact']) {
      await page.goto(path);
      await expect(page.getByRole('contentinfo')).toBeAttached();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(0);
    }
  }
});
