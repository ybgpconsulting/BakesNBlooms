import { expect, test, type Page } from '@playwright/test';
import { E2E_ADMIN } from './fixtures';

async function signIn(page: Page) {
  await page.goto('/admin/login');
  await page.getByLabel(/admin email address/i).fill(E2E_ADMIN.email);
  await page.getByLabel(/^password$/i).fill(E2E_ADMIN.password);
  await page.locator('form button[type="submit"]').first().click();
  await expect(page).toHaveURL(/\/admin\/products$/);
}

test('admin pages redirect to login when signed out', async ({ page }) => {
  await page.goto('/admin/products');
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByLabel(/admin email address/i)).toBeVisible();
});

test('wrong credentials are rejected with a message', async ({ page }) => {
  await page.goto('/admin/login');
  await page.getByLabel(/admin email address/i).fill(E2E_ADMIN.email);
  await page.getByLabel(/^password$/i).fill('definitely-not-the-password');
  await page.locator('form button[type="submit"]').first().click();
  await expect(page.getByText(/invalid email or password/i)).toBeVisible();
  await expect(page).not.toHaveURL(/\/admin\/products$/);
});

test('admin can sign in, see the catalogue, and sign out for good', async ({ page, context }) => {
  await signIn(page);
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Edit / }).first()).toBeVisible();

  // Keep a copy of the session cookie to prove logout revokes it server-side.
  const sessionCookie = (await context.cookies()).find((cookie) => cookie.name === 'bnb_admin_session');
  expect(sessionCookie).toBeTruthy();

  const menuToggle = page.getByRole('button', { name: 'Open admin menu' });
  if (await menuToggle.isVisible()) await menuToggle.click();
  await page.getByRole('button', { name: 'Sign Out' }).locator('visible=true').first().click();
  await expect(page).toHaveURL(/\/admin$/);

  const replay = await page.request.get('/api/auth/me', {
    headers: { Cookie: `bnb_admin_session=${sessionCookie!.value}` },
  });
  expect((await replay.json()).user).toBeNull();
});

test('a WhatsApp checkout appears on the admin Orders page', async ({ page }) => {
  const products = await (await page.request.get('/api/products')).json();
  const product = (Array.isArray(products) ? products : products.products).find(
    (item: { available: boolean; allowFlavourSelection?: boolean }) => item.available && !item.allowFlavourSelection,
  );
  await page.goto(`/product/${product.slug}`);
  const essentialOnly = page.getByRole('button', { name: 'Essential Only' });
  if (await essentialOnly.isVisible().catch(() => false)) await essentialOnly.click();
  await page.getByRole('button', { name: /Add to order/ }).click();
  await page.goto('/cart');

  const reference = (await page.getByText(/^BNB-[0-9A-F]{8}$/).first().textContent())!.trim();
  const checkout = page.getByRole('link', { name: /Continue to WhatsApp/ }).locator('visible=true').first();
  expect(decodeURIComponent((await checkout.getAttribute('href'))!)).toContain(`Order reference: ${reference}`);

  // Don't actually leave for WhatsApp; just let the click fire the background (keepalive) record.
  // Playwright cannot observe keepalive requests reliably, so the check below is on the admin side.
  await page.route(/wa\.me|api\.whatsapp\.com/, (route) => route.abort());
  await checkout.click();

  await signIn(page);
  const row = page.getByRole('row', { name: new RegExp(reference) });
  await expect(async () => {
    await page.goto('/admin/orders');
    await expect(row).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
  await expect(row).toContainText(product.name);

  await row.getByRole('combobox', { name: `Status for order ${reference}` }).selectOption('confirmed');
  await page.reload();
  await expect(page.getByRole('combobox', { name: `Status for order ${reference}` })).toHaveValue('confirmed');
});

test('admin API writes need a session', async ({ request, baseURL }) => {
  const response = await request.put('/api/settings/store', {
    headers: { Origin: baseURL!, 'content-type': 'application/json' },
    data: {},
  });
  expect(response.status()).toBe(401);
});

test('a privacy request reaches the admin queue and can be closed', async ({ page, baseURL }) => {
  const name = `E2E Customer ${Date.now()}`;
  const submitted = await page.request.post('/api/privacy/data-request', {
    headers: { Origin: baseURL! },
    data: { idempotencyKey: crypto.randomUUID(), requestType: 'access', customerName: name, contactInfo: 'e2e@example.test' },
  });
  expect(submitted.status()).toBe(200);
  const { requestId } = await submitted.json();

  await signIn(page);
  await page.goto('/admin/requests');
  const row = page.getByRole('row', { name: new RegExp(name) });
  await expect(row).toBeVisible();
  await row.getByRole('combobox', { name: `Status for request ${requestId}` }).selectOption('completed');
  await expect(row).toContainText('Closed');
});

test('menu import preview and product form render after sign-in', async ({ page }) => {
  await signIn(page);

  await page.goto('/admin/import-menu');
  await page.getByRole('button', { name: 'Paste Raw Data' }).click();
  await page.getByLabel('Paste CSV or JSON contents below').fill('category,name,price\nCakes,E2E Smoke Cake,999.50\n');
  await page.getByRole('button', { name: /Parse|Preview/ }).first().click();
  await expect(page.getByText('E2E Smoke Cake').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Menu Import Audit History' })).toBeVisible();

  await page.goto('/admin/products');
  await page.getByRole('button', { name: 'Add New Product' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/Product Images \(\d+\)/)).toBeVisible();
  await expect(dialog.getByText('Weight-Wise Pricing Options')).toBeVisible();
});
