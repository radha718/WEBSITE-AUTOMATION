// Load environment variables if .env exists
try {
  process.loadEnvFile?.();
} catch (e) {
  // Ignore if .env is missing or already loaded
}

import http from 'http';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import {
  requestVerification,
  checkVerificationCode,
  getVerificationStatus,
  getVerificationHistory,
  sendVerificationEmail
} from './verificationService.js';
import {
  verifyWebhookChallenge,
  validateWebhookSignature,
  parseIncomingWebhookPayload,
  handleWhatsAppWebhookEvent,
  sendWhatsAppMessage,
  getMetaConfig,
  diagnosticState,
  formatPhoneNumber,
  normalizeRawPhone
} from './whatsappService.js';
import { generateGroundedAiResponse } from './aiService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = '0.0.0.0';

const IS_VERCEL = !!process.env.VERCEL;
const INITIAL_DATA_FILE = path.join(__dirname, 'database', 'data.json');
const DATA_FILE = IS_VERCEL
  ? path.join('/tmp', 'flowpilot-data.json')
  : INITIAL_DATA_FILE;

const MIME_TYPES = {
  '.html': 'text/html; charset=UTF-8',
  '.js': 'text/javascript; charset=UTF-8',
  '.mjs': 'text/javascript; charset=UTF-8',
  '.ts': 'text/javascript; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.json': 'application/json; charset=UTF-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.sql': 'text/plain; charset=UTF-8',
  '.md': 'text/markdown; charset=UTF-8',
};

// --- DATA ACCESS LAYER ---
function readDb() {
  try {
    if (IS_VERCEL && !fs.existsSync(DATA_FILE) && fs.existsSync(INITIAL_DATA_FILE)) {
      try {
        fs.copyFileSync(INITIAL_DATA_FILE, DATA_FILE);
      } catch (copyErr) {
        console.error('Error copying initial data file to /tmp:', copyErr);
      }
    }
    const targetFile = fs.existsSync(DATA_FILE) ? DATA_FILE : (fs.existsSync(INITIAL_DATA_FILE) ? INITIAL_DATA_FILE : null);
    if (targetFile) {
      const raw = fs.readFileSync(targetFile, 'utf-8');
      const parsed = JSON.parse(raw);
      if (!parsed.verifications) parsed.verifications = [];
      if (parsed.user && parsed.user.isEmailVerified === undefined) {
        parsed.user.isEmailVerified = false;
        parsed.user.emailVerifiedAt = null;
      }
      if (parsed.business && parsed.business.supportEmailVerified === undefined) {
        parsed.business.supportEmailVerified = false;
      }
      if (Array.isArray(parsed.conversations)) {
        for (const c of parsed.conversations) {
          if (!c.phoneNumber || c.phoneNumber === 'undefined' || c.phoneNumber === 'null') {
            c.phoneNumber = formatPhoneNumber(c.rawPhone || c.whatsappId) || 'Phone number unavailable';
          }
          if (!c.rawPhone && c.phoneNumber && c.phoneNumber !== 'Phone number unavailable') {
            c.rawPhone = normalizeRawPhone(c.phoneNumber);
          }
          if (!c.whatsappId) {
            c.whatsappId = c.rawPhone || normalizeRawPhone(c.phoneNumber) || '';
          }
        }
      }
      return parsed;
    }
  } catch (err) {
    console.error('Error reading database file:', err);
  }
  return {
    business: {
      id: 'b101-0001',
      name: 'Apex Academy & Wellness',
      industry: 'Education & Local Services',
      supportEmail: 'hello@apexacademy.com',
      supportEmailVerified: false,
      supportPhone: '+1 (555) 234-5678',
      timezone: 'America/New_York (EST)',
      businessHours: 'Mon-Fri: 9:00 AM - 6:00 PM, Sat: 10:00 AM - 4:00 PM',
      currency: 'USD'
    },
    user: {
      id: 'u101-0001',
      email: 'owner@apexacademy.com',
      fullName: 'Elena Vance',
      role: 'owner',
      isEmailVerified: false,
      emailVerifiedAt: null
    },
    whatsapp: {
      status: 'not_connected',
      provider: 'meta_cloud_api',
      phoneNumber: '',
      phoneNumberId: '',
      wabaId: '',
      webhookVerified: false,
      lastConnectedAt: null,
      graphApiVersion: 'v21.0'
    },
    automation: {
      autoReplyEnabled: true,
      welcomeMessage: 'Hello! Thanks for reaching out to Apex Academy. How can we help you today?',
      followupDelayHours: 4,
      followupMessage: 'Hi! Just checking in to see if you had any questions or if you would like to book a free diagnostic trial session this Saturday?',
      confidenceThreshold: 0.75
    },
    knowledgeBase: [],
    conversations: [],
    team: [],
    verifications: []
  };
}

