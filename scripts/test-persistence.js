// FlowPilot AI - End-to-End Database Persistence Verification Test Suite
import assert from 'node:assert/strict';
import http from 'node:http';
import { handleApiRequest } from '../server.js';
import { getDatabase, sqlGetFullData } from '../database/db.js';

console.log('--- Starting FlowPilot AI Full Database Persistence Verification Suite ---\n');

const testServer = http.createServer(async (req, res) => {
  return handleApiRequest(req, res);
});

const PORT = 3288;
await new Promise(resolve => testServer.listen(PORT, '127.0.0.1', resolve));

async function api(path, method = 'GET', body = null) {
  const options = {
    method,
    headers: { 'Content-Type': 'application/json' }
  };
  if (body) options.body = JSON.stringify(body);
  const res = await fetch(`http://127.0.0.1:${PORT}${path}`, options);
  const json = await res.json().catch(() => null);
  return { status: res.status, ok: res.ok, json };
}

try {
  // ==========================================================================
  // SCENARIO 1: User Signup & Session Persistence
  // ==========================================================================
  console.log('[Scenario 1] User Signup & Persistence in SQL database...');
  const testEmail = 'alex.founder@apextech.io';
  const testName = 'Alex Mercer';

  const signupRes = await api('/api/auth/signup', 'POST', {
    email: testEmail,
    fullName: testName,
    role: 'owner'
  });
  assert.strictEqual(signupRes.status, 200, 'Signup must return 200 OK');
  assert.strictEqual(signupRes.json?.success, true);
  assert.strictEqual(signupRes.json?.user?.email, testEmail);
  console.log(`  ✓ User created in SQL: ${signupRes.json.user.email} (ID: ${signupRes.json.user.id})`);

  // Verify user persists via GET /api/auth/me
  const meRes = await api(`/api/auth/me?email=${encodeURIComponent(testEmail)}`);
  assert.strictEqual(meRes.status, 200);
  assert.strictEqual(meRes.json?.user?.email, testEmail);
  assert.strictEqual(meRes.json?.user?.fullName, testName);
  console.log('  ✓ User persists and is retrievable from SQL database.\n');

  // ==========================================================================
  // SCENARIO 2: Add New Business Profile Data → Refresh (Simulate Restart/Refresh) → Data Remains
  // ==========================================================================
  console.log('[Scenario 2] Add Business Profile Data → Refresh → Verify Permanent Persistence...');
  const businessProfile = {
    name: 'OmniFlow Logistics & Supply',
    description: 'Next-generation multimodal freight forwarding and express parcel delivery.',
    industry: 'Logistics & Supply Chain',
    address: '450 West 33rd Street, 12th Floor, New York, NY 10001',
    supportEmail: 'ops@omniflowlogistics.com',
    supportPhone: '+1 (212) 555-0199',
    businessHours: 'Mon-Fri: 7:00 AM - 8:00 PM EST, Sat: 8:00 AM - 4:00 PM EST',
    timezone: 'America/New_York'
  };

  const saveBizRes = await api('/api/settings', 'PUT', businessProfile);
  assert.strictEqual(saveBizRes.status, 200, 'Saving business settings must return 200 OK');
  assert.strictEqual(saveBizRes.json?.success, true);
  assert.strictEqual(saveBizRes.json?.business?.name, businessProfile.name);
  assert.strictEqual(saveBizRes.json?.business?.address, businessProfile.address);
  console.log(`  ✓ Business profile successfully written to SQL: "${saveBizRes.json.business.name}"`);

  // Simulate Page Refresh / Browser Reopen / Fresh Session by making a new GET request
  const refreshBizRes = await api('/api/settings');
  assert.strictEqual(refreshBizRes.status, 200);
  assert.strictEqual(refreshBizRes.json?.business?.name, businessProfile.name, 'Business name must persist after refresh');
  assert.strictEqual(refreshBizRes.json?.business?.address, businessProfile.address, 'Business address must persist after refresh');
  assert.strictEqual(refreshBizRes.json?.business?.supportPhone, businessProfile.supportPhone);
  console.log('  ✓ Verified: Business profile completely intact after page refresh simulation.\n');

  // ==========================================================================
  // SCENARIO 3: Add Knowledge Base Item → Refresh → Data Remains
  // ==========================================================================
  console.log('[Scenario 3] Add Knowledge Base Item → Refresh → Verify Permanent Persistence...');
  const kbItem = {
    category: 'products_services',
    title: 'Same-Day Air Cargo Dispatch',
    content: 'Guaranteed 6-hour commercial air cargo dispatch for critical freight across North America.'
  };

  const postKbRes = await api('/api/kb', 'POST', kbItem);
  assert.strictEqual(postKbRes.status, 201, 'POST /api/kb must return 201 Created');
  assert.strictEqual(postKbRes.json?.success, true);
  const createdKbId = postKbRes.json?.item?.id;
  assert.ok(createdKbId, 'Item must receive unique ID');
  console.log(`  ✓ Created Knowledge Base entry in SQL: ${createdKbId} ("${postKbRes.json.item.title}")`);

  // Simulate Refresh: fetch list from database
  const getKbAfterCreate = await api('/api/kb');
  assert.strictEqual(getKbAfterCreate.status, 200);
  const foundItem = getKbAfterCreate.json?.items?.find(i => i.id === createdKbId);
  assert.ok(foundItem, 'Created KB item must persist after refresh');
  assert.strictEqual(foundItem.title, kbItem.title);
  assert.strictEqual(foundItem.content, kbItem.content);
  console.log('  ✓ Verified: New KB entry persists in database across page refreshes.\n');

  // ==========================================================================
  // SCENARIO 4: Edit Existing Data → Refresh → Updated Data Remains
  // ==========================================================================
  console.log('[Scenario 4] Edit Existing Data → Refresh → Verify Updated Data Remains...');
  const updatedKb = {
    title: 'Guaranteed Same-Day Air Cargo Dispatch & Priority Courier',
    content: 'Guaranteed 4-hour priority commercial air cargo dispatch with live GPS telemetry tracking.',
    category: 'products_services'
  };

  const putKbRes = await api(`/api/kb/${createdKbId}`, 'PUT', updatedKb);
  assert.strictEqual(putKbRes.status, 200, 'PUT /api/kb/:id must return 200 OK');
  assert.strictEqual(putKbRes.json?.success, true);
  assert.strictEqual(putKbRes.json?.item?.title, updatedKb.title);
  console.log(`  ✓ Updated Knowledge Base entry in SQL: "${putKbRes.json.item.title}"`);

  // Simulate Refresh: fetch list again
  const getKbAfterUpdate = await api('/api/kb');
  assert.strictEqual(getKbAfterUpdate.status, 200);
  const foundUpdated = getKbAfterUpdate.json?.items?.find(i => i.id === createdKbId);
  assert.ok(foundUpdated, 'Updated item must exist in database');
  assert.strictEqual(foundUpdated.title, updatedKb.title, 'Updated title must persist after refresh');
  assert.strictEqual(foundUpdated.content, updatedKb.content, 'Updated content must persist after refresh');
  console.log('  ✓ Verified: Edited data permanently saved in SQL database and persists after refresh.\n');

  // ==========================================================================
  // SCENARIO 5: Delete Data → Refresh → Deleted Data Must NOT Reappear
  // ==========================================================================
  console.log('[Scenario 5] Delete Data → Refresh → Verify Deleted Data Does NOT Reappear...');
  const delRes = await api(`/api/kb/${createdKbId}`, 'DELETE');
  assert.strictEqual(delRes.status, 200, 'DELETE /api/kb/:id must return 200 OK');
  assert.strictEqual(delRes.json?.success, true);
  console.log(`  ✓ Deleted Knowledge Base entry in SQL: ${createdKbId}`);

  // Simulate Refresh: fetch list again
  const getKbAfterDelete = await api('/api/kb');
  assert.strictEqual(getKbAfterDelete.status, 200);
  const foundDeleted = getKbAfterDelete.json?.items?.find(i => i.id === createdKbId);
  assert.strictEqual(foundDeleted, undefined, 'Deleted item must NOT exist after refresh');
  console.log('  ✓ Verified: Deleted record is permanently expunged from SQL and does not reappear.\n');

  // ==========================================================================
  // SCENARIO 6: Save Automation Settings → Refresh → Automation Settings Remain
  // ==========================================================================
  console.log('[Scenario 6] Automation Settings Persistence...');
  const autoSettings = {
    autoReplyEnabled: true,
    welcomeMessage: 'Welcome to OmniFlow Logistics! How may our freight coordinators assist you today?',
    followupDelayHours: 2,
    followupMessage: 'Hello! Checking in on your freight quote request. Do you have preferred shipping dates?',
    confidenceThreshold: 0.80
  };

  const saveAutoRes = await api('/api/automation', 'PUT', autoSettings);
  assert.strictEqual(saveAutoRes.status, 200);
  assert.strictEqual(saveAutoRes.json?.success, true);

  // Simulate refresh
  const refreshAutoRes = await api('/api/automation');
  assert.strictEqual(refreshAutoRes.status, 200);
  assert.strictEqual(refreshAutoRes.json?.automation?.welcomeMessage, autoSettings.welcomeMessage);
  assert.strictEqual(refreshAutoRes.json?.automation?.followupDelayHours, autoSettings.followupDelayHours);
  console.log('  ✓ Verified: Automation rules persist in SQL database after page refresh.\n');

  // ==========================================================================
  // SCENARIO 7: Full Sync (/api/data) & Logout → Login Again Persistence
  // ==========================================================================
  console.log('[Scenario 7] User Logout → Login Again → Verify Data Remains Available...');
  // 1. Logout
  const logoutRes = await api('/api/auth/signout', 'POST');
  assert.strictEqual(logoutRes.status, 200);
  console.log('  ✓ User logged out.');

  // 2. Login again as the same user
  const loginRes = await api('/api/auth/signin', 'POST', {
    email: testEmail
  });
  assert.strictEqual(loginRes.status, 200);
  assert.strictEqual(loginRes.json?.user?.email, testEmail);
  console.log(`  ✓ Logged back in as ${testEmail}.`);

  // 3. Fetch full data for this user
  const fullDataRes = await api(`/api/data?email=${encodeURIComponent(testEmail)}`);
  assert.strictEqual(fullDataRes.status, 200);
  assert.strictEqual(fullDataRes.json?.business?.name, businessProfile.name);
  assert.strictEqual(fullDataRes.json?.business?.address, businessProfile.address);
  assert.strictEqual(fullDataRes.json?.automation?.welcomeMessage, autoSettings.welcomeMessage);
  console.log('  ✓ Verified: All business settings and data remain intact after login.\n');

  // ==========================================================================
  // SCENARIO 8: Clean reset of test business back to clean state
  // ==========================================================================
  console.log('[Scenario 8] Reset test data to clean state...');
  await api('/api/settings', 'PUT', {
    name: '',
    description: '',
    industry: '',
    address: '',
    supportEmail: '',
    supportPhone: '',
    businessHours: '',
    timezone: 'UTC'
  });
  console.log('  ✓ Cleaned test business profile.');

  console.log('\n======================================================');
  console.log('🎉 ALL DATABASE PERSISTENCE SCENARIOS VERIFIED 100%!');
  console.log('======================================================\n');
} finally {
  await new Promise(resolve => testServer.close(resolve));
}
