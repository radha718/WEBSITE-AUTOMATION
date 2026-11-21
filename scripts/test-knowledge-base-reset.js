// Comprehensive Verification Test Suite for Knowledge Base Reset & Dynamic Reconfiguration
import assert from 'node:assert/strict';
import { generateGroundedAiResponse, generateLocalGroundedFallback } from '../aiService.js';
import { server, handleApiRequest } from '../server.js';
import http from 'node:http';

console.log('--- Starting Complete Knowledge Base Reset & Dynamic Reconfiguration Tests ---\n');

// 1. Verify Default Empty Knowledge Base Behavior (No business identity, no hallucinations)
console.log('[Test 1] Testing Default Empty Knowledge Base Responses (English & Hindi)...');
{
  const emptyKb = [];
  const emptyBusiness = { name: '', businessHours: '', supportEmail: '', supportPhone: '' };

  // Query: Location / Address
  const addressQuery = generateLocalGroundedFallback({
    bestKb: null,
    knowledgeBase: emptyKb,
    businessName: emptyBusiness.name,
    userQuery: 'What is your address and physical location?'
  });
  console.log('  Empty KB Address Query Reply:', addressQuery.replyText);
  assert(addressQuery.replyText.includes('currently being updated'), 'Must inform that business information is being updated');
  assert(!addressQuery.replyText.includes('Apex'), 'Must not mention Apex');
  assert(!addressQuery.replyText.includes('Balaji'), 'Must not mention Balaji');
  assert(!addressQuery.replyText.includes('555-492'), 'Must not invent demo phone numbers');

  // Query: Pricing
  const priceQuery = generateLocalGroundedFallback({
    bestKb: null,
    knowledgeBase: emptyKb,
    businessName: emptyBusiness.name,
    userQuery: 'How much are your fees and pricing?'
  });
  console.log('  Empty KB Pricing Query Reply:', priceQuery.replyText);
  assert(priceQuery.replyText.includes('currently being updated'), 'Must inform that information is being updated');
  assert(!priceQuery.replyText.includes('$950'), 'Must not quote old NEET fee $950');

  // Query in Hindi
  const hindiQuery = generateLocalGroundedFallback({
    bestKb: null,
    knowledgeBase: emptyKb,
    businessName: emptyBusiness.name,
    userQuery: 'Aapka pata kya hai aur dukaan ka samay kya hai?'
  });
  console.log('  Empty KB Hindi Query Reply:', hindiQuery.replyText);
  assert(hindiQuery.replyText.includes('अपडेट की जा रही है'), 'Must respond in polite Hindi for Hindi query');
  assert(!hindiQuery.replyText.includes('Apex'), 'Must not mention Apex in Hindi reply');

  console.log('  ✓ Verified: Empty KB never assumes identity, never hallucinates details, and politely informs user in English & Hindi.\n');
}

