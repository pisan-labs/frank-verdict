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

test('a camera that opens after the person has left the tab is switched off', async ({ page }) => {
  // Playwright shows every tab as visible, so the page is told it is hidden.
  await page.addInitScript(() => {
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (asked) => {
      const stream = await real(asked);
      const w = window as unknown as { track: MediaStreamTrack; arrive: () => void };
      await new Promise<void>((r) => (w.arrive = r));
      w.track = stream.getTracks()[0];
      return stream;
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Use the camera' }).click();
  await page.waitForFunction(() => 'arrive' in window);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    const w = window as unknown as { arrive?: () => void };
    w.arrive?.();
    delete w.arrive;
  });
  await page.waitForFunction(() => (window as unknown as { track?: MediaStreamTrack }).track?.readyState === 'ended');
  await expect(page.locator('#video')).toBeHidden();
  // Back in the tab, the camera is one press away.
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.getByRole('button', { name: 'Use the camera' }).click();
  await page.waitForFunction(() => 'arrive' in window);
  await page.evaluate(() => (window as unknown as { arrive: () => void }).arrive());
  await expect(page.locator('#video')).toBeVisible();
});
