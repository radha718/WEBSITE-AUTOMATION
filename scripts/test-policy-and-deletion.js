/**
 * Verification test for Policy Pages, Meta Data Deletion Callback, and Status API
 */
import assert from 'node:assert';
import crypto from 'node:crypto';
import http from 'node:http';
import { server } from '../server.js';

const TEST_PORT = 3099;
const TEST_HOST = '127.0.0.1';
const BASE_URL = `http://${TEST_HOST}:${TEST_PORT}`;

function makeRequest(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const reqHeaders = { ...headers };
    let reqData = '';

    if (body) {
      if (typeof body === 'object') {
        reqData = JSON.stringify(body);
        reqHeaders['Content-Type'] = 'application/json';
      } else {
        reqData = body;
      }
      reqHeaders['Content-Length'] = Buffer.byteLength(reqData);
    }

    const req = http.request(
      url,
      {
        method,
        headers: reqHeaders
      },
      res => {
        let resData = '';
        res.on('data', chunk => {
          resData += chunk;
        });
        res.on('end', () => {
          let json = null;
          try {
            json = JSON.parse(resData);
          } catch (e) {}
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: resData,
            json
          });
        });
      }
    );

    req.on('error', reject);
    if (reqData) req.write(reqData);
    req.end();
  });
}

function createMetaSignedRequest(payloadObj, appSecret) {
  const encodedPayload = Buffer.from(JSON.stringify(payloadObj))
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const sigBuffer = crypto.createHmac('sha256', appSecret).update(encodedPayload).digest();
  const encodedSig = sigBuffer
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  return `${encodedSig}.${encodedPayload}`;
}

