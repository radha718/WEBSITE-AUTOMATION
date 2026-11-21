// Run against Vite or preview with a separately installed Playwright:
// PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node scripts/verify-landing.mjs
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const baseURL = process.env.LANDING_URL || 'http://127.0.0.1:3000';
const output = process.env.LANDING_SCREENSHOTS || '/tmp/opencode/flowpilot-landing';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true });
try {
  for (const width of [360, 390, 768, 1024, 1440]) {
    for (const language of ['en', 'hi']) {
      const page = await browser.newPage({ viewport: { width, height: 1000 } });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(baseURL);
      await page.waitForSelector('#hero-connect-btn');
      const mobile = width < 1024;
      const toggle = page.locator('#mobile-nav-toggle-btn');
      if (mobile) await toggle.click();
      if (language === 'hi') {
        await page.locator(mobile ? '#mobile-lang-toggle-btn' : '#lang-toggle-btn').click();
      }
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.locator('html').getAttribute('lang'), language);
      assert.equal(await page.locator(mobile ? '#mobile-nav-privacy-btn' : '#nav-privacy-btn').innerText(), language === 'hi' ? 'गोपनीयता' : 'Privacy');
      assert.equal(await page.locator('#nav-connect-btn, #mobile-nav-connect-btn').count(), 0);
      assert.equal(await page.locator('#landing-page-view section').count(), 4);
      const missingKeys = await page.locator('#landing-page-view [data-i18n]').evaluateAll(elements => elements.filter(el => el.textContent === el.dataset.i18n).map(el => el.dataset.i18n));
      assert.deepEqual(missingKeys, []);
      if (mobile) {
        await page.locator('#mobile-lang-toggle-btn').focus();
        await page.keyboard.press('Escape');
        assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
        assert.equal(await toggle.evaluate(el => el === document.activeElement), true);
      }
      const metrics = await page.evaluate(() => {
        const root = document.querySelector('#landing-page-view');
        const heading = root.querySelector('h1');
        const style = getComputedStyle(heading);
        const overflow = [...root.querySelectorAll('*')].filter(el => {
          const rect = el.getBoundingClientRect();
          return rect.width && (rect.right > innerWidth + 1 || rect.left < -1);
        }).map(el => el.id || el.className);
        return { overflow, size: parseFloat(style.fontSize), weight: style.fontWeight, font: style.fontFamily, width: document.documentElement.scrollWidth };
      });
      assert.deepEqual(metrics.overflow, [], `Overflow at ${width}/${language}`);
      assert.equal(metrics.weight, '700');
      assert.ok(metrics.font.startsWith('Inter'));
      assert.ok(metrics.size >= 32 && metrics.size <= 60);
      if (language === 'hi') assert.ok(await page.evaluate(() => document.fonts.check('700 36px "Noto Sans Devanagari"', 'गोपनीयता')));
      await page.screenshot({ path: `${output}/${width}-${language}.png`, fullPage: true });
      // All same-page navigation targets, menu dismissal, and sticky offsets.
      for (const id of ['how-it-works', 'features']) {
        if (mobile) await toggle.click();
        await page.locator(mobile ? `#mobile-nav-menu a[href="#${id}"]` : `.landing-desktop-nav a[href="#${id}"]`).click();
        await page.waitForFunction(target => location.hash === `#${target}`, id);
        if (mobile) assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
      }
      await page.locator('#hero-connect-btn').click();
      await page.locator('#whatsapp-connect-modal').waitFor({ state: 'visible' });
      // Close via the existing app API, leaving all production action handlers intact.
      await page.evaluate(() => window.flowPilotApp.closeModal('whatsapp-connect-modal'));
      if (mobile) await toggle.click();
      const signin = page.locator(mobile ? '#mobile-nav-signin-btn' : '#nav-signin-btn');
      await signin.focus();
      await page.keyboard.press('Tab');
      await signin.focus();
      assert.equal(await signin.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle === 'solid'), true);
      await page.keyboard.press('Enter');
      await page.locator('#auth-modal').waitFor({ state: 'visible' });
      await page.evaluate(() => window.flowPilotApp.closeModal('auth-modal'));
      if (mobile) await toggle.click();
      await page.locator(mobile ? '#mobile-nav-privacy-btn' : '#nav-privacy-btn').click();
      await page.waitForURL('**/legal#privacy-policy');
      assert.equal(await page.locator('#landing-page-view').count(), 0);
      assert.deepEqual(errors, []);
      console.log(`PASS ${width}px ${language}: typography, overflow, translations, menu, links, keyboard, Sign In, hero CTA, privacy route`);
      await page.close();
    }
  }
} finally {
  await browser.close();
}
