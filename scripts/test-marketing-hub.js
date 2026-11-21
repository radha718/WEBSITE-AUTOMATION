/**
 * Test Suite: WhatsApp Business Marketing & Growth Hub
 * Verifies all 10 feature enhancements:
 * 1. WhatsApp Device Connection (Connect, Disconnect, Status, Limits)
 * 2. Marketing Analytics Dashboard (Customers, Sent, Delivered, Read, Engagement)
 * 3. Promotional Message Creator & Templates Catalog
 * 4. WhatsApp Sharing & Pre-formatted Links
 * 5. AI Marketing Assistant with OpenRouter
 * 6. One-Click Business Sharing
 * 7. Customer Directory & Consent Management (Opt-In / Opt-Out)
 * 8. Official WhatsApp Broadcasting
 * 9. Webhook Opt-Out (STOP) and Opt-In (START) Automation
 */

import http from 'http';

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

async function runTestSuite() {
  console.log('🧪 Starting WhatsApp Business Marketing & Growth Hub Test Suite...\n');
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
    // Test 1: WhatsApp Device Connection & Status
    // -------------------------------------------------------------
    console.log('[Test 1] WhatsApp Device Connection & Status...');
    const waStatus = await request({ path: '/api/whatsapp/status' });
    assert(waStatus.statusCode === 200 && waStatus.data.success, 'GET /api/whatsapp/status returns 200 OK');
    assert(waStatus.data.whatsapp?.phoneNumber?.length > 5, 'Connected business phone number is displayed');
    assert(waStatus.data.whatsapp?.qualityRating === 'HIGH', 'Quality rating (HIGH) is present in status');
    assert(waStatus.data.whatsapp?.messagingLimitTier?.includes('1,000'), 'Messaging limit tier (1,000 / day) is present');
    assert(!waStatus.data.whatsapp?.accessToken, 'Access tokens and sensitive credentials are NEVER exposed to client');

    // Test Connect
    const connectRes = await request({
      path: '/api/whatsapp/connect',
      method: 'POST',
      body: {
        phoneNumber: '+1 555-640-4830',
        phoneNumberId: '1397511970116821',
        wabaId: '28339641399044322'
      }
    });
    assert(connectRes.statusCode === 200 && connectRes.data.success, 'POST /api/whatsapp/connect connects account');

    // -------------------------------------------------------------
    // Test 2: Marketing Analytics Dashboard & KPIs
    // -------------------------------------------------------------
    console.log('\n[Test 2] Marketing Dashboard Overview & KPIs...');
    const mktOverview = await request({ path: '/api/marketing/overview' });
    assert(mktOverview.statusCode === 200 && mktOverview.data.success, 'GET /api/marketing/overview returns 200 OK');
    assert(typeof mktOverview.data.overview?.totalCustomers === 'number', 'Total customers count is returned');
    assert(typeof mktOverview.data.overview?.totalMessagesSent === 'number', 'Total messages sent count is returned');
    assert(typeof mktOverview.data.overview?.deliveryRate === 'number', 'Message delivery rate is calculated');
    assert(typeof mktOverview.data.overview?.readRate === 'number', 'Customer read rate / engagement is calculated');
    assert(Array.isArray(mktOverview.data.recentCampaigns), 'Recent campaigns array is returned');

    // -------------------------------------------------------------
    // Test 3: Promotional Message Templates Catalog
    // -------------------------------------------------------------
    console.log('\n[Test 3] Promotional Message Templates Catalog...');
    const templatesAll = await request({ path: '/api/marketing/templates' });
    assert(templatesAll.statusCode === 200 && templatesAll.data.templates?.length >= 15, `Template catalog loaded with ${templatesAll.data.templates?.length} templates`);

    const festivalTemplates = await request({ path: '/api/marketing/templates?category=festival_seasonal' });
    assert(festivalTemplates.data.templates?.some(t => t.id.includes('diwali')), 'Diwali festival template is present in catalog');
    assert(festivalTemplates.data.templates?.some(t => t.hindiContent && t.hindiContent.length > 20), 'Bilingual Hindi content is present in templates');

    // -------------------------------------------------------------
    // Test 4: AI Marketing Copywriter & Assistant
    // -------------------------------------------------------------
    console.log('\n[Test 4] AI Marketing Copywriter & Assistant...');
    const aiCopy = await request({
      path: '/api/marketing/ai-generate',
      method: 'POST',
      body: {
        businessName: 'FlowPilot Mini Store',
        industry: 'Gifts & Home Decor',
        campaignType: 'festival',
        productOrService: 'Festive Diyas & Stationery Boxes',
        offerDetails: 'Flat 25% Off + Free Packaging',
        language: 'en',
        tone: 'festive'
      }
    });
    assert(aiCopy.statusCode === 200 && aiCopy.data.success, 'POST /api/marketing/ai-generate returns 200 OK');
    assert(aiCopy.data.message && aiCopy.data.message.includes('*'), 'AI copy includes WhatsApp bold formatting (*bold*)');
    assert(Array.isArray(aiCopy.data.strategyTips), 'Marketing strategy tips are generated alongside copy');

    // -------------------------------------------------------------
    // Test 5: Customer Directory & Explicit Consent Management
    // -------------------------------------------------------------
    console.log('\n[Test 5] Customer Management & Consent Records...');
    const newCust = await request({
      path: '/api/customers',
      method: 'POST',
      body: {
        name: 'Sunita Mehra',
        phoneNumber: '+1 555-772-9901',
        category: 'vip',
        consentStatus: 'opted_in',
        consentSource: 'In-Store Diwali Purchase Registration'
      }
    });
    assert(newCust.statusCode === 201 && newCust.data.customer?.id, 'POST /api/customers creates customer with opt-in consent');
    const custId = newCust.data.customer.id;

    // Verify Opt-Out
    const optOutRes = await request({
      path: '/api/customers/opt-out',
      method: 'POST',
      body: { id: custId, reason: 'Customer requested unsubscribe' }
    });
    assert(optOutRes.statusCode === 200 && optOutRes.data.success, 'POST /api/customers/opt-out unsubscribes customer');

    // Verify Customer List reflects Opt-Out status
    const custList = await request({ path: `/api/customers?query=Sunita` });
    assert(custList.data.customers?.[0]?.consentStatus === 'opted_out', 'Customer consent status is persistently recorded as opted_out');

    // -------------------------------------------------------------
    // Test 6: Batch Contact Import with Consent Check
    // -------------------------------------------------------------
    console.log('\n[Test 6] Batch Contact Import with Legal Confirmation...');
    // Without consent -> should fail
    const importNoConsent = await request({
      path: '/api/customers/import',
      method: 'POST',
      body: {
        contacts: [{ name: 'Test User', phoneNumber: '+1 555-001-9922' }],
        consentConfirmed: false
      }
    });
    assert(importNoConsent.statusCode === 400, 'Batch import without explicit consent confirmation is rejected (400)');

    // With consent -> succeeds
    const importWithConsent = await request({
      path: '/api/customers/import',
      method: 'POST',
      body: {
        contacts: [
          { name: 'Devendra Kumar', phoneNumber: '+1 555-911-3344', category: 'leads' },
          { name: 'Meera Nambiar', phoneNumber: '+1 555-822-4455', category: 'retail' }
        ],
        consentConfirmed: true
      }
    });
    assert(importWithConsent.statusCode === 200 && importWithConsent.data.importedCount === 2, 'Batch import with consent confirmed imports 2 contacts successfully');

    // -------------------------------------------------------------
    // Test 7: WhatsApp Pre-formatted Share Link Generator
    // -------------------------------------------------------------
    console.log('\n[Test 7] WhatsApp Pre-formatted Share Link Generator...');
    const shareLink = await request({
      path: '/api/marketing/share-link?text=Hello%20World&phone=15559876543'
    });
    assert(shareLink.statusCode === 200 && shareLink.data.webUrl?.includes('api.whatsapp.com'), 'Web WhatsApp share link generated');
    assert(shareLink.data.directUrl?.includes('wa.me/15559876543'), 'Direct wa.me share link generated');

    // -------------------------------------------------------------
    // Test 8: Campaign Creation & Official Broadcasting
    // -------------------------------------------------------------
    console.log('\n[Test 8] Campaign Creation & Official Broadcasting...');
    const newCamp = await request({
      path: '/api/marketing/campaigns',
      method: 'POST',
      body: {
        name: 'Grand Winter Clearance Sale',
        type: 'offer',
        targetCategory: 'all',
        messageContent: '❄️ *WINTER CLEARANCE SALE!* ❄️\n\nFlat 30% Off on all home decor items!\n👉 Shop: https://flowpilot.ai'
      }
    });
    assert(newCamp.statusCode === 201 && newCamp.data.campaign?.id, 'POST /api/marketing/campaigns creates campaign');
    const campId = newCamp.data.campaign.id;

    const broadcastRes = await request({
      path: `/api/marketing/campaigns/${campId}/send`,
      method: 'POST'
    });
    assert(broadcastRes.statusCode === 200 && broadcastRes.data.success, 'POST /api/marketing/campaigns/:id/send executes broadcast');
    assert(broadcastRes.data.sentCount > 0, `Dispatched broadcast to ${broadcastRes.data.sentCount} opted-in customer(s)`);
    assert(broadcastRes.data.campaign?.status === 'completed', 'Campaign status updated to completed');

    // -------------------------------------------------------------
    // Test 9: Webhook STOP Keyword Unsubscribe Automation
    // -------------------------------------------------------------
    console.log('\n[Test 9] Webhook STOP Keyword Unsubscribe Automation...');
    const webhookStop = await request({
      path: '/webhook/whatsapp',
      method: 'POST',
      body: {
        object: 'whatsapp_business_account',
        entry: [{
          id: '28339641399044322',
          changes: [{
            value: {
              messaging_product: 'whatsapp',
              metadata: { display_phone_number: '+1 555-640-4830', phone_number_id: '1397511970116821' },
              contacts: [{ profile: { name: 'Devendra Kumar' }, wa_id: '15559113344' }],
              messages: [{
                from: '15559113344',
                id: 'wamid.TEST_STOP_' + Date.now(),
                timestamp: String(Math.floor(Date.now() / 1000)),
                text: { body: 'STOP' },
                type: 'text'
              }]
            },
            field: 'messages'
          }]
        }]
      }
    });
    assert(webhookStop.statusCode === 200, 'POST /webhook/whatsapp accepts STOP keyword message (200 OK)');

    // Verify Devendra Kumar is now opted out in customer directory
    const checkCust = await request({ path: '/api/customers?query=Devendra' });
    assert(checkCust.data.customers?.[0]?.consentStatus === 'opted_out', 'Customer automatically unsubscribed via webhook STOP keyword');

    // -------------------------------------------------------------
    // Test 10: Webhook START Keyword Re-subscribe Automation
    // -------------------------------------------------------------
    console.log('\n[Test 10] Webhook START Keyword Re-subscribe Automation...');
    const webhookStart = await request({
      path: '/webhook/whatsapp',
      method: 'POST',
      body: {
        object: 'whatsapp_business_account',
        entry: [{
          id: '28339641399044322',
          changes: [{
            value: {
              messaging_product: 'whatsapp',
              metadata: { display_phone_number: '+1 555-640-4830', phone_number_id: '1397511970116821' },
              contacts: [{ profile: { name: 'Devendra Kumar' }, wa_id: '15559113344' }],
              messages: [{
                from: '15559113344',
                id: 'wamid.TEST_START_' + Date.now(),
                timestamp: String(Math.floor(Date.now() / 1000)),
                text: { body: 'START' },
                type: 'text'
              }]
            },
            field: 'messages'
          }]
        }]
      }
    });
    assert(webhookStart.statusCode === 200, 'POST /webhook/whatsapp accepts START keyword message (200 OK)');

    const checkReOptedIn = await request({ path: '/api/customers?query=Devendra' });
    assert(checkReOptedIn.data.customers?.[0]?.consentStatus === 'opted_in', 'Customer successfully re-subscribed via webhook START keyword');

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

runTestSuite();