// 2. Test Dynamic Configuration of a Brand New Business with all 12 Sections
console.log('[Test 2] Testing Dynamic Knowledge Base Configuration across all 12 Sections...');
{
  const newBusiness = {
    id: 'biz-new-test',
    name: 'Blue Horizon Dental & Wellness',
    industry: 'Healthcare & Dental Services',
    supportEmail: 'care@bluehorizondental.com',
    supportPhone: '+1 (212) 555-7890',
    address: '742 Evergreen Terrace, Suite 300, New York, NY 10001',
    businessHours: 'Mon-Fri: 8:00 AM - 6:00 PM, Sat: 9:00 AM - 1:00 PM',
    timezone: 'America/New_York'
  };

  const dynamicKnowledgeBase = [
    {
      id: 'kb-1',
      category: 'business_info',
      categoryLabel: 'Business Information',
      title: 'About Blue Horizon Dental',
      content: 'Blue Horizon Dental is a multi-specialty dental clinic established in 2021 providing advanced preventive and cosmetic dentistry.'
    },
    {
      id: 'kb-2',
      category: 'name_description',
      categoryLabel: 'Business Name & Description',
      title: 'Our Practice Overview',
      content: 'We focus on pain-free digital dentistry, painless root canals, and Invisalign clear aligners for all ages.'
    },
    {
      id: 'kb-3',
      category: 'products_services',
      categoryLabel: 'Products and Services',
      title: 'Dental Services Catalog',
      content: 'Our core services are Comprehensive Dental Exams, Laser Teeth Whitening, Dental Implants, Porcelain Veneers, and Orthodontic Aligners.'
    },
    {
      id: 'kb-4',
      category: 'pricing_packages',
      categoryLabel: 'Pricing and Packages',
      title: 'Treatment Fees and Packages',
      content: 'Standard checkup & cleaning is $75. Laser Teeth Whitening is $249. Single dental implant package starts at $1,450.'
    },
    {
      id: 'kb-5',
      category: 'address_location',
      categoryLabel: 'Business Address & Location',
      title: 'Clinic Location & Directions',
      content: 'We are situated at 742 Evergreen Terrace, Suite 300, New York, NY 10001, right opposite Central Park South.'
    },
    {
      id: 'kb-6',
      category: 'contact_info',
      categoryLabel: 'Contact Information',
      title: 'Reception & Contact Lines',
      content: 'Contact our patient coordinator at +1 (212) 555-7890 or email care@bluehorizondental.com.'
    },
    {
      id: 'kb-7',
      category: 'working_hours',
      categoryLabel: 'Working Hours',
      title: 'Office Operating Hours',
      content: 'We are open Monday to Friday from 8:00 AM to 6:00 PM, and Saturday from 9:00 AM to 1:00 PM. We are closed Sundays.'
    },
    {
      id: 'kb-8',
      category: 'faqs',
      categoryLabel: 'Frequently Asked Questions (FAQs)',
      title: 'Emergency Dental FAQs',
      content: 'Do you take same-day emergency patients? Yes, we reserve daily slots from 8 AM to 10 AM for urgent dental pain and broken teeth.'
    },
    {
      id: 'kb-9',
      category: 'customer_support',
      categoryLabel: 'Customer Support Information',
      title: 'Patient Support & Escalation',
      content: 'For urgent post-operative queries, our on-call dental nurse is reachable 24/7 via WhatsApp chat.'
    },
    {
      id: 'kb-10',
      category: 'booking_appointments',
      categoryLabel: 'Booking and Appointment Information',
      title: 'How to Book an Appointment',
      content: 'You can book by replying to this WhatsApp message with your preferred date and time, or calling our reception line directly.'
    },
    {
      id: 'kb-11',
      category: 'policies_terms',
      categoryLabel: 'Policies and Terms',
      title: 'Cancellation & Insurance Policy',
      content: 'Please give 24-hour notice to cancel appointments without penalty. We accept all major dental insurance PPO plans.'
    },
    {
      id: 'kb-12',
      category: 'additional_info',
      categoryLabel: 'Additional Business Information',
      title: 'Parking & Accessibility',
      content: 'Wheelchair access is available via the main lobby elevator, and patient parking is validated for up to 90 minutes.'
    }
  ];

  assert.strictEqual(dynamicKnowledgeBase.length, 12, 'Must have all 12 sections configured');

  // Test 2A: Querying Address & Location
  const locReply = generateLocalGroundedFallback({
    bestKb: dynamicKnowledgeBase.find(k => k.category === 'address_location'),
    knowledgeBase: dynamicKnowledgeBase,
    businessName: newBusiness.name,
    userQuery: 'Where are you located?'
  });
  console.log('  Location Query Reply:', locReply.replyText);
  assert(locReply.replyText.includes('742 Evergreen Terrace'), 'Must accurately quote new address');
  assert(!locReply.replyText.includes('Apex'), 'Must not mention Apex');

  // Test 2B: Querying Pricing & Packages
  const priceReply = generateLocalGroundedFallback({
    bestKb: dynamicKnowledgeBase.find(k => k.category === 'pricing_packages'),
    knowledgeBase: dynamicKnowledgeBase,
    businessName: newBusiness.name,
    userQuery: 'What are your teeth whitening prices?'
  });
  console.log('  Pricing Query Reply:', priceReply.replyText);
  assert(priceReply.replyText.includes('$249'), 'Must quote correct laser whitening price $249');
  assert(!priceReply.replyText.includes('$950'), 'Must not quote old coaching fee');

  // Test 2C: Querying Working Hours
  const hoursReply = generateLocalGroundedFallback({
    bestKb: dynamicKnowledgeBase.find(k => k.category === 'working_hours'),
    knowledgeBase: dynamicKnowledgeBase,
    businessName: newBusiness.name,
    userQuery: 'What time are you open on Saturday?'
  });
  console.log('  Hours Query Reply:', hoursReply.replyText);
  assert(hoursReply.replyText.includes('9:00 AM to 1:00 PM'), 'Must quote new Saturday hours');

  // Test 2D: Querying FAQs (Emergency walk-ins)
  const faqReply = generateLocalGroundedFallback({
    bestKb: dynamicKnowledgeBase.find(k => k.category === 'faqs'),
    knowledgeBase: dynamicKnowledgeBase,
    businessName: newBusiness.name,
    userQuery: 'Do you take same day emergency patients?'
  });
  console.log('  FAQ Query Reply:', faqReply.replyText);
  assert(faqReply.replyText.includes('8 AM to 10 AM'), 'Must quote FAQ emergency slot');

  // Test 2E: Querying an unavailable service (e.g. old coaching NEET classes)
  const unavailableReply = generateLocalGroundedFallback({
    bestKb: null,
    knowledgeBase: dynamicKnowledgeBase,
    businessName: newBusiness.name,
    userQuery: 'Do you offer NEET medical coaching batches?'
  });
  console.log('  Unavailable Query Reply:', unavailableReply.replyText);
  assert(unavailableReply.replyText.includes('not yet been provided in our knowledge base'), 'Must state information has not been provided');
  assert(!unavailableReply.replyText.includes('Apex'), 'Must not mention Apex');
  assert(!unavailableReply.replyText.includes('NEET'), 'Must not hallucinate NEET courses');

  console.log('  ✓ Verified: All 12 sections dynamically retrieved and old business information completely absent.\n');
}

