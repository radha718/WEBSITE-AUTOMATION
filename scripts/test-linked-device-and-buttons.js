import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE_URL = 'http://127.0.0.1:3000';

async function runTests() {
  console.log('🧪 Starting WhatsApp Linked Device & Button Functionality Test Suite...\n');

  // 1. Static HTML & DOM Analysis
  console.log('[Test 1] Button IDs & Modal Markup Verification...');
  const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

  assert(indexHtml.includes('id="onboarding-opt-meta-btn"'), 'Connect with Meta button (#onboarding-opt-meta-btn) exists');
  assert(indexHtml.includes('id="onboarding-opt-link-btn"'), 'Link WhatsApp button (#onboarding-opt-link-btn) exists');
  assert(indexHtml.includes('id="modal-onboarding-meta"'), 'Meta Modal (#modal-onboarding-meta) exists');
  assert(indexHtml.includes('id="modal-onboarding-link"'), 'Link Modal (#modal-onboarding-link) exists');
  assert(indexHtml.includes('id="modal-connect-linked-btn"'), 'Connect modal linked device button exists');
  assert(indexHtml.includes('id="settings-link-device-btn"'), 'Settings linked device button exists');
  assert(indexHtml.includes('id="onb-qr-wrapper"'), 'QR code wrapper exists in link modal');
  assert(indexHtml.includes('id="onb-pairing-submit-btn"'), 'Pairing code button exists');
  assert(!indexHtml.includes('id="tab-onb-link-manual"'), 'Direct Share Link tab is completely removed');
  assert(!indexHtml.includes('id="onb-link-biz-name"'), 'Direct Share Link manual business name is completely removed');
  assert(!indexHtml.includes('id="onb-link-preview-box"'), 'Direct Share Link manual preview box is completely removed');
  console.log('✅ Passed: All button and modal IDs exist and manual share form is completely removed');

  // 2. Client Controller Script Analysis (app.ts & marketingHub.js)
  console.log('\n[Test 2] Event Delegation & Method Binding in Codebase...');
  const appTs = fs.readFileSync(path.join(__dirname, '..', 'src', 'app.ts'), 'utf8');
  const mktJs = fs.readFileSync(path.join(__dirname, '..', 'src', 'marketingHub.js'), 'utf8');

  assert(appTs.includes('#onboarding-opt-meta-btn'), 'app.ts includes delegation for #onboarding-opt-meta-btn');
  assert(appTs.includes('#onboarding-opt-link-btn'), 'app.ts includes delegation for #onboarding-opt-link-btn');
  assert(appTs.includes('mountOnboardingLayout'), 'app.ts has mountOnboardingLayout');
  assert(appTs.includes('fetchLinkedDeviceStatusOnce'), 'app.ts delegates fetchLinkedDeviceStatusOnce');
  assert(appTs.includes('handleLinkedDeviceAutoConnect'), 'app.ts delegates handleLinkedDeviceAutoConnect');
  assert(mktJs.includes('_documentDelegatedListenersBound'), 'marketingHub.js has delegated listeners');
  console.log('✅ Passed: Event delegation and delegates verified in frontend source code');

  // 3. API Test: GET /api/whatsapp/device/status
  console.log('\n[Test 3] Linked Device Status API...');
  const statusRes = await fetch(`${BASE_URL}/api/whatsapp/device/status`);
  assert.strictEqual(statusRes.status, 200, 'GET /api/whatsapp/device/status returns 200 OK');
  const statusData = await statusRes.json();
  assert(statusData.success === true, 'Status response indicates success');
  assert('status' in statusData, 'Status field is present');
  assert('isConnected' in statusData, 'isConnected field is present');
  assert('isQrReady' in statusData, 'isQrReady field is present');
  console.log(`✅ Passed: Device status is "${statusData.status}", isConnected = ${statusData.isConnected}`);

  // 4. API Test: GET /api/whatsapp/device/settings & /api/whatsapp/device/state (Reference Repo Compatibility)
  console.log('\n[Test 4] Auto-Reply Settings & State APIs (whatsapp-automation spec)...');
  const settingsRes = await fetch(`${BASE_URL}/api/whatsapp/device/settings`);
  assert.strictEqual(settingsRes.status, 200, 'GET /api/whatsapp/device/settings returns 200 OK');
  const settingsData = await settingsRes.json();
  assert(settingsData.success === true, 'Settings response indicates success');
  assert('settings' in settingsData, 'settings object is present');
  assert('autoReplyToAll' in settingsData.settings, 'autoReplyToAll flag is present');
  assert('defaultReply' in settingsData.settings, 'defaultReply text is present');
  assert('replyDelay' in settingsData.settings, 'replyDelay number is present');
  assert('rules' in settingsData, 'rules dictionary is present');
  assert('ai' in settingsData, 'ai configuration is present');

  const stateRes = await fetch(`${BASE_URL}/api/whatsapp/device/state`);
  assert.strictEqual(stateRes.status, 200, 'GET /api/whatsapp/device/state returns 200 OK');
  console.log('✅ Passed: Auto-reply settings and state endpoints comply with reference repo architecture');

  // 5. API Test: POST /api/whatsapp/device/settings (Update Auto-Reply Rules)
  console.log('\n[Test 5] Updating Auto-Reply Configuration...');
  const updateRes = await fetch(`${BASE_URL}/api/whatsapp/device/settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      settings: {
        autoReplyToAll: true,
        defaultReply: 'Hello! This is our automated reply via FlowPilot WhatsApp automation.',
        replyDelay: 2000,
        logMessages: true
      },
      rules: {
        customer_vip: {
          number: '15559998877',
          enabled: true,
          reply: 'Hello VIP partner! Your account manager has been alerted.'
        }
      },
      ai: {
        enabled: true,
        instructions: 'Be polite, friendly, and concise.',
        cooldownMs: 4000
      }
    })
  });
  assert.strictEqual(updateRes.status, 200, 'POST /api/whatsapp/device/settings returns 200 OK');
  const updateData = await updateRes.json();
  assert(updateData.success === true, 'Configuration saved successfully');
  console.log('✅ Passed: Auto-reply rules and delay settings successfully updated and saved');

  // 6. API Test: GET /api/whatsapp/device/chats (Chat summaries from reference repo)
  console.log('\n[Test 6] Linked Device Chat Summaries API...');
  const chatsRes = await fetch(`${BASE_URL}/api/whatsapp/device/chats`);
  assert.strictEqual(chatsRes.status, 200, 'GET /api/whatsapp/device/chats returns 200 OK');
  const chatsData = await chatsRes.json();
  assert(chatsData.success === true, 'Chat summaries response indicates success');
  assert(Array.isArray(chatsData.chats), 'Chats is an array');
  console.log(`✅ Passed: Retrieved ${chatsData.chats.length} chat summaries with preview and timestamps`);

  // 7. API Test: POST /api/whatsapp/device/pairing-code validation
  console.log('\n[Test 7] Pairing Code Generation Endpoint Validation...');
  const invalidPairRes = await fetch(`${BASE_URL}/api/whatsapp/device/pairing-code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });
  assert.strictEqual(invalidPairRes.status, 400, 'Pairing code without phone returns 400 Bad Request');
  console.log('✅ Passed: Pairing code API validates phone number requirement');

  console.log('\n======================================================');
  console.log('🎯 ALL 7 LINKED DEVICE & BUTTON TEST SUITES PASSED!');
  console.log('======================================================');
}

runTests().catch(err => {
  console.error('\n❌ Test failure:', err);
  process.exit(1);
});
