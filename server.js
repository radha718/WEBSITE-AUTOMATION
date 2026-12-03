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
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import {
  verifyWebhookChallenge,
  validateWebhookSignature,
  parseIncomingWebhookPayload,
  handleWhatsAppWebhookEvent,
  sendWhatsAppMessage,
  sendUnifiedWhatsAppMessage,
  verifyMetaApiCredentials,
  getMetaConfig,
  diagnosticState,
  formatPhoneNumber,
  normalizeRawPhone
} from './whatsappService.js';
import {
  configureLinkedDeviceHooks,
  startLinkedDeviceSession,
  getLinkedDeviceStatus,
  requestLinkedDevicePairingCode,
  disconnectLinkedDevice,
  sendLinkedDeviceMessage,
  autoRestoreLinkedDeviceSession,
  getLinkedDeviceSettings,
  updateLinkedDeviceSettings,
  getLinkedDeviceChatSummaries,
  linkedDeviceState
} from './linkedDeviceService.js';
import { generateGroundedAiResponse, generateMarketingAiContent, getOpenRouterConfig, sanitizeModelOutput } from './aiService.js';
import {
  getDatabase,
  sqlGetFullData,
  sqlUpsertUser,
  sqlUpdateBusinessSettings,
  sqlGetKnowledgeBase,
  sqlCreateKnowledgeItem,
  sqlUpdateKnowledgeItem,
  sqlDeleteKnowledgeItem,
  sqlBulkCreateKnowledgeItems,
  sqlUpdateAutomation,
  sqlUpdateWhatsAppConnection,
  sqlAddTeamMember,
  sqlUpsertConversation,
  sqlAddMessageToConversation,
  sqlUpdateConversationHandover,
  sqlUpdateConversationStatus,
  sqlPurgeMatchingConversations,
  sqlWipeAccountData,
  sqlInsertDeletionRequest,
  sqlGetDeletionRequest,
  sqlSyncExportToJson,
  saveFullDb,
  sqlGetMarketingCustomers,
  sqlAddMarketingCustomer,
  sqlUpdateMarketingCustomer,
  sqlDeleteMarketingCustomer,
  sqlImportMarketingCustomers,
  sqlOptOutCustomer,
  sqlGetMarketingCampaigns,
  sqlCreateMarketingCampaign,
  sqlUpdateMarketingCampaign,
  sqlDeleteMarketingCampaign,
  sqlRecordMarketingMessageStatus,
  sqlGetMarketingTemplates,
  sqlGetMarketingOverviewStats,
  sqlConnectWhatsAppAccount,
  sqlDisconnectWhatsAppAccount,
  sqlGetWhatsAppDeviceStatus,
  sqlConnectMetaOnboarding,
  sqlConnectLinkedDeviceOnboarding,
  sqlLinkWhatsAppSharing,
  sqlSkipOnboarding,
  sqlDisconnectWhatsAppConnection,
  sqlGetOnboardingState,
  sqlSwitchWhatsAppConnectionMode
} from './database/db.js';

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

// --- DATA ACCESS LAYER (POWERED BY FIREBASE CLOUD FIRESTORE) ---
async function readDb(userEmailOrId = null) {
  try {
    return await sqlGetFullData(userEmailOrId);
  } catch (err) {
    console.error('Error reading from database:', err);
    try {
      if (fs.existsSync(INITIAL_DATA_FILE)) {
        return JSON.parse(fs.readFileSync(INITIAL_DATA_FILE, 'utf-8'));
      }
    } catch (fallbackErr) {}
  }
  return {
    business: { id: 'b101-0001', name: '', description: '', industry: '', supportEmail: '', supportEmailVerified: false, supportPhone: '', address: '', timezone: 'UTC', businessHours: '', currency: 'USD' },
    user: { id: 'u101-0001', email: '', fullName: '', role: 'owner', isEmailVerified: false, emailVerifiedAt: null },
    whatsapp: { status: 'connected', provider: 'meta_cloud_api', phoneNumber: '+1 555-640-4830', phoneNumberId: '1397511970116821', wabaId: '28339641399044322', webhookVerified: true, lastConnectedAt: new Date().toISOString(), graphApiVersion: 'v21.0' },
    automation: { autoReplyEnabled: true, welcomeMessage: 'Hello! Thank you for contacting us. How can we help you today?', followupDelayHours: 4, followupMessage: 'Hi! Just following up to see if you have any questions or if we can help you with anything.', confidenceThreshold: 0.75 },
    knowledgeBase: [],
    conversations: [],
    team: [],
    dataDeletionRequests: []
  };
}

async function writeDb(data) {
  try {
    await saveFullDb(data);
    return true;
  } catch (err) {
    console.error('Error writing database:', err);
    return false;
  }
}

// Hook up Linked Device session with persistent storage
configureLinkedDeviceHooks({ readDb, writeDb });

// Helper to detect Hindi query
function isHindiText(text) {
  if (!text) return false;
  return /[ऀ-ॿ]/.test(text) || /\b(namaste|pranam|kya|hai|kitna|samay|pata|kaise|batao|dhanyavad)\b/i.test(text);
}

