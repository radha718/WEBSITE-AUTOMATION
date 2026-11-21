// PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node scripts/verify-legal.mjs
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.env.LEGAL_URL || 'http://127.0.0.1:3180';
const output = '/tmp/opencode/flowpilot-legal';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true });
try {
  for (const width of [360, 768, 1440]) {
    for (const lang of ['en', 'hi']) {
      const page = await browser.newPage({ viewport: { width, height: 1000 } });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(`${url}/legal`);
      await page.locator('.legal-content h1').waitFor();
      assert.equal(await page.locator('#dashboard-view, #landing-page-view').count(), 0);
      if (lang === 'hi') await page.locator('#policy-lang-toggle-btn').click();
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.locator('html').getAttribute('lang'), lang);
      assert.equal(await page.locator('h1').count(), 1);
      const missing = await page.locator('.legal-page [data-i18n]').evaluateAll(els => els.filter(el => el.textContent === el.dataset.i18n).map(el => el.dataset.i18n));
      assert.deepEqual(missing, []);
      assert.ok(!(await page.locator('body').innerText()).includes('Verified Project Configuration'));
      assert.ok(!(await page.locator('header').innerText()).includes('Connect WhatsApp'));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      assert.ok(await page.locator('main').evaluate(el => el.clientWidth <= 768));
      for (const section of ['privacy-policy', 'terms-of-service', 'data-deletion']) {
        const link = page.locator(`.legal-sections a[href="#${section}"]`);
        await page.keyboard.press('Tab');
        await link.focus();
        assert.equal(await link.evaluate(el => el.matches(':focus-visible')), true);
        await page.keyboard.press('Enter');
        await page.waitForFunction(id => {
          const top = document.getElementById(id).getBoundingClientRect().top;
          return top >= 72 && top < 160;
        }, section);
      }
      // Test public status lookup without making a destructive deletion request.
      await page.locator('#spa-deletion-code-input').fill('DEL-DEMO-2026-001');
      await page.locator('#spa-check-deletion-status-btn').click();
      await page.locator('#spa-deletion-status-result').waitFor({ state: 'visible' });
      await page.waitForFunction(() => document.getElementById('spa-deletion-status-result').textContent.includes('DEL-DEMO-2026-001'));
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await page.screenshot({ path: `${output}/${width}-${lang}.png`, fullPage: true });
      await page.locator('#policy-bc-home').click();
      await page.locator('#footer-legal-btn').waitFor();
      assert.equal(await page.locator('#footer-privacy-btn, #footer-terms-btn, #footer-data-deletion-btn').count(), 0);
      await page.locator('#footer-legal-btn').click();
      await page.waitForURL('**/legal');
      assert.deepEqual(errors, []);
      console.log(`PASS ${width}px ${lang}: public layout, typography, anchors, keyboard, status tool, footer, no configuration UI`);
      await page.close();
    }
  }
  const page = await browser.newPage();
  for (const [path, section] of Object.entries({ privacy: 'privacy-policy', 'privacy-policy': 'privacy-policy', terms: 'terms-of-service', 'terms-of-service': 'terms-of-service', deletion: 'data-deletion', 'data-deletion': 'data-deletion', 'privacy-policy.html': 'privacy-policy', 'terms.html': 'terms-of-service', 'data-deletion.html': 'data-deletion' })) {
    await page.goto(`${url}/${path}?id=DEL-DEMO-2026-001`);
    await page.waitForURL(`**/legal?id=DEL-DEMO-2026-001#${section}`);
    await page.locator('#spa-deletion-code-input').waitFor();
    assert.equal(await page.locator('#spa-deletion-code-input').inputValue(), 'DEL-DEMO-2026-001');
  }
  console.log('PASS all legacy routes and confirmation-code deep links');
} finally { await browser.close(); }