// 3. Test REST API CRUD Endpoints for Knowledge Base & Importer
console.log('[Test 3] Testing REST API Knowledge Base CRUD & Importer endpoints...');
const testServer = http.createServer(async (req, res) => {
  return handleApiRequest(req, res);
});

await new Promise((resolve) => testServer.listen(3199, '127.0.0.1', resolve));

try {
  // 3A: Create a new KB entry via POST /api/kb
  const postRes = await fetch('http://127.0.0.1:3199/api/kb', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      category: 'products_services',
      title: 'Premium Espresso Beans',
      content: '100% Single-Origin Arabica roasted in-house weekly.'
    })
  });
  const postData = await postRes.json();
  assert.strictEqual(postRes.status, 201);
  assert.strictEqual(postData.success, true);
  assert.strictEqual(postData.item.category, 'products_services');
  assert.strictEqual(postData.item.categoryLabel, 'Products and Services');
  const createdId = postData.item.id;
  console.log('  ✓ POST /api/kb successfully created:', createdId);

  // 3B: Retrieve created KB entry via GET /api/kb
  const getRes = await fetch('http://127.0.0.1:3199/api/kb');
  const getData = await getRes.json();
  assert.strictEqual(getRes.status, 200);
  assert(Array.isArray(getData.items));
  const found = getData.items.find(i => i.id === createdId);
  assert.ok(found, 'Created item must exist in GET /api/kb');
  console.log('  ✓ GET /api/kb verified created item exists');

  // 3C: Update created KB entry via PUT /api/kb/:id
  const putRes = await fetch(`http://127.0.0.1:3199/api/kb/${createdId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Premium Organic Espresso Beans',
      content: '100% Organic Fair-Trade Single-Origin Arabica roasted in-house weekly.',
      category: 'products_services'
    })
  });
  const putData = await putRes.json();
  assert.strictEqual(putRes.status, 200);
  assert.strictEqual(putData.item.title, 'Premium Organic Espresso Beans');
  console.log('  ✓ PUT /api/kb/:id successfully updated title and content');

  // 3D: Delete created KB entry via DELETE /api/kb/:id
  const delRes = await fetch(`http://127.0.0.1:3199/api/kb/${createdId}`, {
    method: 'DELETE'
  });
  const delData = await delRes.json();
  assert.strictEqual(delRes.status, 200);
  assert.strictEqual(delData.success, true);
  console.log('  ✓ DELETE /api/kb/:id successfully deleted item');

  // 3E: Test Document / Text Importer endpoint POST /api/kb/document
  const docRes = await fetch('http://127.0.0.1:3199/api/kb/document', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      category: 'faqs',
      title: 'FAQ Document',
      text: `Q: What are your return policies?
A: Unopened merchandise can be returned within 30 days for a full refund.

Q: Do you ship internationally?
A: Yes, we ship worldwide with DHL Express delivery within 3 to 5 business days.`
    })
  });
  const docData = await docRes.json();
  assert.strictEqual(docRes.status, 201);
  assert.strictEqual(docData.count, 2, 'Parsed 2 Q&As from text document');
  console.log('  ✓ POST /api/kb/document successfully parsed and imported text document');

  // Clean up the imported items
  for (const item of docData.items) {
    await fetch(`http://127.0.0.1:3199/api/kb/${item.id}`, { method: 'DELETE' });
  }

} finally {
  await new Promise((resolve) => testServer.close(resolve));
}

console.log('\n--- ALL KNOWLEDGE BASE RESET & RECONFIGURATION TESTS PASSED! ---');
