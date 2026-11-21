// Automated test script for FlowPilot AI WhatsApp Webhook & Meta Cloud API
import http from 'http';

const BASE_URL = 'http://127.0.0.1:3000';
const VERIFY_TOKEN = 'flowpilot_webhook_verify_token_2026';

function request(options, data = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body
        });
      });
    });
    req.on('error', reject);
    if (data) {
      req.write(typeof data === 'string' ? data : JSON.stringify(data));
    }
    req.end();
  });
}

async function runTests() {
  console.log('🧪 Starting FlowPilot AI WhatsApp Webhook Test Suite...\n');
  let passed = 0;
  let failed = 0;

  // Test 1: Webhook Subscription Verification (Challenge)
  try {
    const challengeVal = '9876543210';
    const res = await request({
      hostname: '127.0.0.1',
      port: 3000,
      path: `/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=${VERIFY_TOKEN}&hub.challenge=${challengeVal}`,
      method: 'GET'
    });

    if (res.statusCode === 200 && res.body === challengeVal) {
      console.log('✅ Test 1 Passed: GET /webhook/whatsapp responds with hub.challenge (200 OK)');
      passed++;
    } else {
      console.error(`❌ Test 1 Failed: Expected 200 with "${challengeVal}", got ${res.statusCode} "${res.body}"`);
      failed++;
    }
  } catch (e) {
    console.error('❌ Test 1 Exception:', e.message);
    failed++;
  }

  // Test 2: Webhook Subscription Verification with Invalid Token (Rejection)
  try {
    const res = await request({
      hostname: '127.0.0.1',
      port: 3000,
      path: `/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=wrong_token&hub.challenge=123`,
      method: 'GET'
    });

    if (res.statusCode === 403) {
      console.log('✅ Test 2 Passed: Invalid verify token returns 403 Forbidden');
      passed++;
    } else {
      console.error(`❌ Test 2 Failed: Expected 403, got ${res.statusCode}`);
      failed++;
    }
  } catch (e) {
    console.error('❌ Test 2 Exception:', e.message);
    failed++;
  }

  // Test 3: WhatsApp Configuration Diagnostics Endpoint
  try {
    const res = await request({
      hostname: '127.0.0.1',
      port: 3000,
      path: '/api/whatsapp/config',
      method: 'GET'
    });

    if (res.statusCode === 200) {
      const parsed = JSON.parse(res.body);
      console.log(`✅ Test 3 Passed: GET /api/whatsapp/config returned config (verifyTokenConfigured: ${parsed.verifyTokenConfigured}, apiVersion: ${parsed.apiVersion})`);
      passed++;
    } else {
      console.error(`❌ Test 3 Failed: Expected 200, got ${res.statusCode}`);
      failed++;
    }
  } catch (e) {
    console.error('❌ Test 3 Exception:', e.message);
    failed++;
  }

  // Test 4: Incoming Webhook Message Ingestion
  try {
    const mockWamid = 'wamid.HBgL' + Date.now();
    const mockPayload = {
      object: 'whatsapp_business_account',
      entry: [
        {
          id: 'waba_test_account',
          changes: [
            {
              field: 'messages',
              value: {
                messaging_product: 'whatsapp',
                metadata: {
                  display_phone_number: '+15550192830',
                  phone_number_id: '109845729184'
                },
                contacts: [
                  {
                    profile: { name: 'Priya Sharma' },
                    wa_id: '15559876543'
                  }
                ],
                messages: [
                  {
                    from: '15559876543',
                    id: mockWamid,
                    timestamp: Math.floor(Date.now() / 1000).toString(),
                    type: 'text',
                    text: {
                      body: 'Hi FlowPilot! What are your coaching batch timings?'
                    }
                  }
                ]
              }
            }
          ]
        }
      ]
    };

    const res = await request({
      hostname: '127.0.0.1',
      port: 3000,
      path: '/webhook/whatsapp',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      }
    }, JSON.stringify(mockPayload));

    if (res.statusCode === 200) {
      const parsed = JSON.parse(res.body);
      if (parsed.status === 'EVENT_RECEIVED' && parsed.processedMessages === 1) {
        console.log('✅ Test 4 Passed: POST /webhook/whatsapp successfully ingested incoming message and returned EVENT_RECEIVED (200 OK)');
        passed++;
      } else {
        console.error('❌ Test 4 Failed: Unexpected response body:', res.body);
        failed++;
      }
    } else {
      console.error(`❌ Test 4 Failed: Expected 200, got ${res.statusCode}`);
      failed++;
    }
  } catch (e) {
    console.error('❌ Test 4 Exception:', e.message);
    failed++;
  }

  // Test 5: Verify Conversation and Messages in Database
  try {
    const res = await request({
      hostname: '127.0.0.1',
      port: 3000,
      path: '/api/conversations',
      method: 'GET'
    });

    if (res.statusCode === 200) {
      const parsed = JSON.parse(res.body);
      const priyaConv = (parsed.conversations || []).find(c => c.contactName === 'Priya Sharma');
      if (priyaConv && priyaConv.messages.length >= 1) {
        console.log(`✅ Test 5 Passed: Conversation for "Priya Sharma" verified in database with ${priyaConv.messages.length} message(s)!`);
        passed++;
      } else {
        console.error('❌ Test 5 Failed: Could not find conversation for Priya Sharma in DB');
        failed++;
      }
    } else {
      console.error(`❌ Test 5 Failed: Expected 200, got ${res.statusCode}`);
      failed++;
    }
  } catch (e) {
    console.error('❌ Test 5 Exception:', e.message);
    failed++;
  }

  // Test 6: Deduplication Check (Same Message ID sent again)
  try {
    const duplicateWamid = 'wamid.HBgL' + (Date.now() - 500);
    const mockPayload = {
      object: 'whatsapp_business_account',
      entry: [
        {
          id: 'waba_test_account',
          changes: [
            {
              field: 'messages',
              value: {
                messaging_product: 'whatsapp',
                metadata: {
                  display_phone_number: '+15550192830',
                  phone_number_id: '109845729184'
                },
                contacts: [{ profile: { name: 'Priya Sharma' }, wa_id: '15559876543' }],
                messages: [
                  {
                    from: '15559876543',
                    id: duplicateWamid,
                    timestamp: Math.floor(Date.now() / 1000).toString(),
                    type: 'text',
                    text: { body: 'Testing deduplication' }
                  }
                ]
              }
            }
          ]
        }
      ]
    };

    // First send
    await request({
      hostname: '127.0.0.1',
      port: 3000,
      path: '/webhook/whatsapp',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, JSON.stringify(mockPayload));

    // Duplicate send
    const resDup = await request({
      hostname: '127.0.0.1',
      port: 3000,
      path: '/webhook/whatsapp',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, JSON.stringify(mockPayload));

    const parsedDup = JSON.parse(resDup.body);
    if (parsedDup.processedMessages === 0) {
      console.log('✅ Test 6 Passed: Duplicate message ID safely ignored (processedMessages = 0)');
      passed++;
    } else {
      console.error('❌ Test 6 Failed: Duplicate message was re-processed');
      failed++;
    }
  } catch (e) {
    console.error('❌ Test 6 Exception:', e.message);
    failed++;
  }

  // Test 7: OpenRouter Diagnostics & Configuration Verification
  try {
    const res = await request({
      hostname: '127.0.0.1',
      port: 3000,
      path: '/api/diagnostics',
      method: 'GET'
    });

    if (res.statusCode === 200) {
      const parsed = JSON.parse(res.body);
      const ai = parsed.ai || {};
      if (ai.provider === 'OpenRouter' && ai.model === 'openrouter/free' && ai.hasApiKey) {
        console.log(`✅ Test 7 Passed: /api/diagnostics reports OpenRouter integration active (model: ${ai.model}, baseUrl: ${ai.baseUrl || 'https://openrouter.ai/api/v1'})`);
        passed++;
      } else {
        console.error('❌ Test 7 Failed: AI configuration mismatch in diagnostics:', ai);
        failed++;
      }
    } else {
      console.error(`❌ Test 7 Failed: Expected 200, got ${res.statusCode}`);
      failed++;
    }
  } catch (e) {
    console.error('❌ Test 7 Exception:', e.message);
    failed++;
  }

  // Test 8: Live AI Grounded Preview with openrouter/free
  try {
    const res = await request({
      hostname: '127.0.0.1',
      port: 3000,
      path: '/api/automation/preview',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, JSON.stringify({ query: 'What are the batch schedules for weekends?' }));

    if (res.statusCode === 200) {
      const parsed = JSON.parse(res.body);
      if (parsed.success && parsed.preview?.replyText) {
        console.log(`✅ Test 8 Passed: /api/automation/preview generated grounded reply via [${parsed.preview.source}]: "${parsed.preview.replyText}"`);
        passed++;
      } else {
        console.error('❌ Test 8 Failed: Preview returned unexpected payload:', parsed);
        failed++;
      }
    } else {
      console.error(`❌ Test 8 Failed: Expected 200, got ${res.statusCode}`);
      failed++;
    }
  } catch (e) {
    console.error('❌ Test 8 Exception:', e.message);
    failed++;
  }

  console.log(`\n========================================`);
  console.log(`🎯 Test Summary: ${passed} Passed, ${failed} Failed`);
  console.log(`========================================\n`);

  if (failed > 0) process.exit(1);
}

runTests();