// AI response generator grounded in business knowledge base
function generateGroundedAiReply(userQuery, kbList, business) {
  const isHi = isHindiText(userQuery);

  if (!userQuery || typeof userQuery !== 'string') {
    return {
      replyText: isHi
        ? "नमस्ते! हम आपकी क्या सहायता कर सकते हैं?"
        : "Hello! How can we assist you today?",
      matchedKbTitle: null,
      confidence: 0.5
    };
  }

  const queryTokens = userQuery.toLowerCase().split(/\W+/).filter(Boolean);

  let bestMatch = null;
  let highestScore = 0;

  for (const item of (kbList || [])) {
    const textToMatch = `${item.title || ''} ${item.content || ''} ${item.category || ''} ${item.categoryLabel || ''}`.toLowerCase();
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

  const businessName = business?.name && business.name.trim() ? business.name.trim() : '';

  // 1. If an approved Knowledge Base entry matched with confidence
  if (bestMatch && highestScore >= 1) {
    const confidence = Math.min(0.98, 0.7 + highestScore * 0.08);
    const greeting = businessName
      ? (isHi ? `नमस्ते! ${businessName} से संपर्क करने के लिए धन्यवाद। ` : `Hello! Thanks for reaching out to ${businessName}. `)
      : (isHi ? `नमस्ते! संपर्क करने के लिए धन्यवाद। ` : `Hello! Thanks for reaching out. `);

    return {
      replyText: `${greeting}${bestMatch.content}`,
      matchedKbTitle: bestMatch.title,
      category: bestMatch.categoryLabel || bestMatch.category,
      confidence: Math.round(confidence * 100) / 100
    };
  }

  // 2. If knowledge base is completely empty or not configured yet
  if (!kbList || kbList.length === 0) {
    const greeting = businessName
      ? (isHi ? `नमस्ते! ${businessName} से संपर्क करने के लिए धन्यवाद। ` : `Hello! Thank you for reaching out to ${businessName}. `)
      : (isHi ? `नमस्ते! संपर्क करने के लिए धन्यवाद। ` : `Hello! Thank you for reaching out. `);

    return {
      replyText: isHi
        ? `${greeting}हमारी व्यावसायिक जानकारी वर्तमान में अपडेट की जा रही है। कृपया कुछ समय बाद पुनः प्रयास करें या बताएं कि हम आपकी किस प्रकार सहायता कर सकते हैं।`
        : `${greeting}Our business information is currently being updated. Please check back shortly or let us know how we can assist you.`,
      matchedKbTitle: null,
      category: "General",
      confidence: 0.7
    };
  }

  // 3. Knowledge base exists, but no verified article matched the query
  const greeting = businessName
    ? (isHi ? `नमस्ते! ${businessName} से संपर्क करने के लिए धन्यवाद। ` : `Hello! Thanks for reaching out to ${businessName}. `)
    : (isHi ? `नमस्ते! संपर्क करने के लिए धन्यवाद। ` : `Hello! Thanks for reaching out. `);

  return {
    replyText: isHi
      ? `${greeting}यह विशिष्ट जानकारी अभी हमारे ज्ञान आधार में उपलब्ध नहीं है। हमारी टीम जल्द ही आपसे संपर्क करेगी।`
      : `${greeting}That specific information has not yet been provided in our knowledge base. Our team will get back to you shortly.`,
    matchedKbTitle: null,
    category: "General",
    confidence: 0.65
  };
}

// Helper to parse and validate Meta's signed_request for User Data Deletion Callback
function parseMetaSignedRequest(signedRequest, appSecret) {
  if (!signedRequest || typeof signedRequest !== 'string') {
    return { valid: false, error: 'signed_request is missing or not a string' };
  }
  const parts = signedRequest.split('.', 2);
  if (parts.length !== 2) {
    return { valid: false, error: 'Invalid signed_request format. Expected <signature>.<payload>' };
  }

  const [encodedSig, encodedPayload] = parts;

  let sigBuffer;
  let payloadData;

  try {
    const normalizedSig = encodedSig.replace(/-/g, '+').replace(/_/g, '/');
    sigBuffer = Buffer.from(normalizedSig, 'base64');
  } catch (e) {
    return { valid: false, error: 'Failed to decode base64 signature: ' + e.message };
  }

  try {
    const normalizedPayload = encodedPayload.replace(/-/g, '+').replace(/_/g, '/');
    const payloadJson = Buffer.from(normalizedPayload, 'base64').toString('utf-8');
    payloadData = JSON.parse(payloadJson);
  } catch (e) {
    return { valid: false, error: 'Failed to decode or parse signed_request payload: ' + e.message };
  }

  if (!payloadData || typeof payloadData !== 'object') {
    return { valid: false, error: 'Malformed JSON payload inside signed_request' };
  }

  if (payloadData.algorithm && payloadData.algorithm.toUpperCase() !== 'HMAC-SHA256') {
    return { valid: false, error: `Unsupported algorithm: ${payloadData.algorithm}. Expected HMAC-SHA256` };
  }

  // Validate HMAC signature with app secret if configured
  if (appSecret) {
    try {
      const expectedSigBuffer = crypto.createHmac('sha256', appSecret).update(encodedPayload).digest();
      if (sigBuffer.length !== expectedSigBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedSigBuffer)) {
        return { valid: false, error: 'HMAC-SHA256 signature verification failed against configured META_APP_SECRET' };
      }
    } catch (sigErr) {
      return { valid: false, error: 'Signature verification error: ' + sigErr.message };
    }
  }

  return {
    valid: true,
    data: payloadData,
    userId: payloadData.user_id || payloadData.userId || 'meta_user_' + Date.now()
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

const isServerlessEnvironment = !!(
  process.env.VERCEL ||
  process.env.AWS_LAMBDA_FUNCTION_NAME ||
  process.env.LAMBDA_TASK_ROOT ||
  process.env.SERVERLESS
);

const PERSISTENT_BACKEND_URL = (
  process.env.PERSISTENT_BACKEND_URL ||
  'http://130.210.21.47:3000'
).replace(/\/+$/, '');

async function getRawRequestBody(req) {
  if (req.rawBody) return req.rawBody;
  if (req.body) {
    return typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
  }
  await parseRequestBody(req);
  return req.rawBody || '';
}

async function proxyToPersistentBackend(req, res, targetPath, searchParams = '') {
  const targetUrl = `${PERSISTENT_BACKEND_URL}${targetPath}${searchParams ? `?${searchParams}` : ''}`;
  
  const headers = {};
  for (const [key, val] of Object.entries(req.headers || {})) {
    if (key.toLowerCase() !== 'host' && key.toLowerCase() !== 'connection' && key.toLowerCase() !== 'content-length') {
      headers[key] = val;
    }
  }
  headers['x-forwarded-for'] = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '';
  headers['x-flowpilot-proxy'] = 'vercel-serverless';

  const fetchOptions = {
    method: req.method,
    headers,
    signal: AbortSignal.timeout(15000)
  };

  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const rawBody = await getRawRequestBody(req);
    if (rawBody) {
      fetchOptions.body = rawBody;
      headers['content-type'] = headers['content-type'] || 'application/json';
    }
  }

  try {
    const backendRes = await fetch(targetUrl, fetchOptions);
    const contentType = backendRes.headers.get('content-type') || 'application/json';
    const textData = await backendRes.text();
    
    res.writeHead(backendRes.status, {
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store'
    });
    res.end(textData);
  } catch (proxyErr) {
    console.error(`[Serverless Proxy Error] Failed to reach persistent backend (${targetUrl}):`, proxyErr.message);
    return sendJson(res, 503, {
      success: false,
      error: `WhatsApp connection service is temporarily unreachable: ${proxyErr.message}`,
      status: 'disconnected',
      isConnected: false,
      isQrReady: false,
      persistentBackendUrl: PERSISTENT_BACKEND_URL
    });
  }
}

// --- API HANDLER ---
export async function handleApiRequest(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Flowpilot-Sandbox');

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

  const shouldProxyToBackend = isServerlessEnvironment && process.env.IS_PERSISTENT_SERVER !== 'true';

  // Proxy Baileys persistent socket API routes from serverless (Vercel) to persistent Node.js backend
  if (shouldProxyToBackend && (pathname.startsWith('/api/whatsapp/device/') || pathname.startsWith('/api/whatsapp/linked-device/'))) {
    return proxyToPersistentBackend(req, res, pathname, parsedUrl.searchParams?.toString() || '');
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
      // Retired test-account sessions must never fall through to customer APIs.
      if ((req.headers.cookie || '').split(';').some(part => part.trim().startsWith('flowpilot_sandbox=')) || req.headers['x-flowpilot-sandbox'] === '1') {
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Set-Cookie', 'flowpilot_sandbox=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');
        if (pathname === '/api/auth/signout' && method === 'POST') {
          return sendJson(res, 200, { success: true });
        }
        return sendJson(res, 410, { success: false, message: 'The test account has been permanently removed. Sign in with your email.' });
      }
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
        const db = await readDb();

        const processResult = await handleWhatsAppWebhookEvent({
          parsedEvent,
          db,
          writeDb
        });

        // Campaign records retain an exact per-recipient provider message ID.
        // Mirror only actual WhatsApp webhook outcomes into their counters.
        for (const status of parsedEvent.statuses || []) {
          await sqlRecordMarketingMessageStatus(status.id, status.status, {
            timestamp: status.timestamp ? new Date(status.timestamp * 1000).toISOString() : new Date().toISOString(),
            error: status.errors?.[0]?.message
          });
        }

        // Always return immediate 200 OK to Meta to acknowledge delivery
        return sendJson(res, 200, {
          status: 'EVENT_RECEIVED',
          ...processResult
        });
      }

      // 1C. WhatsApp Cloud API Config & Diagnostics (GET /api/whatsapp/config)
      if (pathname === '/api/whatsapp/config' && (method === 'GET' || method === 'HEAD')) {
        const config = getMetaConfig();
        const db = await readDb();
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
        const db = await readDb();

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
            model: process.env.OPENROUTER_MODEL || 'openrouter/free',
            baseUrl: process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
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

      // 1D. WhatsApp Linked Device: Get Live QR Code & Status (GET /api/whatsapp/device/qr or /api/whatsapp/device/status)
      if ((pathname === '/api/whatsapp/device/qr' || pathname === '/api/whatsapp/device/status') && (method === 'GET' || method === 'HEAD')) {
        const sessionId = parsedUrl.searchParams.get('userId') || parsedUrl.searchParams.get('sessionId') || 'default';
        const status = getLinkedDeviceStatus(sessionId);
        return sendJson(res, 200, { success: true, ...status });
      }

      // 1F. WhatsApp Linked Device: Initialize Session & Generate QR Code (POST /api/whatsapp/device/start)
      if (pathname === '/api/whatsapp/device/start' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const forceNew = !!payload.forceNew;
        const sessionId = payload.sessionId || payload.userId || parsedUrl.searchParams.get('userId') || 'default';
        try {
          const status = await startLinkedDeviceSession({ sessionId, forceNew });
          return sendJson(res, 200, { success: true, ...status });
        } catch (err) {
          return sendJson(res, 500, { success: false, error: err.message });
        }
      }

      // 1G. WhatsApp Linked Device: Request 8-Digit Pairing Code (POST /api/whatsapp/device/pairing-code)
      if (pathname === '/api/whatsapp/device/pairing-code' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const phoneNumber = payload.phoneNumber || payload.phone;
        const sessionId = payload.sessionId || payload.userId || parsedUrl.searchParams.get('userId') || 'default';
        if (!phoneNumber) {
          return sendJson(res, 400, { success: false, message: 'Phone number is required to request pairing code.' });
        }
        try {
          const result = await requestLinkedDevicePairingCode(phoneNumber, sessionId);
          return sendJson(res, 200, result);
        } catch (err) {
          return sendJson(res, 400, { success: false, message: err.message });
        }
      }

      // 1H. WhatsApp Linked Device: Disconnect & Unlink Device (POST /api/whatsapp/device/disconnect)
      if (pathname === '/api/whatsapp/device/disconnect' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const sessionId = payload.sessionId || payload.userId || parsedUrl.searchParams.get('userId') || 'default';
        const result = await disconnectLinkedDevice(sessionId);
        await sqlSyncExportToJson();
        return sendJson(res, 200, result);
      }

      // 1I. WhatsApp Linked Device: Direct Send Message (POST /api/whatsapp/device/send)
      if (pathname === '/api/whatsapp/device/send' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const targetPhone = payload.to || payload.phoneNumber;
        const text = payload.text || 'Test message via Linked Device';
        const sessionId = payload.sessionId || payload.userId || parsedUrl.searchParams.get('userId') || 'default';
        if (!targetPhone) {
          return sendJson(res, 400, { success: false, message: 'Recipient phone number is required.' });
        }
        const result = await sendLinkedDeviceMessage({ to: targetPhone, text, sessionId });
        return sendJson(res, result.success ? 200 : 400, result);
      }

      // 1I.2 WhatsApp Linked Device: Get Rules & Settings (GET /api/whatsapp/device/settings or /api/whatsapp/device/state)
      // Architecture inspired by whatsapp-automation /api/state
      if ((pathname === '/api/whatsapp/device/settings' || pathname === '/api/whatsapp/device/state') && (method === 'GET' || method === 'HEAD')) {
        const settings = getLinkedDeviceSettings();
        return sendJson(res, 200, { success: true, ...settings });
      }

      // 1I.3 WhatsApp Linked Device: Update Rules & Settings (POST /api/whatsapp/device/settings)
      // Architecture inspired by whatsapp-automation /api/settings
      if (pathname === '/api/whatsapp/device/settings' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const result = await updateLinkedDeviceSettings(payload);
        await sqlSyncExportToJson();
        return sendJson(res, result.success ? 200 : 400, result);
      }

      // 1I.4 WhatsApp Linked Device: Get Chat Summaries (GET /api/whatsapp/device/chats)
      // Architecture inspired by whatsapp-automation /api/chats
      if (pathname === '/api/whatsapp/device/chats' && (method === 'GET' || method === 'HEAD')) {
        const chats = await getLinkedDeviceChatSummaries();
        return sendJson(res, 200, { success: true, chats });
      }

      // 1J. Meta WhatsApp Cloud API: Live Credential Verification (POST /api/whatsapp/verify-meta)
      if (pathname === '/api/whatsapp/verify-meta' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const verification = await verifyMetaApiCredentials({
          accessToken: payload.accessToken,
          phoneNumberId: payload.phoneNumberId,
          wabaId: payload.wabaId,
          apiVersion: payload.apiVersion
        });
        return sendJson(res, verification.valid ? 200 : 400, verification);
      }

      // 1. Health & status check
      if (pathname === '/api/health' || pathname === '/api/status') {
        return sendJson(res, 200, {
          status: 'healthy',
          service: 'FlowPilot AI API',
          version: '2.0.0',
          database: 'firebase-firestore',
          timestamp: new Date().toISOString()
        });
      }

      // 2. Full data sync
      if (pathname === '/api/data' && (method === 'GET' || method === 'HEAD')) {
        const userEmail = parsedUrl.searchParams.get('email') || parsedUrl.searchParams.get('user') || null;
        const db = await readDb(userEmail);
        return sendJson(res, 200, db);
      }

      // 3. Auth routes
      if (pathname === '/api/auth/signin' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const email = (payload.email || '').trim().toLowerCase();
        if (!email || !email.includes('@')) {
          return sendJson(res, 400, { success: false, message: 'Please provide a valid email address.' });
        }
        const user = await sqlUpsertUser({
          email,
          fullName: (payload.fullName || '').trim(),
          isEmailVerified: true,
          emailVerifiedAt: new Date().toISOString()
        });
        await sqlSyncExportToJson();
        return sendJson(res, 200, {
          success: true,
          message: 'Signed in successfully.',
          user: {
            id: user.id,
            email: user.email,
            fullName: user.full_name || '',
            role: user.role || 'owner',
            isEmailVerified: Boolean(user.is_email_verified),
            emailVerifiedAt: user.email_verified_at,
            onboardingCompleted: Boolean(user.onboardingCompleted ?? user.onboarding_completed),
            onboardingStatus: user.onboardingStatus || user.onboarding_status || 'meta_connected',
            onboardingSkipped: Boolean(user.onboardingSkipped ?? user.onboarding_skipped)
          }
        });
      }

      if (pathname === '/api/auth/signup' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const email = (payload.email || '').trim().toLowerCase();
        const fullName = (payload.fullName || payload.name || '').trim();
        if (!email || !email.includes('@') || !fullName) {
          return sendJson(res, 400, { success: false, message: 'Please provide both your name and a valid email.' });
        }
        const user = await sqlUpsertUser({
          email,
          fullName,
          isEmailVerified: true,
          emailVerifiedAt: new Date().toISOString(),
          onboardingCompleted: false,
          onboardingStatus: 'onboarding_pending',
          onboardingSkipped: false
        });
        await sqlSyncExportToJson();
        return sendJson(res, 200, {
          success: true,
          message: 'Account created successfully.',
          user: {
            id: user.id,
            email: user.email,
            fullName: user.full_name || '',
            role: user.role || 'owner',
            isEmailVerified: Boolean(user.is_email_verified),
            emailVerifiedAt: user.email_verified_at,
            onboardingCompleted: false,
            onboardingStatus: 'onboarding_pending',
            onboardingSkipped: false
          }
        });
      }

      if (pathname === '/api/auth/me' && (method === 'GET' || method === 'HEAD')) {
        const email = parsedUrl.searchParams.get('email');
        const db = await readDb(email);
        return sendJson(res, 200, { success: true, user: db.user });
      }

      if (pathname === '/api/auth/signout' && method === 'POST') {
        return sendJson(res, 200, { success: true, message: 'Signed out.' });
      }

      // 4. Knowledge Base CRUD (Powered by Firebase Firestore)
      if (pathname === '/api/kb' && (method === 'GET' || method === 'HEAD')) {
        const category = parsedUrl.searchParams.get('category');
        const search = parsedUrl.searchParams.get('search') || parsedUrl.searchParams.get('q');
        const items = await sqlGetKnowledgeBase(category, search);
        return sendJson(res, 200, { items });
      }

      if (pathname === '/api/kb' && method === 'POST') {
        const payload = await parseRequestBody(req);
        if (typeof payload.title !== 'string' || typeof payload.content !== 'string' || !payload.title.trim() || !payload.content.trim()) {
          return sendJson(res, 400, { success: false, message: 'Title and content are required.' });
        }
        const categoryMap = {
          business_info: 'Business Information',
          name_description: 'Business Name & Description',
          products_services: 'Products and Services',
          pricing_packages: 'Pricing and Packages',
          address_location: 'Business Address & Location',
          contact_info: 'Contact Information',
          working_hours: 'Working Hours',
          faqs: 'Frequently Asked Questions (FAQs)',
          customer_support: 'Customer Support Information',
          booking_appointments: 'Booking and Appointment Information',
          policies_terms: 'Policies and Terms',
          additional_info: 'Additional Business Information',
          faq: 'Frequently Asked Questions (FAQs)',
          services: 'Products and Services',
          pricing_and_fees: 'Pricing and Packages'
        };
        const categoryKey = payload.category || 'business_info';
        const newItem = await sqlCreateKnowledgeItem({
          category: categoryKey,
          categoryLabel: categoryMap[categoryKey] || 'Business Information',
          title: payload.title.trim(),
          content: payload.content.trim()
        });
        await sqlSyncExportToJson();
        return sendJson(res, 201, { success: true, item: newItem });
      }

      // 4B. Batch Knowledge Base Import
      if (pathname === '/api/kb/batch' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const items = Array.isArray(payload.items) ? payload.items : [];
        if (!items.length) {
          return sendJson(res, 400, { success: false, message: 'Array of items is required.' });
        }
        const categoryMap = {
          business_info: 'Business Information',
          name_description: 'Business Name & Description',
          products_services: 'Products and Services',
          pricing_packages: 'Pricing and Packages',
          address_location: 'Business Address & Location',
          contact_info: 'Contact Information',
          working_hours: 'Working Hours',
          faqs: 'Frequently Asked Questions (FAQs)',
          customer_support: 'Customer Support Information',
          booking_appointments: 'Booking and Appointment Information',
          policies_terms: 'Policies and Terms',
          additional_info: 'Additional Business Information',
          faq: 'Frequently Asked Questions (FAQs)',
          services: 'Products and Services',
          pricing_and_fees: 'Pricing and Packages'
        };
        const toInsert = [];
        for (const item of items) {
          if (!item.title || !item.content) continue;
          const catKey = item.category || 'business_info';
          toInsert.push({
            category: catKey,
            categoryLabel: categoryMap[catKey] || 'Business Information',
            title: item.title.trim(),
            content: item.content.trim()
          });
        }
        const createdItems = await sqlBulkCreateKnowledgeItems(toInsert);
        await sqlSyncExportToJson();
        return sendJson(res, 201, { success: true, count: createdItems.length, items: createdItems });
      }

      // 4C. Document or Text Paste Importer
      if (pathname === '/api/kb/document' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const rawText = (payload.text || payload.document || '').trim();
        if (!rawText) {
          return sendJson(res, 400, { success: false, message: 'Document text is required.' });
        }
        const categoryMap = {
          business_info: 'Business Information',
          name_description: 'Business Name & Description',
          products_services: 'Products and Services',
          pricing_packages: 'Pricing and Packages',
          address_location: 'Business Address & Location',
          contact_info: 'Contact Information',
          working_hours: 'Working Hours',
          faqs: 'Frequently Asked Questions (FAQs)',
          customer_support: 'Customer Support Information',
          booking_appointments: 'Booking and Appointment Information',
          policies_terms: 'Policies and Terms',
          additional_info: 'Additional Business Information',
          faq: 'Frequently Asked Questions (FAQs)',
          services: 'Products and Services',
          pricing_and_fees: 'Pricing and Packages'
        };
        const defaultCategory = payload.category || 'business_info';
        const docTitle = (payload.title || 'Imported Business Document').trim();

        // Check if the document contains multiple Q&A or sections (e.g. Q: ... A: ... or # Section)
        const qaRegex = /(?:^|\n)(?:Q:|Question:|\d+\.)\s*([^\n?]+[?:]?)\s*\n(?:A:|Answer:)?\s*([^\n]+(?:\n(?!(?:Q:|Question:|\d+\.))[^\n]+)*)/gi;
        const parsedQas = [];
        let match;
        while ((match = qaRegex.exec(rawText)) !== null) {
          const q = match[1].trim();
          const a = match[2].trim();
          if (q && a) {
            parsedQas.push({ title: q, content: a, category: 'faqs', categoryLabel: categoryMap.faqs });
          }
        }

        const toInsert = [];
        if (parsedQas.length >= 2) {
          for (const item of parsedQas) {
            toInsert.push(item);
          }
        } else {
          // Store whole document text
          toInsert.push({
            category: defaultCategory,
            categoryLabel: categoryMap[defaultCategory] || 'Business Information',
            title: docTitle,
            content: rawText
          });
        }

        const createdItems = await sqlBulkCreateKnowledgeItems(toInsert);
        await sqlSyncExportToJson();
        return sendJson(res, 201, {
          success: true,
          message: `Successfully imported ${createdItems.length} knowledge entry(ies) to database.`,
          count: createdItems.length,
          items: createdItems
        });
      }

      if (pathname.startsWith('/api/kb/') && method === 'PUT') {
        const id = pathname.replace('/api/kb/', '');
        const payload = await parseRequestBody(req);
        if (['title', 'content'].some(key => payload[key] !== undefined && (typeof payload[key] !== 'string' || !payload[key].trim()))) {
          return sendJson(res, 400, { success: false, message: 'Title and information cannot be empty.' });
        }
        const categoryMap = {
          business_info: 'Business Information',
          name_description: 'Business Name & Description',
          products_services: 'Products and Services',
          pricing_packages: 'Pricing and Packages',
          address_location: 'Business Address & Location',
          contact_info: 'Contact Information',
          working_hours: 'Working Hours',
          faqs: 'Frequently Asked Questions (FAQs)',
          customer_support: 'Customer Support Information',
          booking_appointments: 'Booking and Appointment Information',
          policies_terms: 'Policies and Terms',
          additional_info: 'Additional Business Information',
          faq: 'Frequently Asked Questions (FAQs)',
          services: 'Products and Services',
          pricing_and_fees: 'Pricing and Packages'
        };
        const categoryLabel = payload.category ? (categoryMap[payload.category] || 'Business Information') : undefined;
        const updated = await sqlUpdateKnowledgeItem(id, {
          title: payload.title,
          content: payload.content,
          category: payload.category,
          categoryLabel
        });
        if (!updated) {
          return sendJson(res, 404, { success: false, message: 'Knowledge entry not found.' });
        }
        await sqlSyncExportToJson();
        return sendJson(res, 200, { success: true, item: updated });
      }

      if (pathname.startsWith('/api/kb/') && method === 'DELETE') {
        const id = pathname.replace('/api/kb/', '');
        const deleted = await sqlDeleteKnowledgeItem(id);
        if (!deleted) {
          return sendJson(res, 404, { success: false, message: 'Knowledge entry not found.' });
        }
        await sqlSyncExportToJson();
        return sendJson(res, 200, { success: true, message: 'Entry removed successfully from database.' });
      }

      // 5. Conversations & Messages & Handover
      if (pathname === '/api/conversations' && (method === 'GET' || method === 'HEAD')) {
        const db = await readDb();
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
        const db = await readDb();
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
        const db = await readDb();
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

        // If human is sending a reply to a WhatsApp customer, dispatch via active WhatsApp connection
        if (sender === 'human' && conv.phoneNumber) {
          waResult = await sendUnifiedWhatsAppMessage({
            to: conv.phoneNumber,
            text: payload.text.trim(),
            db
          });
          deliveryStatus = waResult.success ? 'sent' : 'failed';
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
          const aiGrounded = await generateGroundedAiResponse({
            userQuery: newMsg.text,
            knowledgeBase: db.knowledgeBase || [],
            business: db.business || {},
            conversationHistory: conv.messages || []
          });
          aiMsg = {
            id: 'msg-' + (Date.now() + 1),
            sender: 'ai',
            text: aiGrounded.replyText,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            deliveryStatus: 'delivered',
            groundedIn: aiGrounded.matchedKbTitle,
            aiSource: aiGrounded.source,
            aiConfidence: aiGrounded.confidence,
            model: aiGrounded.model || process.env.OPENROUTER_MODEL || 'openrouter/free',
            reasoningDetails: aiGrounded.reasoningDetails || null
          };
          conv.messages.push(aiMsg);
          conv.lastMessagePreview = aiMsg.text;
          conv.lastMessageTime = aiMsg.timestamp;
        }

        await writeDb(db);
        return sendJson(res, 200, { success: true, conversation: conv, addedMessage: newMsg, aiMessage: aiMsg });
      }

      if (pathname.match(/^\/api\/conversations\/[^/]+\/handover$/) && (method === 'PATCH' || method === 'POST')) {
        const id = pathname.split('/')[3];
        const payload = await parseRequestBody(req);
        const db = await readDb();
        const conv = db.conversations.find(c => c.id === id);
        if (!conv) {
          return sendJson(res, 404, { success: false, message: 'Conversation not found.' });
        }

        const assignToHuman = payload.isHumanAssigned !== undefined ? payload.isHumanAssigned : !conv.isHumanAssigned;
        conv.isHumanAssigned = assignToHuman;
        conv.assignedTo = assignToHuman ? (payload.assignedTo || 'Admissions Desk') : 'AI Assistant';

        await writeDb(db);
        return sendJson(res, 200, {
          success: true,
          message: assignToHuman ? 'Handed over to human agent.' : 'Returned to AI automation.',
          conversation: conv
        });
      }

      if (pathname.match(/^\/api\/conversations\/[^/]+\/status$/) && (method === 'PATCH' || method === 'POST')) {
        const id = pathname.split('/')[3];
        const payload = await parseRequestBody(req);
        const db = await readDb();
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
        await writeDb(db);
        return sendJson(res, 200, { success: true, conversation: conv });
      }

      // 6. Automation Settings & Grounded Preview
      if (pathname === '/api/automation' && (method === 'GET' || method === 'HEAD')) {
        const db = await readDb();
        return sendJson(res, 200, { automation: db.automation });
      }

      if (pathname === '/api/automation' && (method === 'PUT' || method === 'POST')) {
        const payload = await parseRequestBody(req);
        await sqlUpdateAutomation(payload);
        await sqlSyncExportToJson();
        const db = await readDb();
        return sendJson(res, 200, { success: true, automation: db.automation });
      }

      if (pathname === '/api/automation/preview' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const userQuery = payload.query || payload.question || '';
        const db = await readDb();
        const preview = await generateGroundedAiResponse({
          userQuery,
          knowledgeBase: db.knowledgeBase || [],
          business: db.business || {}
        });
        return sendJson(res, 200, {
          success: true,
          query: userQuery,
          preview
        });
      }

      // 7. Business Settings & Team (Firebase Firestore Persistence)
      if (pathname === '/api/settings' && (method === 'GET' || method === 'HEAD')) {
        const db = await readDb();
        return sendJson(res, 200, { business: db.business, team: db.team, whatsapp: db.whatsapp });
      }

      if (pathname === '/api/settings' && (method === 'PUT' || method === 'POST')) {
        const payload = await parseRequestBody(req);
        await sqlUpdateBusinessSettings(payload);
        await sqlSyncExportToJson();
        const db = await readDb();
        return sendJson(res, 200, { success: true, business: db.business });
      }

      if (pathname === '/api/team' && method === 'POST') {
        const payload = await parseRequestBody(req);
        if (!payload.email || !payload.email.includes('@') || !payload.name) {
          return sendJson(res, 400, { success: false, message: 'Name and valid email are required.' });
        }
        const member = await sqlAddTeamMember(payload);
        await sqlSyncExportToJson();
        const db = await readDb();
        return sendJson(res, 201, { success: true, teamMember: member, team: db.team });
      }

      // 8. Official WhatsApp Integration Status & Connect
      if (pathname === '/api/whatsapp/status' && (method === 'GET' || method === 'HEAD')) {
        const status = await sqlGetWhatsAppDeviceStatus();
        return sendJson(res, 200, { success: true, whatsapp: status });
      }

      if (pathname === '/api/whatsapp/connect' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const result = await sqlConnectWhatsAppAccount({
          phoneNumber: payload.phoneNumber || '+1 555-640-4830',
          phoneNumberId: payload.phoneNumberId || '1397511970116821',
          wabaId: payload.wabaId || '28339641399044322',
          accessToken: payload.accessToken,
          appSecret: payload.appSecret
        });
        await sqlSyncExportToJson();
        return sendJson(res, 200, result);
      }

      if (pathname === '/api/whatsapp/disconnect' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const sessionId = payload.sessionId || payload.userId || parsedUrl.searchParams.get('userId') || 'default';
        if (shouldProxyToBackend) {
          try {
            await fetch(`${PERSISTENT_BACKEND_URL}/api/whatsapp/device/disconnect`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ sessionId }),
              signal: AbortSignal.timeout(5000)
            }).catch(() => {});
          } catch (e) {}
        } else {
          try {
            await disconnectLinkedDevice(sessionId);
          } catch (e) {}
        }
        const result = await sqlDisconnectWhatsAppAccount();
        await sqlSyncExportToJson();
        return sendJson(res, 200, result);
      }

      // ==========================================
      // 8B. WHATSAPP MARKETING & GROWTH MODULE
      // ==========================================

      // 8B.1 Marketing Overview & Stats
      if (pathname === '/api/marketing/overview' && (method === 'GET' || method === 'HEAD')) {
        const account = await readDb(parsedUrl.searchParams.get('email') || parsedUrl.searchParams.get('user'));
        const stats = await sqlGetMarketingOverviewStats({
          businessId: account.business?.id,
          conversations: account.conversations || [],
          whatsapp: account.whatsapp || {}
        });
        return sendJson(res, 200, { success: true, ...stats });
      }

      // 8B.2 Promotional Templates Library
      if (pathname === '/api/marketing/templates' && (method === 'GET' || method === 'HEAD')) {
        const category = parsedUrl.searchParams.get('category') || 'all';
        const templates = await sqlGetMarketingTemplates(category);
        return sendJson(res, 200, { success: true, count: templates.length, templates });
      }

      // 8B.3 AI Marketing Copywriter & Assistant
      if (pathname === '/api/marketing/ai-generate' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const db = await readDb();
        const generated = await generateMarketingAiContent({
          businessName: payload.businessName || db.business?.name || '',
          industry: payload.industry || db.business?.industry || '',
          campaignType: payload.campaignType || 'promotional',
          productOrService: payload.productOrService || '',
          offerDetails: payload.offerDetails || '',
          targetAudience: payload.targetAudience || '',
          tone: payload.tone || 'friendly',
          language: payload.language || 'en',
          customPrompt: payload.customPrompt || payload.prompt || '',
          includeEmojis: payload.includeEmojis !== false,
          includeCta: payload.includeCta !== false,
          websiteUrl: payload.websiteUrl || db.business?.website || 'https://flowpilot.ai',
          phone: payload.phone || db.whatsapp?.phoneNumber || '+1 555-640-4830'
        });
        return sendJson(res, 200, { success: true, ...generated });
      }

      // 8B.3B AI Assistant Conversational Chat
      if ((pathname === '/api/ai/chat' || pathname === '/api/marketing/ai-chat') && method === 'POST') {
        const payload = await parseRequestBody(req);
        const userMessage = (payload.message || payload.prompt || '').trim();
        if (!userMessage) {
          return sendJson(res, 400, { success: false, message: 'Message cannot be empty.' });
        }

        const db = await readDb();
        const tone = payload.tone || 'friendly';
        const language = payload.language || 'en';
        const history = Array.isArray(payload.conversationHistory) ? payload.conversationHistory : [];

        try {
          const config = getOpenRouterConfig();
          if (config.apiKey) {
            const systemPrompt = `You are FlowPilot AI Assistant, an expert WhatsApp Business and Marketing AI Assistant for "${db.business?.name || 'our business'}" (${db.business?.industry || 'Business'}).
Your goal is to help business owners write compelling WhatsApp campaigns, craft customer follow-ups, plan promotional events, and advise on WhatsApp marketing strategy.
Tone: ${tone}. Language preference: ${language}.
Approved business details:
${(db.knowledgeBase || []).slice(0, 10).map(k => `[${k.title}]: ${k.content}`).join('\n') || 'General business assistance.'}
Format responses cleanly with WhatsApp markdown (*bold*, _italic_, bullet points) when suggesting message templates. Keep responses clear, professional, and actionable.`;

            const messages = [
              { role: 'system', content: systemPrompt },
              ...history.slice(-8).map(h => ({
                role: h.sender === 'user' ? 'user' : 'assistant',
                content: h.text || h.content || ''
              })),
              { role: 'user', content: userMessage }
            ];

            const response = await fetch(`${config.baseUrl}/chat/completions`, {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${config.apiKey}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': 'https://flowpilot.ai',
                'X-Title': 'FlowPilot AI Assistant'
              },
              body: JSON.stringify({
                model: config.model || 'openrouter/free',
                messages,
                temperature: 0.7,
                max_tokens: 800
              }),
              signal: AbortSignal.timeout(20000)
            });

            if (response.ok) {
              const data = await response.json();
              const reply = sanitizeModelOutput(data.choices?.[0]?.message?.content || '');
              if (reply) {
                return sendJson(res, 200, {
                  success: true,
                  reply,
                  source: 'openrouter',
                  model: data.model || config.model
                });
              }
            }
          }
        } catch (openRouterErr) {
          console.warn('[AI Assistant Chat] OpenRouter call failed, falling back:', openRouterErr.message);
        }

        // Resilient grounded fallback
        try {
          const grounded = await generateGroundedAiResponse({
            userQuery: userMessage,
            knowledgeBase: db.knowledgeBase || [],
            business: db.business || {},
            conversationHistory: history
          });

          return sendJson(res, 200, {
            success: true,
            reply: grounded.replyText,
            source: grounded.source || 'grounded_rules',
            matchedKb: grounded.matchedKbTitle || null
          });
        } catch (err) {
          return sendJson(res, 200, {
            success: true,
            reply: `Here are some recommendations for your request:\n\n*1. Clear Value:* Keep WhatsApp promotional messages concise with an engaging headline.\n*2. Exclusive Offer:* Share a specific discount or gift to encourage fast action.\n*3. Call-to-Action:* Provide a direct WhatsApp reply prompt or website link.\n\nLet me know if you would like me to draft a specific template for your business!`,
            source: 'fallback_template'
          });
        }
      }

      // 8B.4 Marketing Campaigns List
      if (pathname === '/api/marketing/campaigns' && (method === 'GET' || method === 'HEAD')) {
        const account = await readDb(parsedUrl.searchParams.get('email') || parsedUrl.searchParams.get('user'));
        const campaigns = await sqlGetMarketingCampaigns({ businessId: account.business?.id });
        return sendJson(res, 200, { success: true, count: campaigns.length, campaigns });
      }

      // 8B.5 Create Marketing Campaign
      if (pathname === '/api/marketing/campaigns' && method === 'POST') {
        const payload = await parseRequestBody(req);
        if (!payload.name || !payload.messageContent) {
          return sendJson(res, 400, { success: false, message: 'Campaign name and message content are required.' });
        }
        const account = await readDb(parsedUrl.searchParams.get('email') || parsedUrl.searchParams.get('user'));
        const campaign = await sqlCreateMarketingCampaign({ ...payload, businessId: account.business?.id });
        await sqlSyncExportToJson();
        return sendJson(res, 201, { success: true, campaign });
      }

      // 8B.6 Send/Broadcast Official WhatsApp Campaign
      if (pathname.startsWith('/api/marketing/campaigns/') && pathname.endsWith('/send') && method === 'POST') {
        const id = pathname.replace('/api/marketing/campaigns/', '').replace('/send', '');
        const db = await readDb(parsedUrl.searchParams.get('email') || parsedUrl.searchParams.get('user'));
        const campaigns = await sqlGetMarketingCampaigns({ businessId: db.business?.id });
        const campaign = campaigns.find(c => c.id === id);
        if (!campaign) {
          return sendJson(res, 404, { success: false, message: 'Campaign not found.' });
        }

        const allCustomers = await sqlGetMarketingCustomers({
          category: campaign.targetCategory || 'all',
          consentStatus: 'opted_in',
          businessId: db.business?.id
        });

        if (allCustomers.length === 0) {
          return sendJson(res, 400, {
            success: false,
            message: 'No opted-in customers found in target category. Promotional messages can only be sent to customers with explicit consent.'
          });
        }

        let sent = 0;
        let failed = 0;
        const messageEvents = [];

        for (const customer of allCustomers) {
          const personalizedText = campaign.messageContent
            .replace(/\{customer_name\}|\{name\}/gi, customer.name)
            .replace(/\{business_name\}/gi, db.business?.name || 'Our Business');

          const dispatchResult = await sendUnifiedWhatsAppMessage({
            to: customer.rawPhone || customer.phoneNumber,
            text: personalizedText,
            db
          });

          if (dispatchResult.success) {
            sent++;
            messageEvents.push({
              messageId: dispatchResult.messageId || null,
              customerId: customer.id,
              status: 'sent',
              submittedAt: new Date().toISOString()
            });
          } else {
            failed++;
            messageEvents.push({
              messageId: null,
              customerId: customer.id,
              status: 'failed',
              submittedAt: new Date().toISOString(),
              error: dispatchResult.error || 'Message submission failed'
            });
          }
        }

        const updated = await sqlUpdateMarketingCampaign(id, {
          status: failed === allCustomers.length ? 'failed' : 'completed',
          recipientCount: allCustomers.length,
          sentCount: sent,
          deliveredCount: 0,
          readCount: 0,
          failedCount: failed,
          engagementRate: null,
          messageEvents,
          sentAt: new Date().toISOString()
        });
        await sqlSyncExportToJson();

        return sendJson(res, 200, {
          success: true,
          message: `Official WhatsApp campaign broadcast completed to ${sent} opted-in recipient(s).`,
          campaign: updated,
          sentCount: sent,
          deliveredCount: 0,
          failedCount: failed
        });
      }

      // 8B.7 Delete Marketing Campaign
      if (pathname.startsWith('/api/marketing/campaigns/') && method === 'DELETE') {
        const id = pathname.replace('/api/marketing/campaigns/', '');
        const account = await readDb(parsedUrl.searchParams.get('email') || parsedUrl.searchParams.get('user'));
        const campaign = (await sqlGetMarketingCampaigns({ businessId: account.business?.id })).find(item => item.id === id);
        if (!campaign) return sendJson(res, 404, { success: false, message: 'Campaign not found.' });
        await sqlDeleteMarketingCampaign(id);
        await sqlSyncExportToJson();
        return sendJson(res, 200, { success: true, message: 'Campaign deleted successfully.' });
      }

      // 8B.8 Customer Management: List
      if ((pathname === '/api/customers' || pathname === '/api/marketing/customers') && (method === 'GET' || method === 'HEAD')) {
        const category = parsedUrl.searchParams.get('category') || 'all';
        const consentStatus = parsedUrl.searchParams.get('consentStatus') || 'all';
        const query = parsedUrl.searchParams.get('query') || '';
        const account = await readDb(parsedUrl.searchParams.get('email') || parsedUrl.searchParams.get('user'));
        const customers = await sqlGetMarketingCustomers({ query, category, consentStatus, businessId: account.business?.id });
        return sendJson(res, 200, { success: true, count: customers.length, customers });
      }

      // 8B.9 Customer Management: Add
      if ((pathname === '/api/customers' || pathname === '/api/marketing/customers') && method === 'POST') {
        const payload = await parseRequestBody(req);
        if (!payload.name || !payload.phoneNumber) {
          return sendJson(res, 400, { success: false, message: 'Customer name and valid phone number are required.' });
        }
        const account = await readDb(parsedUrl.searchParams.get('email') || parsedUrl.searchParams.get('user'));
        const customer = await sqlAddMarketingCustomer({ ...payload, businessId: account.business?.id });
        await sqlSyncExportToJson();
        return sendJson(res, 201, { success: true, customer });
      }

      // 8B.10 Customer Management: Update
      if ((pathname.startsWith('/api/customers/') || pathname.startsWith('/api/marketing/customers/')) && method === 'PUT') {
        const id = pathname.replace(/^\/api\/(marketing\/)?customers\//, '');
        const payload = await parseRequestBody(req);
        const account = await readDb(parsedUrl.searchParams.get('email') || parsedUrl.searchParams.get('user'));
        const customer = (await sqlGetMarketingCustomers({ businessId: account.business?.id })).find(item => item.id === id);
        if (!customer) return sendJson(res, 404, { success: false, message: 'Customer not found.' });
        const updated = await sqlUpdateMarketingCustomer(id, payload);
        await sqlSyncExportToJson();
        return sendJson(res, 200, { success: true, customer: updated });
      }

      // 8B.11 Customer Management: Delete
      if ((pathname.startsWith('/api/customers/') || pathname.startsWith('/api/marketing/customers/')) && method === 'DELETE') {
        const id = pathname.replace(/^\/api\/(marketing\/)?customers\//, '');
        const account = await readDb(parsedUrl.searchParams.get('email') || parsedUrl.searchParams.get('user'));
        const customer = (await sqlGetMarketingCustomers({ businessId: account.business?.id })).find(item => item.id === id);
        if (!customer) return sendJson(res, 404, { success: false, message: 'Customer not found.' });
        await sqlDeleteMarketingCustomer(id);
        await sqlSyncExportToJson();
        return sendJson(res, 200, { success: true, message: 'Customer removed.' });
      }

      // 8B.12 Customer Management: Import
      if ((pathname === '/api/customers/import' || pathname === '/api/marketing/customers/import') && method === 'POST') {
        const payload = await parseRequestBody(req);
        if (!payload.consentConfirmed) {
          return sendJson(res, 400, {
            success: false,
            message: 'WhatsApp Business Messaging Policy requires confirming that imported customers have provided opt-in consent.'
          });
        }
        const result = await sqlImportMarketingCustomers(payload.contacts || [], payload.consentConfirmed);
        await sqlSyncExportToJson();
        return sendJson(res, 200, { success: true, ...result });
      }

      // 8B.13 Customer Management: Opt-Out / Unsubscribe
      if ((pathname === '/api/customers/opt-out' || pathname === '/api/marketing/customers/opt-out') && method === 'POST') {
        const payload = await parseRequestBody(req);
        const result = await sqlOptOutCustomer(payload.phoneNumber || payload.id, payload.reason || 'Manual user unsubscribe');
        await sqlSyncExportToJson();
        return sendJson(res, 200, { success: true, ...result });
      }

      // 8B.14 WhatsApp Pre-formatted Share Link Generator
      if (pathname === '/api/marketing/share-link' && (method === 'GET' || method === 'HEAD')) {
        const text = parsedUrl.searchParams.get('text') || '';
        const phone = parsedUrl.searchParams.get('phone') || '';
        const cleanPhone = phone.replace(/\D/g, '');
        const encodedText = encodeURIComponent(text);

        return sendJson(res, 200, {
          success: true,
          webUrl: `https://api.whatsapp.com/send?text=${encodedText}`,
          directUrl: cleanPhone ? `https://wa.me/${cleanPhone}?text=${encodedText}` : null,
          mobileDeepLink: `whatsapp://send?text=${encodedText}`
        });
      }

      // ==========================================
      // 8C. FIRST-TIME LOGIN ONBOARDING & DUAL CONNECTION
      // ==========================================

      // 8C.1 Onboarding Status
      if (pathname === '/api/onboarding/status' && (method === 'GET' || method === 'HEAD')) {
        const email = parsedUrl.searchParams.get('email') || parsedUrl.searchParams.get('user');
        const userId = parsedUrl.searchParams.get('userId');
        const state = await sqlGetOnboardingState({ userId, email });
        return sendJson(res, 200, state);
      }

      // 8C.2 Connect Through Meta
      if (pathname === '/api/onboarding/connect-meta' && method === 'POST') {
        const payload = await parseRequestBody(req);
        try {
          const result = await sqlConnectMetaOnboarding(payload);
          await sqlSyncExportToJson();
          return sendJson(res, 200, result);
        } catch (err) {
          return sendJson(res, 400, { success: false, message: err.message });
        }
      }

      // 8C.2B Connect Through WhatsApp Linked Device (Scan to Link)
      if (pathname === '/api/onboarding/connect-linked-device' && method === 'POST') {
        const payload = await parseRequestBody(req);
        try {
          const result = await sqlConnectLinkedDeviceOnboarding(payload);
          await sqlSyncExportToJson();
          return sendJson(res, 200, result);
        } catch (err) {
          return sendJson(res, 400, { success: false, message: err.message });
        }
      }

      // 8C.3 Link Existing WhatsApp
      if (pathname === '/api/onboarding/link-whatsapp' && method === 'POST') {
        const payload = await parseRequestBody(req);
        try {
          const result = await sqlLinkWhatsAppSharing(payload);
          await sqlSyncExportToJson();
          return sendJson(res, 200, result);
        } catch (err) {
          return sendJson(res, 400, { success: false, message: err.message });
        }
      }

      // 8C.4 Skip Onboarding
      if (pathname === '/api/onboarding/skip' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const result = await sqlSkipOnboarding(payload);
        await sqlSyncExportToJson();
        return sendJson(res, 200, result);
      }

      // 8C.5 Switch Connection Mode (Meta vs Link)
      if (pathname === '/api/onboarding/switch-mode' && method === 'POST') {
        const payload = await parseRequestBody(req);
        try {
          const result = await sqlSwitchWhatsAppConnectionMode(payload);
          await sqlSyncExportToJson();
          return sendJson(res, 200, result);
        } catch (err) {
          return sendJson(res, 400, { success: false, message: err.message });
        }
      }

      // 8C.6 Disconnect Connection
      if (pathname === '/api/onboarding/disconnect' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const result = await sqlDisconnectWhatsAppConnection(payload);
        await sqlSyncExportToJson();
        return sendJson(res, 200, result);
      }

      // ==========================================
      // 9. META USER DATA DELETION & COMPLIANCE
      // ==========================================

      // 9A. Official Meta User Data Deletion Callback (POST /api/meta/data-deletion-callback)
      if ((pathname === '/api/meta/data-deletion-callback' || pathname === '/api/data-deletion/callback') && method === 'POST') {
        const payload = await parseRequestBody(req);
        let signedRequest = payload.signed_request;

        if (!signedRequest && req.rawBody) {
          try {
            const urlParams = new URLSearchParams(req.rawBody);
            signedRequest = urlParams.get('signed_request');
          } catch (e) {}
        }

        if (!signedRequest) {
          signedRequest = parsedUrl.searchParams.get('signed_request');
        }

        if (!signedRequest) {
          return sendJson(res, 400, {
            error: 'Missing required signed_request parameter for Meta Data Deletion Callback.'
          });
        }

        const parseResult = parseMetaSignedRequest(signedRequest, process.env.META_APP_SECRET);
        if (!parseResult.valid) {
          console.warn('[Meta Data Deletion] Invalid signed_request received:', parseResult.error);
          return sendJson(res, 400, {
            error: parseResult.error
          });
        }

        const db = await readDb();
        const confirmationCode = 'DEL-META-' + Date.now().toString(36).toUpperCase() + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();
        const userId = String(parseResult.userId);

        // Remove any customer conversations or references linked to this user/phone
        const initialConvCount = (db.conversations || []).length;
        db.conversations = (db.conversations || []).filter(c => {
          return c.whatsappId !== userId && c.rawPhone !== userId && (!c.phoneNumber || !c.phoneNumber.includes(userId));
        });
        const purgedConvs = initialConvCount - db.conversations.length;

        const deletionRecord = {
          confirmationCode,
          userId,
          requestedAt: new Date().toISOString(),
          completedAt: new Date().toISOString(),
          status: 'completed',
          source: 'meta_data_deletion_callback',
          requestType: 'meta_user_data_deletion',
          details: `Meta user data deletion executed for Meta User ID: ${userId}. Associated customer conversations (${purgedConvs}) and WhatsApp identifiers purged.`,
          retentionExceptions: 'Transient security and fraud audit logs are retained up to 30 days for platform integrity verification, then permanently expunged.'
        };

        await sqlInsertDeletionRequest(deletionRecord);
        db.dataDeletionRequests.unshift(deletionRecord);
        await writeDb(db);

        const proto = req.headers['x-forwarded-proto'] || 'https';
        const host = req.headers['x-forwarded-host'] || req.headers.host || 'flowpilot-ai-teal.vercel.app';
        const statusUrl = `${proto}://${host}/data-deletion?id=${confirmationCode}`;

        console.log(`[Meta Data Deletion] Completed deletion for user ${userId}. Confirmation: ${confirmationCode}`);

        // Official Meta Data Deletion Callback Response Contract
        return sendJson(res, 200, {
          url: statusUrl,
          confirmation_code: confirmationCode
        });
      }

      // 9A2. Meta Data Deletion Callback Status / Info (GET)
      if ((pathname === '/api/meta/data-deletion-callback' || pathname === '/api/data-deletion/callback') && (method === 'GET' || method === 'HEAD')) {
        return sendJson(res, 200, {
          service: 'FlowPilot AI - Meta User Data Deletion Request Callback',
          status: 'active',
          supportedMethod: 'POST',
          specification: 'Official Meta signed_request specification with HMAC-SHA256 signature verification',
          publicInstructionsUrl: 'https://flowpilot-ai-teal.vercel.app/data-deletion',
          documentation: 'https://developers.facebook.com/docs/development/create-an-app/app-dashboard/data-deletion-callback/'
        });
      }

      // 9B. User-Initiated Data Deletion Request (POST /api/data-deletion/request)
      if (pathname === '/api/data-deletion/request' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const identifier = (payload.identifier || payload.email || payload.phone || '').trim();
        const requestType = payload.requestType || 'customer_conversation_purge';
        const reason = (payload.reason || 'User requested data deletion').trim();

        if (!identifier) {
          return sendJson(res, 400, {
            success: false,
            message: 'A phone number, email address, or account identifier is required to locate and delete data.'
          });
        }

        const confirmationCode = 'DEL-' + Date.now().toString(36).toUpperCase() + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();
        const cleanId = identifier.replace(/\s+/g, '');
        const purgedCount = await sqlPurgeMatchingConversations(cleanId);

        const deletionRecord = {
          confirmationCode,
          identifier,
          requestType,
          reason,
          requestedAt: new Date().toISOString(),
          completedAt: new Date().toISOString(),
          status: 'completed',
          source: 'web_form',
          details: `Data deletion request processed. Purged ${purgedCount} matching customer conversation records from active storage.`,
          retentionExceptions: 'Transient security and authentication logs retained up to 30 days for fraud detection and compliance.'
        };

        await sqlInsertDeletionRequest(deletionRecord);
        await sqlSyncExportToJson();

        return sendJson(res, 200, {
          success: true,
          confirmationCode,
          status: 'completed',
          purgedCount,
          message: `Your data deletion request has been processed successfully. Confirmation code: ${confirmationCode}`,
          trackingUrl: `/data-deletion?id=${confirmationCode}`
        });
      }

      // 9C. Real-Time Data Deletion Request Status Lookup (GET /api/data-deletion/status)
      if (pathname === '/api/data-deletion/status' && (method === 'GET' || method === 'HEAD')) {
        const code = (parsedUrl.searchParams.get('code') || parsedUrl.searchParams.get('id') || '').trim();
        if (!code) {
          return sendJson(res, 400, {
            success: false,
            message: 'Please provide a confirmation code or ID parameter (e.g. ?code=DEL-...)'
          });
        }

        let found = await sqlGetDeletionRequest(code);
        if (!found) {
          const db = await readDb();
          const legacyFound = (db.dataDeletionRequests || []).find(r => r.confirmationCode === code);
          if (legacyFound) {
            found = legacyFound;
          }
        }

        if (!found) {
          return sendJson(res, 404, {
            success: false,
            found: false,
            message: `No data deletion record found matching confirmation code: ${code}. Please verify the code and try again.`
          });
        }

        return sendJson(res, 200, {
          success: true,
          found: true,
          record: {
            confirmationCode: found.confirmation_code || found.confirmationCode,
            status: found.status,
            requestType: found.request_type || found.requestType,
            requestedAt: found.requested_at || found.requestedAt,
            completedAt: found.completed_at || found.completedAt,
            details: found.details,
            retentionExceptions: found.retention_exceptions || found.retentionExceptions
          }
        });
      }

      // 9D. Authenticated Account & All Business Data Purge (POST /api/account/delete-data)
      if (pathname === '/api/account/delete-data' && method === 'POST') {
        const payload = await parseRequestBody(req);
        const confirmationCode = 'DEL-ACC-' + Date.now().toString(36).toUpperCase() + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();

        const { convCount, kbCount } = await sqlWipeAccountData();

        const deletionRecord = {
          confirmationCode,
          userId: 'owner',
          identifier: 'owner@yourbusiness.com',
          requestedAt: new Date().toISOString(),
          completedAt: new Date().toISOString(),
          status: 'completed',
          source: 'authenticated_dashboard',
          requestType: 'full_account_data_wipe',
          details: `Complete account wipe performed. Purged ${convCount} conversations, ${kbCount} knowledge base entries, and disconnected WhatsApp Business Cloud API integration.`,
          retentionExceptions: 'Transient security logs retained for up to 30 days for system integrity compliance before automatic purging.'
        };

        await sqlInsertDeletionRequest(deletionRecord);
        await sqlSyncExportToJson();

        console.log(`[Account Data Deletion] Account wiped in database. Confirmation: ${confirmationCode}`);

        return sendJson(res, 200, {
          success: true,
          confirmationCode,
          message: 'All conversations, knowledge base articles, and WhatsApp connections have been completely and permanently deleted.',
          trackingUrl: `/data-deletion?id=${confirmationCode}`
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

  const legalRedirects = {
    '/privacy': 'privacy-policy', '/privacy-policy': 'privacy-policy', '/privacy-policy.html': 'privacy-policy',
    '/terms': 'terms-of-service', '/terms-of-service': 'terms-of-service', '/terms.html': 'terms-of-service',
    '/deletion': 'data-deletion', '/data-deletion': 'data-deletion', '/data-deletion.html': 'data-deletion'
  };
  const legalSection = legalRedirects[pathname.replace(/\/+$/, '')];
  if (legalSection) {
    res.writeHead(308, { Location: `/legal${parsedUrl.search}#${legalSection}` });
    res.end();
    return;
  }

  // ==========================================
  // STATIC ASSET SERVING
  // ==========================================
  let reqPath = pathname === '/' || pathname === '' ? '/index.html' : pathname;
  if (reqPath === '/privacy') reqPath = '/privacy-policy.html';
  if (reqPath === '/terms-of-service') reqPath = '/terms.html';
  if (reqPath === '/deletion') reqPath = '/data-deletion.html';

  const candidates = [
    path.resolve(__dirname, 'dist', '.' + reqPath),
    path.resolve(__dirname, '.' + reqPath),
    path.resolve(__dirname, 'dist', '.' + reqPath + '.html'),
    path.resolve(__dirname, '.' + reqPath + '.html'),
    path.resolve(__dirname, 'dist', '.' + reqPath, 'index.html'),
    path.resolve(__dirname, '.' + reqPath, 'index.html'),
  ];

  let targetPath = candidates.find(c => fs.existsSync(c) && fs.statSync(c).isFile());
  if (!targetPath) {
    // SPA Fallback: prefer dist/index.html if exists, otherwise root index.html
    const distIndex = path.resolve(__dirname, 'dist', 'index.html');
    targetPath = fs.existsSync(distIndex) ? distIndex : path.resolve(__dirname, 'index.html');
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

    // Auto-restore active Linked Device session if credentials exist
    autoRestoreLinkedDeviceSession().catch((e) => {
      console.warn('[Linked Device] Auto-restore notice:', e.message);
    });
  });
}

export default server;
