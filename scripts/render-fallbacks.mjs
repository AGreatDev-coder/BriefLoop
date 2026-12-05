/**
 * Renders static fallback WebP images (hero-closed.webp & hero-open.webp)
 * from the live Hero 3D scene using Playwright.
 *
 * Usage:
 *   npm run dev -- --port 4173
 *   node scripts/render-fallbacks.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

async function main() {
  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    console.error('Playwright is not installed. Run: npm i -D playwright');
    process.exit(1);
  }

  const outDir = path.resolve('public/fallback');
  fs.mkdirSync(outDir, { recursive: true });

  const url = process.env.HERO_URL || 'http://localhost:4173';
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  const heroBox = page.locator('[data-hero-canvas]');
  await heroBox.screenshot({ path: path.join(outDir, 'hero-closed.webp'), type: 'webp' });

  const toggleBtn = page.getByRole('button', { name: /unfold the brief/i });
  await toggleBtn.click();
  await page.waitForTimeout(1600);
  await heroBox.screenshot({ path: path.join(outDir, 'hero-open.webp'), type: 'webp' });

  await browser.close();
  console.log('Saved hero-closed.webp and hero-open.webp to public/fallback/');
}

main();
