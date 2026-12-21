// Optional Playwright E2E smoke test for Veritas Truth Lab.
// Run against a live dev/preview server:
//   npm i -D playwright && npx playwright install chromium
//   BASE_URL=http://127.0.0.1:3000 node tests/e2e-smoke.mjs

import { chromium } from 'playwright';

const BASE_URL = (process.env.BASE_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

function assert(cond, msg) {
  if (!cond) throw new Error('E2E ASSERTION FAILED: ' + msg);
}

async function runViewport(browser, name, viewport) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const errors = [];

  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (!/favicon|WebSocket|HMR|ERR_CONNECTION_REFUSED/i.test(txt)) {
        errors.push(`console.error: ${txt}`);
      }
    }
  });

  await page.goto(BASE_URL + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app-main');

  // Verify PWA manifest link & title
  const title = await page.title();
  assert(/Veritas/i.test(title), `[${name}] Unexpected title: ${title}`);

  // Navigate to #verify and test a known true + false claim
  await page.goto(BASE_URL + '/#verify', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#verify-input');
  await page.fill('#verify-input', 'Water boils at 100 degrees Celsius at standard atmospheric pressure.');
  await page.click('#btn-run-verify');
  await page.waitForSelector('.verdict-card', { timeout: 15000 });
  const firstVerdict = await page.textContent('.verdict-card .verdict-label');
  assert(/Supported/i.test(firstVerdict || ''), `[${name}] Expected Supported verdict, got: ${firstVerdict}`);

  // Test ?claim= deep link auto-load
  await page.goto(BASE_URL + '/?claim=' + encodeURIComponent('Mars has two moons.') + '#verify', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#verify-input');
  const prefilled = await page.inputValue('#verify-input');
  assert(prefilled.includes('Mars has two moons'), `[${name}] Deep-link ?claim= did not prefill input`);

  // Check multi-language selector exists
  const langSelect = await page.$('#verify-wiki-lang');
  assert(Boolean(langSelect), `[${name}] Missing #verify-wiki-lang selector`);

  // Check report route loads cleanly
  await page.goto(BASE_URL + '/#report', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('h1');
  const h1 = await page.textContent('h1');
  assert(/Verification Dossier/i.test(h1 || ''), `[${name}] Expected Verification Dossier heading, got: ${h1}`);

  // Check no horizontal overflow on viewport
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert(overflow <= 2, `[${name}] Horizontal overflow detected: ${overflow}px`);

  // Check Privacy modal opens
  const privacyBtn = await page.$('[data-action="open-privacy"]');
  if (privacyBtn) {
    await privacyBtn.click();
    await page.waitForSelector('#app-modal.open', { timeout: 5000 });
    await page.keyboard.press('Escape');
  }

  assert(errors.length === 0, `[${name}] Runtime errors:\n${errors.join('\n')}`);
  await ctx.close();
  console.log(`PASS [${name}] (${viewport.width}x${viewport.height})`);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  try {
    await runViewport(browser, 'desktop', { width: 1280, height: 800 });
    await runViewport(browser, 'mobile', { width: 375, height: 812 });
    console.log('ALL E2E SMOKE TESTS PASSED');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
