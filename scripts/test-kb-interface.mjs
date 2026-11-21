import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ channel: 'chromium', headless: true });
try {
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.route('https://fonts.googleapis.com/**', route => route.abort());
    await page.route('https://fonts.gstatic.com/**', route => route.abort());
    let items = [{ id: 'legacy', category: 'pricing_and_fees', categoryLabel: 'Pricing', title: 'Legacy prices', content: 'Consultations cost 50.' }];
    let writes = 0;
    let failNext = false;
    let dataRequests = 0;
    await page.addInitScript(() => {
      localStorage.setItem('flowpilot_auth', 'true');
      localStorage.setItem('flowpilot_user_email', 'kb-test@example.com');
    });
    await page.route('**/api/**', async route => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (path === '/api/data' && ++dataRequests === 1) {
        await route.fulfill({ status: 503, json: { success: false } });
        return;
      }
      let result = { success: true };
      if (path === '/api/data') result = { business: { name: '' }, user: { email: 'kb-test@example.com', role: 'owner' }, whatsapp: { status: 'not_connected' }, automation: {}, conversations: [], team: [], knowledgeBase: items };
      else if (path.startsWith('/api/kb') && request.method() !== 'GET') {
        if (failNext) {
          failNext = false;
          await route.fulfill({ status: 503, json: { success: false, message: 'Temporary save failure. Please try again.' } });
          return;
        }
        writes++;
        const payload = request.postDataJSON();
        if (path === '/api/kb/document') {
          const imported = { id: 'imported', title: payload.title, content: payload.text, category: 'business_info' };
          items.unshift(imported); result = { success: true, items: [imported], count: 1 };
        } else if (request.method() === 'DELETE') items = items.filter(item => item.id !== path.split('/').pop());
        else {
          const id = path === '/api/kb' ? 'created' : path.split('/').pop();
          const existing = items.find(item => item.id === id);
          if (existing) assert.equal(payload.category, undefined, 'Editing must preserve existing category');
          const item = { ...existing, ...payload, id };
          items = items.filter(item => item.id !== id); items.unshift(item);
          result = { success: true, item };
        }
      }
      await route.fulfill({ json: result });
    });
    await page.goto(process.env.KB_TEST_URL || 'http://127.0.0.1:5175/dashboard#knowledge-base', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-dash-tab="knowledge"]').count().then(async count => {
      if (count) await page.locator('[data-dash-tab="knowledge"]').first().click();
      else await page.getByRole('button', { name: 'Knowledge Base', exact: true }).click();
    });
    await page.getByRole('heading', { name: 'Legacy prices' }).waitFor();
    assert(dataRequests >= 2, 'The page must recover automatically after the first data load fails');
    assert.equal(await page.locator('#kb-sections-grid, .kb-filter-btn, #kb-category-select').count(), 0);
    await page.locator('#kb-search-input').fill('no-match');
    await page.getByText('No information matches your search.', { exact: false }).waitFor();
    await page.locator('#kb-search-input').fill('');
    await page.locator('#kb-add-entry-btn').click();
    await page.locator('#kb-modal-save-btn').click();
    await page.locator('#kb-form-error').filter({ hasText: 'Enter a title' }).waitFor();
    await page.locator('#kb-title-input').fill('Opening hours');
    await page.locator('#kb-content-input').fill('Open Monday to Friday, 9 to 5.');
    failNext = true;
    await page.locator('#kb-modal-save-btn').click();
    await page.getByRole('alert').filter({ hasText: 'Temporary save failure' }).waitFor();
    assert.equal(await page.locator('#kb-content-input').inputValue(), 'Open Monday to Friday, 9 to 5.');
    await page.locator('#kb-modal-save-btn').click();
    await page.getByRole('heading', { name: 'Opening hours' }).waitFor();
    await page.getByRole('button', { name: 'Edit Legacy prices', exact: true }).click();
    await page.locator('#kb-content-input').fill('Consultations cost 75.');
    await page.locator('#kb-modal-save-btn').click();
    await page.getByText('Consultations cost 75.', { exact: true }).waitFor();
    await page.locator('#kb-import-doc-btn').click();
    await page.locator('#kb-import-title-input').fill('Imported policy');
    await page.locator('#kb-import-text-input').fill('Returns accepted within 30 days.');
    await page.locator('#kb-modal-save-btn').click();
    await page.getByRole('heading', { name: 'Imported policy' }).waitFor();
    await page.getByRole('button', { name: 'Delete Imported policy', exact: true }).click();
    assert(items.some(item => item.id === 'imported'), 'Deletion must wait for confirmation');
    await page.locator('#confirm-ok-btn').click();
    await page.getByRole('heading', { name: 'Imported policy' }).waitFor({ state: 'detached' });
    assert.equal(writes, 4);
    await page.screenshot({ path: `/tmp/opencode/kb-${width}.png`, fullPage: true });
    for (const title of ['Opening hours', 'Legacy prices']) {
      await page.getByRole('button', { name: `Delete ${title}`, exact: true }).click();
      await page.locator('#confirm-ok-btn').click();
      await page.getByRole('heading', { name: title }).waitFor({ state: 'detached' });
    }
    await page.getByText('Your knowledge base is empty. Add business details or import a document to get started.', { exact: true }).waitFor();
    console.log(`KB UI passed at ${width}px: legacy display, search, validation, add, edit, import, confirmed delete.`);
    await page.close();
  }
} finally { await browser.close(); }
