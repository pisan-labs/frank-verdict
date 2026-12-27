import { expect, test } from '@playwright/test';

// The same camera, with the answer No.
test.use({ launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream=deny'] } });

test('a refused camera leaves the photo button', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Use the camera' }).click();
  await expect(page.getByRole('alert')).toContainText('The camera is blocked for this page');
  await expect(page.getByRole('button', { name: 'Choose a photo' })).toBeVisible();
});