function writeDb(data) {
  try {
    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error writing to database:', err);
    return false;
  }
}

// AI response generator grounded in business knowledge base
function generateGroundedAiReply(userQuery, kbList, business) {
  if (!userQuery || typeof userQuery !== 'string') {
    return {
      replyText: "Hello! How can I assist you with our services today?",
      matchedKbTitle: null,
      confidence: 0.5
    };
  }

  const queryTokens = userQuery.toLowerCase().split(/\W+/).filter(Boolean);

  let bestMatch = null;
  let highestScore = 0;

  for (const item of kbList) {
    const textToMatch = `${item.title} ${item.content} ${item.category}`.toLowerCase();
    let score = 0;
    for (const token of queryTokens) {
      if (token.length > 2 && textToMatch.includes(token)) {
        score += 1;
      }
    }
    if (score > highestScore) {
      highestScore = score;
      bestMatch = item;
    }
  }

  const businessName = business?.name || 'our business';

  if (bestMatch && highestScore >= 1) {
    const confidence = Math.min(0.98, 0.7 + highestScore * 0.08);
    let reply = `Hello! Thanks for reaching out to ${businessName}. `;

    if (bestMatch.category === 'pricing_and_fees' || bestMatch.title.toLowerCase().includes('fee') || bestMatch.title.toLowerCase().includes('price')) {
      reply += `Regarding fees and pricing: ${bestMatch.content} Would you like me to send you the full details or arrange a quick call?`;
    } else if (bestMatch.category === 'faq' || bestMatch.title.toLowerCase().includes('timing') || bestMatch.title.toLowerCase().includes('schedule')) {
      reply += `Regarding our timings: ${bestMatch.content} Would you like me to reserve a slot for you?`;
    } else {
      reply += `${bestMatch.content} Please let us know if you'd like more details or wish to speak with our team!`;
    }

    return {
      replyText: reply,
      matchedKbTitle: bestMatch.title,
      category: bestMatch.categoryLabel || bestMatch.category,
      confidence: Math.round(confidence * 100) / 100
    };
  }

  return {
    replyText: `Hello! Thank you for messaging ${businessName}. We received your inquiry and our team is reviewing your question. We are open ${business?.businessHours || 'regular hours'}. Can we help clarify any specific services?`,
    matchedKbTitle: "General Business Profile",
    category: "General",
    confidence: 0.65
  };
}

