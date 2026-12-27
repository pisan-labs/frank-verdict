import { expect, test } from '@playwright/test';
import { listen } from './listen';

// Chromium's pretend camera, allowed without asking.
test.use({ launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

test('the camera is opened, checked and switched off', async ({ page }) => {
  const errors = listen(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Use the camera' }).click();
  await expect(page.locator('#video')).toBeVisible();
  await page.waitForFunction(() => (document.getElementById('video') as HTMLVideoElement).videoWidth > 0);
  await page.evaluate(() => {
    (window as unknown as { track: MediaStreamTrack }).track = ((document.getElementById('video') as HTMLVideoElement).srcObject as MediaStream).getTracks()[0];
  });
  await page.getByRole('button', { name: 'Check it' }).click();
  await expect(page.locator('.verdict')).toHaveText('Not a hot dog.');
  expect(await page.evaluate(() => (window as unknown as { track: MediaStreamTrack }).track.readyState)).toBe('ended');
  await expect(page.getByRole('button', { name: 'Take another' })).toBeFocused();
  expect(errors).toEqual([]);
});
