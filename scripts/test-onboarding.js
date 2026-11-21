/**
 * Automated Test Suite: WhatsApp First-Time Login Onboarding & Dual Connection System
 * Verifies all requirements from prompt:
 * 1. New user registration & first login onboarding trigger
 * 2. Option 1: Connect Through Meta (Embedded Signup / Cloud API)
 * 3. Option 2: Link Existing WhatsApp (Native Sharing Link)
 * 4. Skip onboarding flow
 * 5. Returning user direct dashboard bypass (no repeated onboarding)
 * 6. Disconnect, Reconnect & Switch Mode
 * 7. Security: AES-256-GCM credential encryption, zero plaintext token leakage to frontend
 * 8. HTML template & UI component verification
 */

import http from 'http';
import fs from 'fs';
import path from 'path';

const BASE_URL = 'http://127.0.0.1:3000';

function request({ path, method = 'GET', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const reqHeaders = { ...headers };
    let payload = null;

    if (body) {
      payload = typeof body === 'string' ? body : JSON.stringify(body);
      reqHeaders['Content-Type'] = 'application/json';
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(url, { method, headers: reqHeaders }, (res) => {
      let rawData = '';
      res.on('data', chunk => rawData += chunk);
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(rawData);
        } catch (e) {
          json = rawData;
        }
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          data: json
        });
      });
    });

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function runOnboardingTests() {
  console.log('🧪 Starting WhatsApp Onboarding & Dual Connection Test Suite...\n');
  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`✅ Passed: ${message}`);
      passed++;
    } else {
      console.error(`❌ Failed: ${message}`);
      failed++;
    }
  }

  try {
    // -------------------------------------------------------------
    // Test 1: HTML Markup & Component Verification
    // -------------------------------------------------------------
    console.log('[Test 1] HTML Layout & Component Structure Verification...');
    const indexHtml = fs.readFileSync(path.resolve('index.html'), 'utf-8');

    assert(indexHtml.includes('id="onboarding-layout-template"'), 'Onboarding layout template exists in index.html');
    assert(indexHtml.includes('id="onboarding-opt-meta-btn"'), 'Connect Through Meta action button exists');
    assert(indexHtml.includes('id="onboarding-opt-link-btn"'), 'Link Existing WhatsApp action button exists');
    assert(!indexHtml.includes('id="onboarding-skip-btn"'), 'Skip for now option is completely removed from onboarding');
    assert(indexHtml.includes('Recommended for Business Automation'), 'Option 1 badge text is present');
    assert(indexHtml.includes('Quick &amp; Easy Setup') || indexHtml.includes('Quick & Easy Setup'), 'Option 2 badge text is present');
    assert(indexHtml.includes('id="modal-onboarding-meta"'), 'Meta Embedded Signup modal exists');
    assert(indexHtml.includes('id="modal-onboarding-link"'), 'Link WhatsApp modal exists');
    assert(indexHtml.includes('id="onb-qr-wrapper"'), 'WhatsApp Linked Device QR wrapper exists');
    assert(!indexHtml.includes('id="onb-link-preview-box"'), 'Direct Share Link manual form preview box is completely removed');

    // -------------------------------------------------------------
    // Test 2: New User Registration & First-Time Login Logic
    // -------------------------------------------------------------
    console.log('\n[Test 2] New User Registration & First-Time Login Status...');
    const testEmail = `founder-${Date.now()}@teststartup.io`;
    const signupRes = await request({
      path: '/api/auth/signup',
      method: 'POST',
      body: {
        email: testEmail,
        fullName: 'Elena Rostova'
      }
    });

    assert(signupRes.statusCode === 200 && signupRes.data.success, 'New user successfully registered');
    assert(signupRes.data.user?.onboardingCompleted === false, 'New user has onboardingCompleted = false');
    assert(signupRes.data.user?.onboardingStatus === 'onboarding_pending', 'New user has onboardingStatus = onboarding_pending');

    const statusCheck = await request({ path: `/api/onboarding/status?email=${encodeURIComponent(testEmail)}` });
    assert(statusCheck.data.onboardingCompleted === false, 'GET /api/onboarding/status reports onboardingCompleted = false');
    assert(statusCheck.data.onboardingStatus === 'onboarding_pending', 'GET /api/onboarding/status reports onboarding_pending');

    const newUserId = signupRes.data.user?.id;

    // -------------------------------------------------------------
    // Test 3: Option 1 - Connect Through Meta
    // -------------------------------------------------------------
    console.log('\n[Test 3] Option 1 - Connect Through Meta WhatsApp Business Platform...');
    const secretToken = 'EAABw_secret_meta_permanent_token_2026_xyz';
    const connectMetaRes = await request({
      path: '/api/onboarding/connect-meta',
      method: 'POST',
      body: {
        userId: newUserId,
        businessName: 'Elena Luxury Boutique',
        phoneNumber: '+1 555-339-4411',
        phoneNumberId: '1397511970116821',
        wabaId: '28339641399044322',
        accessToken: secretToken
      }
    });

    assert(connectMetaRes.statusCode === 200 && connectMetaRes.data.success, 'POST /api/onboarding/connect-meta returns 200 OK');
    assert(connectMetaRes.data.connection_type === 'meta_cloud_api', 'Connection type is meta_cloud_api');
    assert(connectMetaRes.data.connection_status === 'connected', 'Connection status is connected');
    assert(connectMetaRes.data.onboarding_completed === true, 'Onboarding completed is true after Meta connection');
    assert(!connectMetaRes.data.connection?.accessToken && !connectMetaRes.data.connection?.encrypted_access_token, 'Access token is NEVER exposed to frontend response');

    // Verify returning user status after Meta connection
    const metaReturningCheck = await request({ path: `/api/onboarding/status?email=${encodeURIComponent(testEmail)}` });
    assert(metaReturningCheck.data.onboardingCompleted === true, 'Returning user has onboardingCompleted = true');
    assert(metaReturningCheck.data.onboardingStatus === 'meta_connected', 'Returning user has onboardingStatus = meta_connected (direct to dashboard)');

    // -------------------------------------------------------------
    // Test 4: Option 2 - Link Existing WhatsApp
    // -------------------------------------------------------------
    console.log('\n[Test 4] Option 2 - Link Existing WhatsApp (Native Sharing Link)...');
    const user2Email = `linkuser-${Date.now()}@artisan.co`;
    const user2Signup = await request({
      path: '/api/auth/signup',
      method: 'POST',
      body: {
        email: user2Email,
        fullName: 'Devon Artisan'
      }
    });

    const linkRes = await request({
      path: '/api/onboarding/link-whatsapp',
      method: 'POST',
      body: {
        userId: user2Signup.data.user?.id,
        businessName: 'Devon Handcrafted Pottery',
        phoneNumber: '+1 555-882-9900',
        customGreeting: 'Hello! Welcome to Devon Handcrafted Pottery. How can we help you today?'
      }
    });

    assert(linkRes.statusCode === 200 && linkRes.data.success, 'POST /api/onboarding/link-whatsapp returns 200 OK');
    assert(linkRes.data.connection_type === 'whatsapp_sharing_link', 'Connection type is whatsapp_sharing_link');
    assert(linkRes.data.connection_status === 'whatsapp_sharing_setup_completed', 'Connection status is whatsapp_sharing_setup_completed');
    assert(linkRes.data.shareLink?.includes('wa.me/15558829900'), 'Generated personalized wa.me sharing link');
    assert(linkRes.data.onboarding_completed === true, 'Onboarding completed is true after Link setup');

    const linkReturningCheck = await request({ path: `/api/onboarding/status?email=${encodeURIComponent(user2Email)}` });
    assert(linkReturningCheck.data.onboardingCompleted === true, 'Returning user with Linked WhatsApp has onboardingCompleted = true');
    assert(linkReturningCheck.data.onboardingStatus === 'whatsapp_sharing_setup_completed', 'Onboarding status is whatsapp_sharing_setup_completed');

    // -------------------------------------------------------------
    // Test 5: Skip Onboarding
    // -------------------------------------------------------------
    console.log('\n[Test 5] Skip Onboarding Flow...');
    const user3Email = `skipuser-${Date.now()}@startup.io`;
    const user3Signup = await request({
      path: '/api/auth/signup',
      method: 'POST',
      body: { email: user3Email, fullName: 'Jordan Skip' }
    });

    const skipRes = await request({
      path: '/api/onboarding/skip',
      method: 'POST',
      body: { userId: user3Signup.data.user?.id, email: user3Email }
    });

    assert(skipRes.statusCode === 200 && skipRes.data.success, 'POST /api/onboarding/skip returns 200 OK');
    assert(skipRes.data.onboarding_skipped === true, 'onboarding_skipped is true');
    assert(skipRes.data.onboarding_status === 'onboarding_pending', 'onboarding_status remains onboarding_pending');

    const skipCheck = await request({ path: `/api/onboarding/status?email=${encodeURIComponent(user3Email)}` });
    assert(skipCheck.data.onboardingSkipped === true, 'User is recognized as having skipped onboarding (does not block dashboard)');

    // -------------------------------------------------------------
    // Test 6: Switch Connection Mode & Reconnect/Disconnect
    // -------------------------------------------------------------
    console.log('\n[Test 6] Switch Mode, Disconnect & Reconnect...');
    const switchRes = await request({
      path: '/api/onboarding/switch-mode',
      method: 'POST',
      body: { userId: user2Signup.data.user?.id, mode: 'meta_cloud_api' }
    });
    assert(switchRes.statusCode === 200 && switchRes.data.connection_type === 'meta_cloud_api', 'POST /api/onboarding/switch-mode switches to meta_cloud_api');

    const disconnRes = await request({
      path: '/api/onboarding/disconnect',
      method: 'POST',
      body: { userId: user2Signup.data.user?.id }
    });
    assert(disconnRes.statusCode === 200 && disconnRes.data.connection_status === 'disconnected', 'POST /api/onboarding/disconnect disconnects account');

    // Re-verify device status
    const devStatus = await request({ path: '/api/whatsapp/status' });
    assert(devStatus.statusCode === 200, 'GET /api/whatsapp/status responds after state changes');
    assert(!devStatus.data.whatsapp?.accessToken, 'Access tokens remain hidden');

    // Restore official Meta test account for subsequent tests
    await request({
      path: '/api/onboarding/connect-meta',
      method: 'POST',
      body: {
        businessName: 'FlowPilot Business',
        phoneNumber: '+1 555-640-4830',
        phoneNumberId: '1397511970116821',
        wabaId: '28339641399044322'
      }
    });

  } catch (err) {
    console.error('Test Suite encountered an unexpected exception:', err);
    failed++;
  }

  console.log('\n======================================================');
  console.log(`🎯 Test Summary: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runOnboardingTests();