// Helper to parse JSON body and preserve raw body for HMAC signature verification
function parseRequestBody(req) {
  if (req.body && typeof req.body === 'object') {
    if (!req.rawBody) {
      req.rawBody = JSON.stringify(req.body);
    }
    return Promise.resolve(req.body);
  }
  if (typeof req.body === 'string') {
    req.rawBody = req.body;
    try {
      return Promise.resolve(JSON.parse(req.body));
    } catch {
      return Promise.resolve({});
    }
  }
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
      if (body.length > 1e6) {
        req.connection?.destroy?.();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      req.rawBody = body;
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=UTF-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

// --- API HANDLER ---
export async function handleApiRequest(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const rawUrl = req.headers['x-forwarded-uri'] || req.headers['x-matched-path'] || req.url || '/';
  const parsedUrl = new URL(rawUrl, `http://${req.headers.host || 'localhost'}`);
  let pathname = decodeURIComponent(parsedUrl.pathname);

  const pathParam = (req.query && req.query.path) || parsedUrl.searchParams.get('path');
  if (pathParam && (pathname === '/api' || pathname === '/api/' || pathname === '/api/index' || pathname === '/api/index.js')) {
    const segments = Array.isArray(pathParam) ? pathParam.join('/') : pathParam;
    const cleanSeg = segments.replace(/^\/+/, '');
    pathname = cleanSeg.startsWith('webhook/') ? `/${cleanSeg}` : `/api/${cleanSeg}`;
  }

  if (pathname === '/api' || pathname === '/api/') {
    return sendJson(res, 200, {
      status: 'healthy',
      service: 'FlowPilot AI API',
      version: '2.0.0',
      timestamp: new Date().toISOString()
    });
  }

  const method = req.method;

  try {
      // ==========================================
      // WHATSAPP OFFICIAL CLOUD API WEBHOOKS
      // ==========================================

      // 1A. Webhook Verification Challenge (GET /webhook/whatsapp or /api/webhook/whatsapp)
      if ((pathname === '/webhook/whatsapp' || pathname === '/api/webhook/whatsapp') && (method === 'GET' || method === 'HEAD')) {
        const challengeResult = verifyWebhookChallenge(parsedUrl.searchParams);
        if (challengeResult.success) {
          console.log('[Meta Webhook] Successfully verified webhook subscription challenge.');
          res.writeHead(200, {
            'Content-Type': 'text/plain; charset=UTF-8',
            'Cache-Control': 'no-store'
          });
          res.end(challengeResult.challenge);
          return;
        } else {
          console.warn('[Meta Webhook] Verification failed:', challengeResult.message);
          res.writeHead(403, {
            'Content-Type': 'text/plain; charset=UTF-8',
            'Cache-Control': 'no-store'
          });
          res.end('Forbidden: ' + (challengeResult.message || 'Verification token mismatch'));
          return;
        }
      }

      // 1B. Webhook Event Receiver (POST /webhook/whatsapp or /api/webhook/whatsapp)
      if ((pathname === '/webhook/whatsapp' || pathname === '/api/webhook/whatsapp') && method === 'POST') {
        const payload = await parseRequestBody(req);
        const signatureHeader = req.headers['x-hub-signature-256'] || req.headers['x-hub-signature'];

        // Validate HMAC-SHA256 signature if app secret is set
        const sigValidation = validateWebhookSignature(req.rawBody, signatureHeader);
        if (!sigValidation.valid) {
          console.warn('[Meta Webhook] Signature verification failed:', sigValidation.error);
          return sendJson(res, 403, {
            success: false,
            error: sigValidation.error
          });
        }

        // Parse official Meta WhatsApp Cloud API payload
        const parsedEvent = parseIncomingWebhookPayload(payload);
        const db = readDb();

        const processResult = await handleWhatsAppWebhookEvent({
          parsedEvent,
          db,
          writeDb
        });

        // Always return immediate 200 OK to Meta to acknowledge delivery
        return sendJson(res, 200, {
          status: 'EVENT_RECEIVED',
          ...processResult
        });
      }

      // 1C. WhatsApp Cloud API Config & Diagnostics (GET /api/whatsapp/config)
      if (pathname === '/api/whatsapp/config' && (method === 'GET' || method === 'HEAD')) {
        const config = getMetaConfig();
        const db = readDb();
        return sendJson(res, 200, {
          hasAccessToken: !!config.accessToken,
          accessTokenPrefix: config.accessToken ? (config.accessToken.substring(0, 7) + '...') : null,
          phoneNumberId: config.phoneNumberId || db.whatsapp.phoneNumberId || null,
          wabaId: config.wabaId || db.whatsapp.wabaId || null,
          hasAppSecret: !!config.appSecret,
          verifyTokenConfigured: !!config.verifyToken,
          apiVersion: config.apiVersion,
          connectionStatus: db.whatsapp.status
        });
      }

      // 1C2. Safe Comprehensive Diagnostics for Dashboard (GET /api/diagnostics)
      if (pathname === '/api/diagnostics' && (method === 'GET' || method === 'HEAD')) {
        const config = getMetaConfig();
        const db = readDb();

        const recommendations = [];
        if (!config.accessToken) {
          recommendations.push('Copy Temporary Access Token from Meta Developer Console (WhatsApp → API Setup) into .env as META_ACCESS_TOKEN');
        }
        if (!config.phoneNumberId && !db.whatsapp.phoneNumberId) {
          recommendations.push('Copy Phone number ID from Meta Developer Console (WhatsApp → API Setup) into .env as META_PHONE_NUMBER_ID');
        }
        if (!diagnosticState.lastWebhookReceivedAt) {
          recommendations.push('No incoming webhooks received from Meta yet. In Meta console (WhatsApp → Configuration), verify Callback URL and click "Subscribe" on the "messages" field.');
        }

        return sendJson(res, 200, {
          status: 'ok',
          timestamp: new Date().toISOString(),
          backend: {
            status: 'running',
            port: PORT,
            nodeVersion: process.version,
            uptimeSeconds: Math.floor(process.uptime())
          },
          whatsapp: {
            connectionStatus: db.whatsapp?.status || 'not_connected',
            phoneNumber: db.whatsapp?.phoneNumber || null,
            phoneNumberId: config.phoneNumberId || db.whatsapp?.phoneNumberId || null,
            wabaId: config.wabaId || db.whatsapp?.wabaId || null,
            apiVersion: config.apiVersion,
            hasAccessToken: !!config.accessToken,
            hasAppSecret: !!config.appSecret,
            verifyTokenConfigured: !!config.verifyToken,
            webhookVerified: !!db.whatsapp?.webhookVerified
          },
          ai: {
            provider: process.env.OPENROUTER_API_KEY ? 'OpenRouter' : 'Local Grounded Rules Engine',
            model: process.env.OPENROUTER_MODEL || 'openai/gpt-4o',
            hasApiKey: !!process.env.OPENROUTER_API_KEY,
            knowledgeBaseCount: (db.knowledgeBase || []).length,
            autoReplyEnabled: db.automation?.autoReplyEnabled !== false,
            confidenceThreshold: db.automation?.confidenceThreshold || 0.70
          },
          telemetry: {
            lastWebhookReceivedAt: diagnosticState.lastWebhookReceivedAt,
            lastIncomingMessage: diagnosticState.lastIncomingMessage,
            lastAiResult: diagnosticState.lastAiResult,
            lastOutboundMessage: diagnosticState.lastOutboundMessage,
            totalInboundProcessed: diagnosticState.totalInboundProcessed,
            totalOutboundDispatched: diagnosticState.totalOutboundDispatched,
            recentLogs: diagnosticState.recentLogs.slice(0, 15)
          },
          recommendations
        });
      }

      // 1D. WhatsApp Test Send (POST /api/whatsapp/test-send)
      if (pathname === '/api/whatsapp/test-send' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const targetPhone = payload.to || payload.phoneNumber;
        const messageText = payload.text || 'Hello! This is a test message from FlowPilot AI via official WhatsApp Cloud API.';

        if (!targetPhone) {
          return sendJson(res, 400, {
            success: false,
            message: 'Recipient phone number ("to") is required.'
          });
        }

        const result = await sendWhatsAppMessage({
          to: targetPhone,
          text: messageText
        });

        return sendJson(res, result.success ? 200 : 400, result);
      }

      // 1. Health & status check
      if (pathname === '/api/health' || pathname === '/api/status') {
        return sendJson(res, 200, {
          status: 'healthy',
          service: 'FlowPilot AI API',
          version: '2.0.0',
          database: 'persistent-json',
          timestamp: new Date().toISOString()
        });
      }

      // 2. Full data sync
      if (pathname === '/api/data' && (method === 'GET' || method === 'HEAD')) {
        const db = readDb();
        return sendJson(res, 200, db);
      }

      // 3. Auth routes
      if (pathname === '/api/auth/signin' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const email = (payload.email || '').trim().toLowerCase();
        if (!email || !email.includes('@')) {
          return sendJson(res, 400, { success: false, message: 'Please provide a valid email address.' });
        }
        const db = readDb();
        db.user.email = email;
        writeDb(db);
        return sendJson(res, 200, {
          success: true,
          message: 'Signed in successfully.',
          user: db.user
        });
      }

      if (pathname === '/api/auth/signup' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const email = (payload.email || '').trim().toLowerCase();
        const fullName = (payload.fullName || payload.name || '').trim();
        if (!email || !email.includes('@') || !fullName) {
          return sendJson(res, 400, { success: false, message: 'Please provide both your name and a valid email.' });
        }
        const db = readDb();
        db.user.email = email;
        db.user.fullName = fullName;
        writeDb(db);
        return sendJson(res, 200, {
          success: true,
          message: 'Account created successfully.',
          user: db.user
        });
      }

      if (pathname === '/api/auth/signout' && method === 'POST') {
        return sendJson(res, 200, { success: true, message: 'Signed out.' });
      }

      // ==========================================
      // 3B. RESEND EMAIL VERIFICATION SYSTEM ROUTES
      // ==========================================
      if (pathname === '/api/verify/send-code' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const email = payload.email;
        const purpose = payload.purpose || 'account_verification';
        const metadata = payload.metadata || {};
        const db = readDb();

        const result = await requestVerification({ email, purpose, metadata, db });
        if (result.success) {
          writeDb(db);
        }
        return sendJson(res, result.statusCode || (result.success ? 200 : 400), result);
      }

      if (pathname === '/api/verify/check-code' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const email = payload.email;
        const code = payload.code;
        const purpose = payload.purpose;
        const db = readDb();

        const result = checkVerificationCode({ email, code, purpose, db });
        if (result.success) {
          writeDb(db);
        }
        return sendJson(res, result.statusCode || (result.success ? 200 : 400), {
          ...result,
          user: db.user
        });
      }

      if (pathname === '/api/verify/status' && (method === 'GET' || method === 'HEAD')) {
        const email = parsedUrl.searchParams.get('email') || '';
        const db = readDb();
        const status = getVerificationStatus(email, db);
        return sendJson(res, 200, { success: true, status });
      }

      if (pathname === '/api/verify/history' && (method === 'GET' || method === 'HEAD')) {
        const limit = parseInt(parsedUrl.searchParams.get('limit') || '20', 10);
        const db = readDb();
        const history = getVerificationHistory(db, limit);
        return sendJson(res, 200, { success: true, history });
      }

      if (pathname === '/api/verify/test' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const targetEmail = payload.email || 'delivered@resend.dev';
        const purpose = payload.purpose || 'test_verification';
        const db = readDb();

        const result = await requestVerification({
          email: targetEmail,
          purpose,
          metadata: {
            triggeredBy: 'verification_tester',
            timestamp: new Date().toISOString()
          },
          db
        });
        if (result.success) {
          writeDb(db);
        }
        return sendJson(res, result.statusCode || 200, result);
      }

      // 4. Knowledge Base CRUD
      if (pathname === '/api/kb' && (method === 'GET' || method === 'HEAD')) {
        const db = readDb();
        return sendJson(res, 200, { items: db.knowledgeBase || [] });
      }

      if (pathname === '/api/kb' && method === 'POST') {
        const payload = await parseRequestBody(req);
        if (!payload.title || !payload.content) {
          return sendJson(res, 400, { success: false, message: 'Title and content are required.' });
        }
        const db = readDb();
        const categoryMap = {
          faq: 'FAQ',
          services: 'Product / Service',
          pricing_and_fees: 'Pricing & Hours'
        };
        const newItem = {
          id: 'kb-' + Date.now(),
          category: payload.category || 'faq',
          categoryLabel: categoryMap[payload.category] || 'FAQ',
          title: payload.title.trim(),
          content: payload.content.trim(),
          updatedAt: new Date().toISOString()
        };
        db.knowledgeBase.unshift(newItem);
        writeDb(db);
        return sendJson(res, 201, { success: true, item: newItem });
      }

      if (pathname.startsWith('/api/kb/') && method === 'PUT') {
        const id = pathname.replace('/api/kb/', '');
        const payload = await parseRequestBody(req);
        const db = readDb();
        const index = db.knowledgeBase.findIndex(item => item.id === id);
        if (index === -1) {
          return sendJson(res, 404, { success: false, message: 'Knowledge entry not found.' });
        }
        const categoryMap = {
          faq: 'FAQ',
          services: 'Product / Service',
          pricing_and_fees: 'Pricing & Hours'
        };
        if (payload.title) db.knowledgeBase[index].title = payload.title.trim();
        if (payload.content) db.knowledgeBase[index].content = payload.content.trim();
        if (payload.category) {
          db.knowledgeBase[index].category = payload.category;
          db.knowledgeBase[index].categoryLabel = categoryMap[payload.category] || 'FAQ';
        }
        db.knowledgeBase[index].updatedAt = new Date().toISOString();
        writeDb(db);
        return sendJson(res, 200, { success: true, item: db.knowledgeBase[index] });
      }

      if (pathname.startsWith('/api/kb/') && method === 'DELETE') {
        const id = pathname.replace('/api/kb/', '');
        const db = readDb();
        const beforeLen = db.knowledgeBase.length;
        db.knowledgeBase = db.knowledgeBase.filter(item => item.id !== id);
        if (db.knowledgeBase.length === beforeLen) {
          return sendJson(res, 404, { success: false, message: 'Knowledge entry not found.' });
        }
        writeDb(db);
        return sendJson(res, 200, { success: true, message: 'Entry removed successfully.' });
      }

      // 5. Conversations & Messages & Handover
      if (pathname === '/api/conversations' && (method === 'GET' || method === 'HEAD')) {
        const db = readDb();
        const normalizedConvs = (db.conversations || []).map(c => ({
          ...c,
          phoneNumber: formatPhoneNumber(c.phoneNumber || c.rawPhone || c.whatsappId) || 'Phone number unavailable',
          rawPhone: normalizeRawPhone(c.rawPhone || c.phoneNumber || c.whatsappId) || null,
          whatsappId: c.whatsappId || normalizeRawPhone(c.rawPhone || c.phoneNumber) || null
        }));
        return sendJson(res, 200, { conversations: normalizedConvs });
      }

      if (pathname.match(/^\/api\/conversations\/[^/]+$/) && (method === 'GET' || method === 'HEAD') && !pathname.endsWith('/reply') && !pathname.endsWith('/handover') && !pathname.endsWith('/status')) {
        const id = pathname.replace('/api/conversations/', '');
        const db = readDb();
        const conv = (db.conversations || []).find(c => c.id === id);
        if (!conv) {
          return sendJson(res, 404, { success: false, message: 'Conversation not found.' });
        }
        const normalized = {
          ...conv,
          phoneNumber: formatPhoneNumber(conv.phoneNumber || conv.rawPhone || conv.whatsappId) || 'Phone number unavailable',
          rawPhone: normalizeRawPhone(conv.rawPhone || conv.phoneNumber || conv.whatsappId) || null,
          whatsappId: conv.whatsappId || normalizeRawPhone(conv.rawPhone || conv.phoneNumber) || null
        };
        return sendJson(res, 200, { success: true, conversation: normalized });
      }

      if (pathname.match(/^\/api\/conversations\/[^/]+\/reply$/) && method === 'POST') {
        const id = pathname.split('/')[3];
        const payload = await parseRequestBody(req);
        const db = readDb();
        const conv = db.conversations.find(c => c.id === id);
        if (!conv) {
          return sendJson(res, 404, { success: false, message: 'Conversation not found.' });
        }
        if (!payload.text || !payload.text.trim()) {
          return sendJson(res, 400, { success: false, message: 'Reply text cannot be empty.' });
        }

        const sender = payload.sender || 'human';
        let waResult = null;
        let deliveryStatus = 'delivered';

        // If human is sending a reply to a WhatsApp customer, dispatch via official Cloud API
        if (sender === 'human' && conv.phoneNumber) {
          const config = getMetaConfig();
          if (config.accessToken && config.phoneNumberId) {
            waResult = await sendWhatsAppMessage({
              to: conv.phoneNumber,
              text: payload.text.trim()
            });
            deliveryStatus = waResult.success ? 'sent' : 'failed';
          }
        }

        const newMsg = {
          id: waResult?.messageId || ('msg-' + Date.now()),
          sender,
          text: payload.text.trim(),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          deliveryStatus
        };

        conv.messages.push(newMsg);
        conv.lastMessagePreview = newMsg.text;
        conv.lastMessageTime = newMsg.timestamp;

        // If staff replied, mark needsAttention as false
        if (sender === 'human') {
          conv.needsAttention = false;
        }

        // If customer sent message and auto reply is on and not handed over to human:
        let aiMsg = null;
        if (sender === 'customer' && db.automation.autoReplyEnabled && !conv.isHumanAssigned) {
          const aiGrounded = generateGroundedAiReply(newMsg.text, db.knowledgeBase, db.business);
          aiMsg = {
            id: 'msg-' + (Date.now() + 1),
            sender: 'ai',
            text: aiGrounded.replyText,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            deliveryStatus: 'delivered',
            groundedIn: aiGrounded.matchedKbTitle
          };
          conv.messages.push(aiMsg);
          conv.lastMessagePreview = aiMsg.text;
          conv.lastMessageTime = aiMsg.timestamp;
        }

        writeDb(db);
        return sendJson(res, 200, { success: true, conversation: conv, addedMessage: newMsg, aiMessage: aiMsg });
      }

      if (pathname.match(/^\/api\/conversations\/[^/]+\/handover$/) && (method === 'PATCH' || method === 'POST')) {
        const id = pathname.split('/')[3];
        const payload = await parseRequestBody(req);
        const db = readDb();
        const conv = db.conversations.find(c => c.id === id);
        if (!conv) {
          return sendJson(res, 404, { success: false, message: 'Conversation not found.' });
        }

        const assignToHuman = payload.isHumanAssigned !== undefined ? payload.isHumanAssigned : !conv.isHumanAssigned;
        conv.isHumanAssigned = assignToHuman;
        conv.assignedTo = assignToHuman ? (payload.assignedTo || 'Admissions Desk') : 'AI Assistant';

        writeDb(db);
        return sendJson(res, 200, {
          success: true,
          message: assignToHuman ? 'Handed over to human agent.' : 'Returned to AI automation.',
          conversation: conv
        });
      }

      if (pathname.match(/^\/api\/conversations\/[^/]+\/status$/) && (method === 'PATCH' || method === 'POST')) {
        const id = pathname.split('/')[3];
        const payload = await parseRequestBody(req);
        const db = readDb();
        const conv = db.conversations.find(c => c.id === id);
        if (!conv) {
          return sendJson(res, 404, { success: false, message: 'Conversation not found.' });
        }
        if (payload.status) {
          conv.status = payload.status;
          if (payload.status === 'converted' || payload.status === 'follow_up') {
            conv.needsAttention = false;
          }
        }
        writeDb(db);
        return sendJson(res, 200, { success: true, conversation: conv });
      }

      // 6. Automation Settings & Grounded Preview
      if (pathname === '/api/automation' && (method === 'GET' || method === 'HEAD')) {
        const db = readDb();
        return sendJson(res, 200, { automation: db.automation });
      }

      if (pathname === '/api/automation' && (method === 'PUT' || method === 'POST')) {
        const payload = await parseRequestBody(req);
        const db = readDb();
        if (typeof payload.autoReplyEnabled === 'boolean') {
          db.automation.autoReplyEnabled = payload.autoReplyEnabled;
        }
        if (payload.welcomeMessage !== undefined) {
          db.automation.welcomeMessage = payload.welcomeMessage;
        }
        if (payload.followupDelayHours !== undefined) {
          db.automation.followupDelayHours = Number(payload.followupDelayHours) || 4;
        }
        if (payload.followupMessage !== undefined) {
          db.automation.followupMessage = payload.followupMessage;
        }
        writeDb(db);
        return sendJson(res, 200, { success: true, automation: db.automation });
      }

      if (pathname === '/api/automation/preview' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const userQuery = payload.query || payload.question || '';
        const db = readDb();
        const preview = generateGroundedAiReply(userQuery, db.knowledgeBase, db.business);
        return sendJson(res, 200, {
          success: true,
          query: userQuery,
          preview
        });
      }

      // 7. Business Settings & Team
      if (pathname === '/api/settings' && (method === 'GET' || method === 'HEAD')) {
        const db = readDb();
        return sendJson(res, 200, { business: db.business, team: db.team, whatsapp: db.whatsapp });
      }

      if (pathname === '/api/settings' && (method === 'PUT' || method === 'POST')) {
        const payload = await parseRequestBody(req);
        const db = readDb();
        if (payload.name) db.business.name = payload.name.trim();
        if (payload.industry) db.business.industry = payload.industry.trim();
        if (payload.supportEmail) db.business.supportEmail = payload.supportEmail.trim();
        if (payload.supportPhone) db.business.supportPhone = payload.supportPhone.trim();
        if (payload.businessHours) db.business.businessHours = payload.businessHours.trim();
        if (payload.timezone) db.business.timezone = payload.timezone.trim();
        writeDb(db);
        return sendJson(res, 200, { success: true, business: db.business });
      }

      if (pathname === '/api/team' && method === 'POST') {
        const payload = await parseRequestBody(req);
        if (!payload.email || !payload.email.includes('@') || !payload.name) {
          return sendJson(res, 400, { success: false, message: 'Name and valid email are required.' });
        }
        const db = readDb();
        const newMember = {
          id: 'tm-' + Date.now(),
          name: payload.name.trim(),
          email: payload.email.trim(),
          role: payload.role || 'Agent',
          status: 'Active'
        };
        db.team.push(newMember);
        writeDb(db);
        return sendJson(res, 201, { success: true, teamMember: newMember, team: db.team });
      }

      // 8. Official WhatsApp Integration Status & Connect
      if (pathname === '/api/whatsapp/status' && (method === 'GET' || method === 'HEAD')) {
        const db = readDb();
        return sendJson(res, 200, { whatsapp: db.whatsapp });
      }

      if (pathname === '/api/whatsapp/connect' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const db = readDb();
        const isSandbox = !!payload.isSandbox;
        const phoneNumber = isSandbox ? '+1 (555) 019-2830' : (payload.phoneNumber || '+1 (555) 019-2830');

        db.whatsapp = {
          status: 'connected',
          provider: 'meta_cloud_api',
          phoneNumber: phoneNumber,
          phoneNumberId: isSandbox ? '109845729184' : (payload.phoneNumberId || '109845729184'),
          wabaId: isSandbox ? 'waba_992147102' : (payload.wabaId || 'waba_992147102'),
          webhookVerified: true,
          isSandbox: isSandbox,
          lastConnectedAt: new Date().toISOString(),
          graphApiVersion: 'v21.0'
        };
        writeDb(db);
        return sendJson(res, 200, {
          success: true,
          message: isSandbox ? 'Virtual WhatsApp Sandbox connected.' : 'Official Meta WhatsApp Business account connected.',
          whatsapp: db.whatsapp
        });
      }

      if (pathname === '/api/whatsapp/disconnect' && method === 'POST') {
        const db = readDb();
        db.whatsapp = {
          status: 'not_connected',
          provider: 'meta_cloud_api',
          phoneNumber: '',
          phoneNumberId: '',
          wabaId: '',
          webhookVerified: false,
          isSandbox: false,
          lastConnectedAt: null,
          graphApiVersion: 'v21.0'
        };
        writeDb(db);
        return sendJson(res, 200, {
          success: true,
          message: 'WhatsApp account disconnected.',
          whatsapp: db.whatsapp
        });
      }

      return sendJson(res, 404, { success: false, message: 'API route not found' });
    } catch (apiErr) {
      console.error('API Error:', apiErr);
      return sendJson(res, 500, { success: false, message: 'Internal Server Error', error: apiErr.message });
    }
}

// --- HTTP SERVER ---
export const server = http.createServer(async (req, res) => {
  const rawUrl = req.headers['x-forwarded-uri'] || req.headers['x-matched-path'] || req.url || '/';
  const parsedUrl = new URL(rawUrl, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(parsedUrl.pathname);

  if (pathname.startsWith('/api/') || pathname === '/api' || pathname.startsWith('/webhook/') || pathname === '/webhook') {
    return handleApiRequest(req, res);
  }

  // ==========================================
  // STATIC ASSET SERVING
  // ==========================================
  let reqPath = pathname === '/' || pathname === '' ? '/index.html' : pathname;

  // Prefer root file first, then dist file, then root index.html
  const rootTarget = path.resolve(__dirname, '.' + reqPath);
  const distTarget = path.resolve(__dirname, 'dist', '.' + reqPath);

  let targetPath;
  if (fs.existsSync(rootTarget) && fs.statSync(rootTarget).isFile()) {
    targetPath = rootTarget;
  } else if (fs.existsSync(distTarget) && fs.statSync(distTarget).isFile()) {
    targetPath = distTarget;
  } else {
    // SPA Fallback to root index.html
    targetPath = path.resolve(__dirname, 'index.html');
  }

  // Security check: prevent directory traversal
  if (!targetPath.startsWith(__dirname)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('403 Forbidden');
    return;
  }

  const ext = path.extname(targetPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(targetPath, (err, content) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end(`500 Server Error: ${err.message}`);
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    });
    res.end(content);
  });
});

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isDirectRun) {
  server.listen(PORT, HOST, () => {
    const networkInterfaces = os.networkInterfaces();
    const addresses = [];

    for (const name of Object.keys(networkInterfaces)) {
      for (const net of networkInterfaces[name] || []) {
        if (net.family === 'IPv4') {
          addresses.push({
            name,
            address: net.address,
          });
        }
      }
    }

    console.log('\n======================================================');
    console.log('🚀 FlowPilot AI Web Server (Redesigned Minimal SaaS) is RUNNING');
    console.log('======================================================');
    console.log(`Port: ${PORT} | Host: ${HOST} (Bound to 0.0.0.0)\n`);
    console.log('Access URLs:');
    console.log(`  ➜ Local:      http://localhost:${PORT}/`);
    addresses.forEach((item) => {
      if (item.address !== '127.0.0.1') {
        console.log(`  ➜ Network:    http://${item.address}:${PORT}/  (${item.name})`);
      }
    });
    console.log(`  ➜ Direct IP:  http://130.210.21.47:${PORT}/`);
    console.log('======================================================\n');
  });
}

export default server;