async function runTests() {
  console.log('--- Starting Policy & Data Deletion Integration Tests ---');

  await new Promise((resolve) => server.listen(TEST_PORT, TEST_HOST, resolve));
  console.log(`Test server listening on ${BASE_URL}`);

  try {
    // 1. Test Static Policy Page Routes (Direct HTTP GET)
    console.log('\n[1] Testing direct public HTTP routes...');
    for (const [route, section] of Object.entries({ '/privacy-policy': 'privacy-policy', '/privacy': 'privacy-policy', '/terms': 'terms-of-service', '/terms-of-service': 'terms-of-service', '/data-deletion': 'data-deletion', '/deletion': 'data-deletion' })) {
      const res = await makeRequest('GET', route);
      assert.strictEqual(res.statusCode, 308, `${route} must redirect`);
      assert.strictEqual(res.headers.location, `/legal#${section}`);
      const withCode = await makeRequest('GET', `${route}?id=DEL-DEMO-2026-001`);
      assert.strictEqual(withCode.headers.location, `/legal?id=DEL-DEMO-2026-001#${section}`);
      console.log(`  ✓ GET ${route} -> 308 /legal#${section} (query preserved)`);
    }
    const legal = await makeRequest('GET', '/legal');
    assert.strictEqual(legal.statusCode, 200);
    assert(legal.body.includes('public-policy-layout-template'));
    assert(!legal.body.includes('Verified Project Configuration'));

    // 2. Test Real-time Data Deletion Status API
    console.log('\n[2] Testing Deletion Status API...');
    const demoRes = await makeRequest('GET', '/api/data-deletion/status?code=DEL-DEMO-2026-001');
    assert.strictEqual(demoRes.statusCode, 200, 'Demo status code must return 200 OK');
    assert.strictEqual(demoRes.json?.success, true);
    assert.strictEqual(demoRes.json?.record?.confirmationCode, 'DEL-DEMO-2026-001');
    assert.strictEqual(demoRes.json?.record?.status, 'completed');
    console.log('  ✓ GET /api/data-deletion/status?code=DEL-DEMO-2026-001 -> 200 OK (record found)');

    const missingRes = await makeRequest('GET', '/api/data-deletion/status?code=DEL-NONEXISTENT-CODE');
    assert.strictEqual(missingRes.statusCode, 404, 'Non-existent code must return 404');
    assert.strictEqual(missingRes.json?.found, false);
    console.log('  ✓ GET /api/data-deletion/status?code=DEL-NONEXISTENT-CODE -> 404 Not Found');

    // 3. Test Public User-Initiated Deletion Request API
    console.log('\n[3] Testing User Deletion Request Form API...');
    const reqRes = await makeRequest('POST', '/api/data-deletion/request', {
      identifier: '+15552345678',
      requestType: 'customer_conversation_purge',
      reason: 'GDPR Right to Erasure automated test'
    });
    assert.strictEqual(reqRes.statusCode, 200, 'Deletion request must return 200 OK');
    assert.strictEqual(reqRes.json?.success, true);
    assert(reqRes.json?.confirmationCode.startsWith('DEL-'), 'Must return unique DEL- confirmation code');
    const newCode = reqRes.json.confirmationCode;
    console.log(`  ✓ POST /api/data-deletion/request -> 200 OK (generated code: ${newCode})`);

    // Verify newly created deletion record can be tracked immediately
    const verifyNewRes = await makeRequest('GET', `/api/data-deletion/status?code=${newCode}`);
    assert.strictEqual(verifyNewRes.statusCode, 200);
    assert.strictEqual(verifyNewRes.json?.record?.confirmationCode, newCode);
    assert.strictEqual(verifyNewRes.json?.record?.status, 'completed');
    console.log(`  ✓ GET /api/data-deletion/status?code=${newCode} -> 200 OK (verified tracked)`);

    // 4. Test Official Meta Data Deletion Request Callback (Specification Contract)
    console.log('\n[4] Testing Meta Data Deletion Callback Contract...');

    // 4A. GET info endpoint
    const metaInfoRes = await makeRequest('GET', '/api/meta/data-deletion-callback');
    assert.strictEqual(metaInfoRes.statusCode, 200);
    assert.strictEqual(metaInfoRes.json?.status, 'active');
    console.log('  ✓ GET /api/meta/data-deletion-callback -> 200 OK (callback info contract)');

    // 4B. POST without signed_request should return 400
    const metaEmptyRes = await makeRequest('POST', '/api/meta/data-deletion-callback', {});
    assert.strictEqual(metaEmptyRes.statusCode, 400);
    console.log('  ✓ POST /api/meta/data-deletion-callback without signed_request -> 400 Bad Request');

    // 4C. POST with valid signed_request
    const testSecret = process.env.META_APP_SECRET || 'flowpilot_test_app_secret';
    process.env.META_APP_SECRET = testSecret;

    const testPayload = {
      user_id: 'meta_user_9988776655',
      algorithm: 'HMAC-SHA256',
      issued_at: Math.floor(Date.now() / 1000)
    };
    const validSignedRequest = createMetaSignedRequest(testPayload, testSecret);

    const metaPostRes = await makeRequest('POST', '/api/meta/data-deletion-callback', {
      signed_request: validSignedRequest
    });

    assert.strictEqual(metaPostRes.statusCode, 200, 'Valid signed_request must return 200 OK');
    assert(metaPostRes.json?.url, 'Response must contain "url" field per Meta specification');
    assert(metaPostRes.json?.confirmation_code, 'Response must contain "confirmation_code" field per Meta specification');
    assert(metaPostRes.json?.url.includes('/data-deletion?id='), 'Tracking URL must point to /data-deletion?id=...');
    const metaCode = metaPostRes.json.confirmation_code;
    console.log(`  ✓ POST /api/meta/data-deletion-callback with valid signed_request -> 200 OK`);
    console.log(`    Meta tracking URL: ${metaPostRes.json.url}`);
    console.log(`    Meta confirmation code: ${metaCode}`);

    // Verify the Meta confirmation code is trackable via status API
    const metaTrackRes = await makeRequest('GET', `/api/data-deletion/status?code=${metaCode}`);
    assert.strictEqual(metaTrackRes.statusCode, 200);
    assert.strictEqual(metaTrackRes.json?.record?.confirmationCode, metaCode);
    console.log(`  ✓ Meta confirmation code ${metaCode} trackable via status API`);

    // 4D. POST with invalid HMAC signature should return 400
    const invalidSignedRequest = createMetaSignedRequest(testPayload, 'WRONG_SECRET_HERE');
    const metaInvalidRes = await makeRequest('POST', '/api/meta/data-deletion-callback', {
      signed_request: invalidSignedRequest
    });
    assert.strictEqual(metaInvalidRes.statusCode, 400, 'Tampered or wrong secret signature must return 400');
    console.log('  ✓ POST /api/meta/data-deletion-callback with invalid signature -> 400 Rejected');

    console.log('\n--- ALL POLICY & DATA DELETION TESTS PASSED SUCCESSFULLY! ---');
  } finally {
    server.close();
  }
}

runTests().catch(err => {
  console.error('Integration test failed:', err);
  process.exit(1);
});
