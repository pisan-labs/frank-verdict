import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import { listen } from './listen';

const verdict = (page: Page) => page.locator('.verdict');

test('the drawing is a hot dog, by the real model, and nothing leaves the site', async ({ page }) => {
  const errors = listen(page);
  const elsewhere: string[] = [];
  page.on('request', (r) => {
    if (!/^(http:\/\/localhost:4173\/|blob:|data:)/.test(r.url())) elsewhere.push(r.url());
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Is it a hot dog?');
  await page.getByRole('button', { name: 'Or check our drawing' }).click();
  await expect(verdict(page)).toHaveText('Hot dog.');
  // The whole answer and the next step fit on a small phone.
  await expect(page.getByRole('button', { name: 'Choose another' })).toBeInViewport({ ratio: 1 });
  expect(elsewhere.filter((u) => !u.startsWith('https://auth.hintwise.org/'))).toEqual([]);
  expect(errors).toEqual([]);
});

test('a chosen picture of something else is not', async ({ page }) => {
  const errors = listen(page);
  await page.goto('/');
  const other = await page.locator('site-footer').screenshot();
  await page.locator('#file').setInputFiles({ name: 'footer.png', mimeType: 'image/png', buffer: other });
  await expect(verdict(page)).toHaveText('Not a hot dog.');
  await expect(page.getByRole('img', { name: 'Your photo' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a file that is not a picture is explained', async ({ page }) => {
  await page.goto('/');
  await page.locator('#file').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a photo') });
  await expect(page.getByRole('alert')).toContainText('Try a JPEG or PNG');
});

test('a model that does not load gives no verdict, and Try again works', async ({ page }) => {
  await page.route('**/*.bin', (r) => r.abort());
  await page.goto('/');
  await page.getByRole('button', { name: 'Or check our drawing' }).click();
  await expect(page.getByRole('alert')).toContainText('there is no verdict');
  await expect(verdict(page)).toHaveCount(0);
  await page.unroute('**/*.bin');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(verdict(page)).toHaveText('Hot dog.');
});

// The engine is a second file with a retry of its own to get wrong: once a
// start has failed, TensorFlow.js refuses to be told again where its files are.
for (const [how, fail] of [
  ['an error answer', (r: Route) => r.fulfill({ status: 503 })],
  ['a cut connection', (r: Route) => r.abort('connectionreset')],
  [
    'half a file',
    async (r: Route) => {
      const response = await r.fetch();
      const body = await response.body();
      await r.fulfill({ response, body: body.subarray(0, body.length / 2) });
    },
  ],
] as const) {
  test(`an engine that does not load gives no verdict, and Try again works: ${how}`, async ({ page }) => {
    let failed = 0;
    await page.route('**/*.wasm', (r) => (failed++, fail(r)));
    await page.goto('/');
    await page.getByRole('button', { name: 'Or check our drawing' }).click();
    await expect(page.getByRole('alert')).toContainText('there is no verdict');
    expect(failed).toBeGreaterThan(0);
    // Still down: trying again must not use up the chance to recover.
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('alert')).toContainText('there is no verdict');
    await page.unroute('**/*.wasm');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(verdict(page)).toHaveText('Hot dog.');
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`has no accessibility faults axe can find, ${colorScheme}`, async ({ browser }) => {
    const context = await browser.newContext({ colorScheme, viewport: { width: 375, height: 667 } });
    const page = await context.newPage();
    await page.goto('/');
    await page.locator('summary').click();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.getByRole('button', { name: 'Or check our drawing' }).click();
    await expect(verdict(page)).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await context.close();
  });
}

test('fits narrow and wide screens, and works by keyboard', async ({ page }) => {
  await page.goto('/');
  for (const width of [320, 375, 768, 1280]) {
    await page.setViewportSize({ width, height: 700 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  await page.locator('#sample').focus();
  await page.keyboard.press('Enter');
  await expect(verdict(page)).toHaveText('Hot dog.');
});
