/**
 * Scores every photo in some folders with the built page itself, in a real
 * browser, and prints one line each: file, score out of 100, verdict. This is
 * how the numbers in the README were made.
 *
 *   npm run build
 *   npm run score -- photos/hot-dogs photos/fries > scores.csv
 *
 * CHROMIUM_PATH names a browser to use instead of Playwright's own.
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const PAGES = 4;
const files = process.argv
  .slice(2)
  .flatMap((dir) => readdirSync(dir).map((f) => join(dir, f)))
  .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
  .sort();
if (files.length === 0) throw new Error('Name at least one folder of photos.');

const server = await preview({ preview: { port: 4199, strictPort: true }, logLevel: 'silent' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const rows: string[] = [];
let next = 0;

async function work(): Promise<void> {
  const page = await browser.newPage();
  await page.goto('http://localhost:4199/');
  while (next < files.length) {
    const file = files[next++];
    await page.locator('#file').setInputFiles(file);
    const outcome = page.locator('.score, #problem:not([hidden])').first();
    await outcome.waitFor({ timeout: 60_000 });
    const text = (await outcome.textContent()) ?? '';
    const score = /score: (\d+)/.exec(text)?.[1] ?? '';
    const verdict = score ? await page.locator('.verdict').getAttribute('data-verdict') : 'unreadable';
    rows.push([JSON.stringify(file), score, verdict].join(','));
    // Clear the answer, so the next one can't be mistaken for it.
    await page.evaluate(() => document.getElementById('status')?.replaceChildren());
  }
}

await Promise.all(Array.from({ length: Math.min(PAGES, files.length) }, work));
console.log(['file,score,verdict', ...rows.sort()].join('\n'));
await browser.close();
await server.close();
