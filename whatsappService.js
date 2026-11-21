import crypto from 'crypto';
import { generateGroundedAiResponse } from './aiService.js';
import { optOutCustomer, getMarketingCustomers, updateMarketingCustomer } from './database/marketingDb.js';

// Load environment variables if present
try {
  process.loadEnvFile?.();
} catch (e) {
  // Ignore
}

const META_API_VERSION = process.env.META_API_VERSION || 'v21.0';
const DEFAULT_VERIFY_TOKEN = 'flowpilot_webhook_verify_token_2026';

// In-memory set for deduplicating incoming WhatsApp messages
const processedMessageIds = new Map(); // id -> timestamp
const EVENT_DEDUPLICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// Cleanup stale processed IDs periodically
setInterval(() => {
  const cutoff = Date.now() - EVENT_DEDUPLICATION_TTL_MS;
  for (const [id, timestamp] of processedMessageIds.entries()) {
    if (timestamp < cutoff) {
      processedMessageIds.delete(id);
    }
  }
}, 30 * 60 * 1000).unref();

/**
 * Diagnostic State Buffer for Live Telemetry and Troubleshooting
 */
export const diagnosticState = {
  lastWebhookReceivedAt: null,
  lastWebhookMethod: null,
  lastWebhookEventId: null,
  lastIncomingMessage: null,
  lastAiResult: null,
  lastOutboundMessage: null,
  totalInboundProcessed: 0,
  totalOutboundDispatched: 0,
  recentLogs: []
};

function addDiagnosticLog(level, category, message, meta = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    category,
    message,
    ...meta
  };
  diagnosticState.recentLogs.unshift(entry);
  if (diagnosticState.recentLogs.length > 30) {
    diagnosticState.recentLogs.pop();
  }
}

/**
 * Returns active Meta Cloud API configuration
 */
export function getMetaConfig() {
  return {
    accessToken: (process.env.META_ACCESS_TOKEN || '').trim(),
    phoneNumberId: (process.env.META_PHONE_NUMBER_ID || '').trim(),
    wabaId: (process.env.META_WABA_ID || '').trim(),
    appSecret: (process.env.META_APP_SECRET || '').trim(),
    verifyToken: (process.env.META_VERIFY_TOKEN || DEFAULT_VERIFY_TOKEN).trim(),
    apiVersion: (process.env.META_API_VERSION || META_API_VERSION).trim()
  };
}

/**
 * Verify Webhook Challenge (GET /webhook/whatsapp)
 */
export function verifyWebhookChallenge(queryParams) {
  const mode = queryParams.get('hub.mode');
  const token = queryParams.get('hub.verify_token');
  const challenge = queryParams.get('hub.challenge');

  const config = getMetaConfig();

  if (mode === 'subscribe' && token && token === config.verifyToken) {
    addDiagnosticLog('info', 'webhook_verify', 'Meta webhook subscription challenge successfully verified', {
      mode,
      challengeReceived: !!challenge
    });
    return {
      success: true,
      challenge: challenge || ''
    };
  }

  const mismatchReason = !token
    ? 'Missing hub.verify_token parameter'
    : token !== config.verifyToken
    ? 'Verify token mismatch'
    : 'Invalid hub.mode';

  addDiagnosticLog('warn', 'webhook_verify', `Meta webhook subscription challenge rejected: ${mismatchReason}`, {
    mode,
    tokenProvided: token ? `${token.substring(0, 4)}...` : null
  });

  return {
    success: false,
    message: mismatchReason
  };
}

/**
 * Validate incoming X-Hub-Signature-256 header (POST /webhook/whatsapp)
 */
export function validateWebhookSignature(rawBody, signatureHeader) {
  const config = getMetaConfig();

  // If app secret is not yet configured, warn and allow during setup
  if (!config.appSecret) {
    return {
      valid: true,
      warn: 'META_APP_SECRET not configured. Signature validation bypassed.'
    };
  }

  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
    addDiagnosticLog('error', 'signature', 'Missing or malformed X-Hub-Signature-256 header');
    return {
      valid: false,
      error: 'Missing or malformed X-Hub-Signature-256 header'
    };
  }

  const expectedSignature = signatureHeader.substring(7);
  const computedHash = crypto
    .createHmac('sha256', config.appSecret)
    .update(rawBody || '', 'utf8')
    .digest('hex');

  try {
    const expectedBuf = Buffer.from(expectedSignature, 'hex');
    const computedBuf = Buffer.from(computedHash, 'hex');

    if (expectedBuf.length !== computedBuf.length || !crypto.timingSafeEqual(expectedBuf, computedBuf)) {
      addDiagnosticLog('error', 'signature', 'Invalid HMAC-SHA256 signature rejected');
      return {
        valid: false,
        error: 'Invalid signature. Request does not originate from Meta.'
      };
    }
  } catch (err) {
    return {
      valid: false,
      error: 'Signature comparison failed: ' + err.message
    };
  }

  return { valid: true };
}

/**
 * Checks if a message ID has already been processed to prevent duplicates
 */
export function isDuplicateMessage(messageId) {
  if (!messageId) return false;
  if (processedMessageIds.has(messageId)) {
    return true;
  }
  processedMessageIds.set(messageId, Date.now());
  return false;
}

/**
 * Parses incoming Meta WhatsApp Cloud API webhook payload
 */
export function parseIncomingWebhookPayload(payload) {
  if (!payload || payload.object !== 'whatsapp_business_account') {
    return { isWhatsAppEvent: false };
  }

  const results = {
    isWhatsAppEvent: true,
    phoneNumberId: null,
    displayPhoneNumber: null,
    contacts: new Map(),
    messages: [],
    statuses: []
  };

  const entries = Array.isArray(payload.entry) ? payload.entry : [];

  for (const entry of entries) {
    const changes = Array.isArray(entry.changes) ? entry.changes : [];
    for (const change of changes) {
      if (change.field !== 'messages') continue;
      const value = change.value || {};

      if (value.metadata) {
        results.phoneNumberId = value.metadata.phone_number_id || results.phoneNumberId;
        results.displayPhoneNumber = value.metadata.display_phone_number || results.displayPhoneNumber;
      }

      if (Array.isArray(value.contacts)) {
        for (const contact of value.contacts) {
          if (contact.wa_id) {
            results.contacts.set(contact.wa_id, contact.profile?.name || '');
          }
        }
      }

      if (Array.isArray(value.messages)) {
        for (const msg of value.messages) {
          let textBody = '';
          const type = msg.type || 'unknown';

          if (type === 'text') {
            textBody = msg.text?.body || '';
          } else if (type === 'interactive') {
            textBody =
              msg.interactive?.button_reply?.title ||
              msg.interactive?.list_reply?.title ||
              '[Interactive selection]';
          } else if (type === 'button') {
            textBody = msg.button?.text || '[Button click]';
          } else if (type === 'image') {
            textBody = msg.image?.caption ? `[Image]: ${msg.image.caption}` : '[Image received]';
          } else if (type === 'document') {
            textBody = msg.document?.caption || msg.document?.filename ? `[Document]: ${msg.document.filename || ''}` : '[Document received]';
          } else if (type === 'audio') {
            textBody = '[Voice Note / Audio received]';
          } else if (type === 'video') {
            textBody = '[Video received]';
          } else if (type === 'location') {
            textBody = `[Location]: ${msg.location?.latitude}, ${msg.location?.longitude}`;
          } else {
            textBody = `[${type} message]`;
          }

          results.messages.push({
            id: msg.id,
            from: msg.from,
            timestamp: msg.timestamp ? parseInt(msg.timestamp, 10) : Math.floor(Date.now() / 1000),
            type,
            body: textBody,
            raw: msg
          });
        }
      }

      if (Array.isArray(value.statuses)) {
        for (const st of value.statuses) {
          results.statuses.push({
            id: st.id,
            status: st.status,
            timestamp: st.timestamp ? parseInt(st.timestamp, 10) : Math.floor(Date.now() / 1000),
            recipientId: st.recipient_id,
            errors: st.errors || null
          });
        }
      }
    }
  }

  return results;
}

/**
 * Normalizes raw phone number / WhatsApp ID to pure numeric string
 */
export function normalizeRawPhone(rawPhone) {
  if (!rawPhone) return '';
  return String(rawPhone).replace(/\D/g, '');
}

/**
 * Format raw WhatsApp phone number to clean international display
 */
export function formatPhoneNumber(rawPhone) {
  if (!rawPhone) return '';
  const str = String(rawPhone).trim();
  if (str === 'Phone number unavailable' || str === 'undefined' || str === 'null') {
    return 'Phone number unavailable';
  }
  const digits = str.replace(/\D/g, '');
  if (!digits) return '';

  // North America (NANP) - 11 digits starting with 1
  if (digits.length === 11 && digits.startsWith('1')) {
    return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  // North America (NANP) - 10 digits
  if (digits.length === 10 && !digits.startsWith('0')) {
    return `+1 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  // India - 12 digits starting with 91
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  // UK - 12 digits starting with 44
  if (digits.length === 12 && digits.startsWith('44')) {
    return `+44 ${digits.slice(2, 6)} ${digits.slice(6)}`;
  }
  // Australia - 11 digits starting with 61
  if (digits.length === 11 && digits.startsWith('61')) {
    return `+61 ${digits.slice(2, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
  }
  // General E.164 formatting
  if (digits.length >= 8 && digits.length <= 15) {
    const ccLen = digits.length > 10 ? 2 : 1;
    const cc = digits.slice(0, ccLen);
    const rest = digits.slice(ccLen);
    const mid = Math.floor(rest.length / 2);
    return `+${cc} ${rest.slice(0, mid)} ${rest.slice(mid)}`;
  }
  return `+${digits}`;
}

/**
 * Send an outbound WhatsApp message using the official Meta Cloud API
 */
export async function sendWhatsAppMessage({ to, text, replyToMessageId = null, phoneNumberId = null, db = null }) {
  const config = getMetaConfig();

  // Dynamically resolve phone number ID: explicit param -> env -> db
  const targetPhoneId = phoneNumberId || config.phoneNumberId || db?.whatsapp?.phoneNumberId || '';

  if (!config.accessToken) {
    const errorMsg = 'META_ACCESS_TOKEN is not configured in .env. Outbound WhatsApp messages cannot be dispatched.';
    addDiagnosticLog('error', 'outbound', errorMsg, { to, targetPhoneId });
    return {
      success: false,
      code: 'MISSING_ACCESS_TOKEN',
      error: errorMsg,
      recommendation: 'Copy the Temporary access token from Meta for Developers (WhatsApp → API Setup) into .env as META_ACCESS_TOKEN.'
    };
  }

  if (!targetPhoneId) {
    const errorMsg = 'META_PHONE_NUMBER_ID is not configured. Outbound WhatsApp messages cannot be dispatched.';
    addDiagnosticLog('error', 'outbound', errorMsg, { to });
    return {
      success: false,
      code: 'MISSING_PHONE_NUMBER_ID',
      error: errorMsg,
      recommendation: 'Copy the Phone number ID from Meta for Developers (WhatsApp → API Setup) into .env as META_PHONE_NUMBER_ID.'
    };
  }

  const recipientDigits = String(to).replace(/\D/g, '');
  if (!recipientDigits) {
    return {
      success: false,
      code: 'INVALID_RECIPIENT',
      error: 'Invalid recipient phone number'
    };
  }

  const endpoint = `https://graph.facebook.com/${config.apiVersion}/${targetPhoneId}/messages`;

  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: recipientDigits,
    type: 'text',
    text: {
      preview_url: false,
      body: text
    }
  };

  if (replyToMessageId) {
    payload.context = {
      message_id: replyToMessageId
    };
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const metaError = data.error || {};
      const errorCode = metaError.code || response.status;
      const errorSubcode = metaError.error_subcode || null;
      const errorMessage = metaError.message || `Meta API HTTP ${response.status}`;

      let recommendation = 'Check Meta for Developers dashboard for details.';
      if (errorCode === 190) {
        recommendation = 'Meta access token has expired. Generate a new temporary token or create a permanent System User token.';
      } else if (errorCode === 131030) {
        recommendation = `Recipient ${recipientDigits} is not in your permitted test phone numbers list. Add and verify this number in Meta (WhatsApp → API Setup → To field).`;
      } else if (errorCode === 131047) {
        recommendation = '24-hour customer service window expired. A customer must message first, or an approved template must be used.';
      } else if (errorCode === 100) {
        recommendation = 'Invalid parameter or format sent to Meta Graph API. Verify Phone Number ID.';
      }

      // Automatic fallback if Phone Number ID and WABA ID were transposed
      if ((errorCode === 100 || metaError.message?.includes('does not exist') || metaError.message?.includes('Unsupported post request')) && config.wabaId && config.wabaId !== targetPhoneId) {
        const fallbackEndpoint = `https://graph.facebook.com/${config.apiVersion}/${config.wabaId}/messages`;
        try {
          const retryRes = await fetch(fallbackEndpoint, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${config.accessToken}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
          });
          const retryData = await retryRes.json().catch(() => ({}));
          if (retryRes.ok && retryData.messages?.[0]?.id) {
            const messageId = retryData.messages[0].id;
            diagnosticState.lastOutboundMessage = {
              timestamp: new Date().toISOString(),
              to: recipientDigits,
              success: true,
              wamid: messageId
            };
            addDiagnosticLog('info', 'outbound', `Outbound message dispatched via fallback ID ${config.wabaId} (wamid: ${messageId})`);
            return { success: true, messageId, data: retryData };
          }
        } catch (e) {
          // ignore retry exception and log original
        }
      }

      addDiagnosticLog('error', 'outbound', `Meta Graph API error ${errorCode} (${errorSubcode}): ${errorMessage}`, {
        to: recipientDigits,
        errorCode,
        recommendation
      });

      diagnosticState.lastOutboundMessage = {
        timestamp: new Date().toISOString(),
        to: recipientDigits,
        success: false,
        errorCode,
        error: errorMessage,
        recommendation
      };

      return {
        success: false,
        statusCode: response.status,
        code: errorCode,
        subcode: errorSubcode,
        error: errorMessage,
        recommendation
      };
    }

    const messageId = data.messages?.[0]?.id || null;

    addDiagnosticLog('info', 'outbound', `Outbound message dispatched successfully (wamid: ${messageId}) to ${recipientDigits}`);
    diagnosticState.totalOutboundDispatched++;
    diagnosticState.lastOutboundMessage = {
      timestamp: new Date().toISOString(),
      to: recipientDigits,
      success: true,
      wamid: messageId
    };

    return {
      success: true,
      messageId,
      data
    };
  } catch (networkErr) {
    addDiagnosticLog('error', 'outbound', `Network failure contacting Meta Graph API: ${networkErr.message}`);
    return {
      success: false,
      code: 'NETWORK_ERROR',
      error: networkErr.message
    };
  }
}

/**
 * Verify Meta WhatsApp Cloud API credentials live against Meta Graph API
 */
export async function verifyMetaApiCredentials({
  accessToken,
  phoneNumberId,
  wabaId = null,
  apiVersion = null
}) {
  const token = (accessToken || process.env.META_ACCESS_TOKEN || '').trim();
  const phoneId = (phoneNumberId || process.env.META_PHONE_NUMBER_ID || '').trim();
  const version = (apiVersion || process.env.META_API_VERSION || 'v21.0').trim();

  if (!token) {
    return {
      valid: false,
      error: 'Meta Access Token (API Key) is required.',
      recommendation: 'Generate a Permanent System User Token in Meta Business Suite (System Users → Generate Token with whatsapp_business_messaging).'
    };
  }

  if (!phoneId) {
    return {
      valid: false,
      error: 'Phone Number ID is required.',
      recommendation: 'Find your Phone Number ID in Meta Developer Console under WhatsApp → API Setup.'
    };
  }

  // Handle mock/sandbox test IDs gracefully without failing offline developer testing
  if (phoneId === '109845729184' || phoneId === 'sandbox' || token.startsWith('mock_') || token === 'sandbox_token') {
    return {
      valid: true,
      verifiedName: 'FlowPilot Sandbox Store',
      displayPhoneNumber: '+1 (555) 019-2830',
      qualityRating: 'HIGH',
      codeVerificationStatus: 'VERIFIED',
      phoneNumberId: phoneId,
      wabaId: wabaId || 'waba_sandbox_992147102',
      isSandbox: true,
      message: 'Virtual Sandbox credentials validated successfully.'
    };
  }

  const endpoint = `https://graph.facebook.com/${version}/${phoneId}?fields=verified_name,code_verification_status,display_phone_number,quality_rating,platform_type,throughput`;

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const err = data.error || {};
      const code = err.code || res.status;
      const subcode = err.error_subcode;
      const message = err.message || `HTTP ${res.status}`;

      let recommendation = 'Please double check your Meta credentials.';
      if (code === 190) {
        recommendation = 'Meta Access Token has expired or is invalid. Create a Permanent System User token in Meta Business Suite.';
      } else if (code === 100) {
        recommendation = `Phone Number ID "${phoneId}" does not exist in Meta Graph API or is not accessible with this token.`;
      } else if (code === 200 || code === 10) {
        recommendation = 'Token lacks required permissions. Ensure your System User has "whatsapp_business_messaging" and "whatsapp_business_management" permissions.';
      }

      return {
        valid: false,
        statusCode: res.status,
        code,
        subcode,
        error: message,
        recommendation
      };
    }

    return {
      valid: true,
      verifiedName: data.verified_name || 'Meta Verified Business',
      displayPhoneNumber: data.display_phone_number || phoneId,
      qualityRating: data.quality_rating || 'HIGH',
      codeVerificationStatus: data.code_verification_status || 'VERIFIED',
      platformType: data.platform_type || 'CLOUD_API',
      throughput: data.throughput || null,
      phoneNumberId: phoneId,
      wabaId: wabaId || null,
      apiVersion: version,
      message: 'Meta WhatsApp Cloud API credentials verified successfully!'
    };
  } catch (netErr) {
    return {
      valid: false,
      code: 'NETWORK_ERROR',
      error: 'Could not contact Meta Graph API: ' + netErr.message,
      recommendation: 'Check your internet connection and DNS settings.'
    };
  }
}

/**
 * Unified WhatsApp outbound message dispatcher
 * Automatically routes to Linked Device or Meta Cloud API depending on active connection
 */
export async function sendUnifiedWhatsAppMessage({
  to,
  text,
  replyToMessageId = null,
  phoneNumberId = null,
  db = null
}) {
  const currentProvider = db?.whatsapp?.provider || (db?.whatsapp?.connectionType);

  // 1. If Linked Device is connected or selected, send via Baileys socket
  if (currentProvider === 'baileys_linked_device') {
    try {
      const { sendLinkedDeviceMessage, linkedDeviceState } = await import('./linkedDeviceService.js');
      if (linkedDeviceState.status === 'connected' && linkedDeviceState.activeSocket) {
        return await sendLinkedDeviceMessage({ to, text });
      }
    } catch (e) {
      console.warn('[Unified Outbound] Failed to dispatch via Linked Device:', e.message);
    }
  }

  // 2. Otherwise default to official Meta Cloud API
  return await sendWhatsAppMessage({
    to,
    text,
    replyToMessageId,
    phoneNumberId,
    db
  });
}

/**
 * Ingest and process parsed webhook data into FlowPilot AI database
 * Executes full pipeline: Inbound -> Grounded AI -> WhatsApp Cloud API Outbound
 */
export async function handleWhatsAppWebhookEvent({ parsedEvent, db, writeDb }) {
  if (!parsedEvent || !parsedEvent.isWhatsAppEvent) {
    return { processedMessages: 0, processedStatuses: 0 };
  }

  diagnosticState.lastWebhookReceivedAt = new Date().toISOString();
  let processedMessages = 0;
  let processedStatuses = 0;
  let dbChanged = false;

  // 1. Sync WhatsApp phone number ID dynamically from Meta webhook
  if (parsedEvent.phoneNumberId) {
    if (!db.whatsapp.phoneNumberId || db.whatsapp.status !== 'connected') {
      db.whatsapp.status = 'connected';
      db.whatsapp.phoneNumberId = parsedEvent.phoneNumberId;
      if (parsedEvent.displayPhoneNumber) {
        db.whatsapp.phoneNumber = parsedEvent.displayPhoneNumber;
      }
      db.whatsapp.webhookVerified = true;
      db.whatsapp.lastConnectedAt = new Date().toISOString();
      dbChanged = true;
    }
  }

  // 2. Process incoming customer messages
  for (const msg of parsedEvent.messages) {
    const correlationId = 'corr_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6);

    // Prevent duplicate processing of the same wamid
    if (isDuplicateMessage(msg.id)) {
      addDiagnosticLog('info', 'dedup', `[${correlationId}] Duplicate wamid ${msg.id} ignored`);
      continue;
    }

    const rawFrom = normalizeRawPhone(msg.from);
    const formattedPhone = formatPhoneNumber(rawFrom);
    const contactProfileName = parsedEvent.contacts.get(rawFrom) || '';

    addDiagnosticLog('info', 'inbound', `[${correlationId}] Inbound message from ${rawFrom} (${contactProfileName || 'Customer'}): "${msg.body}"`, {
      wamid: msg.id,
      correlationId
    });

    diagnosticState.totalInboundProcessed++;
    diagnosticState.lastIncomingMessage = {
      timestamp: new Date().toISOString(),
      from: rawFrom,
      contactName: contactProfileName,
      body: msg.body,
      wamid: msg.id,
      correlationId
    };

    // Locate or create conversation
    let conversation = (db.conversations || []).find(c => {
      const cleanExisting = normalizeRawPhone(c.rawPhone || c.phoneNumber || '');
      const cleanIncoming = rawFrom;
      return cleanExisting === cleanIncoming ||
             (cleanExisting.length >= 10 && cleanIncoming.endsWith(cleanExisting)) ||
             (cleanIncoming.length >= 10 && cleanExisting.endsWith(cleanIncoming));
    });

    const timeStr = new Date(msg.timestamp * 1000).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });

    const incomingMsgObj = {
      id: msg.id,
      sender: 'customer',
      text: msg.body,
      timestamp: timeStr,
      deliveryStatus: 'read',
      rawWamid: msg.id,
      correlationId,
      receivedAt: new Date(msg.timestamp * 1000).toISOString()
    };

    if (!conversation) {
      const displayName = contactProfileName || `WhatsApp (${formattedPhone.slice(-4) || rawFrom.slice(-4)})`;
      conversation = {
        id: 'conv-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
        contactName: displayName,
        phoneNumber: formattedPhone || 'Phone number unavailable',
        rawPhone: rawFrom,
        whatsappId: rawFrom,
        status: 'new',
        needsAttention: true,
        isHumanAssigned: false,
        assignedTo: 'AI Assistant',
        lastMessagePreview: msg.body,
        lastMessageTime: timeStr,
        messages: [incomingMsgObj]
      };
      if (!db.conversations) db.conversations = [];
      db.conversations.unshift(conversation);
    } else {
      // Always update and maintain accurate phone identifiers on existing conversations
      if (!conversation.phoneNumber || conversation.phoneNumber === 'Phone number unavailable') {
        conversation.phoneNumber = formattedPhone || 'Phone number unavailable';
      }
      if (!conversation.rawPhone) {
        conversation.rawPhone = rawFrom;
      }
      conversation.whatsappId = rawFrom;

      if (!conversation.messages) conversation.messages = [];
      const alreadyPresent = conversation.messages.some(m => m.id === msg.id || m.rawWamid === msg.id);
      if (!alreadyPresent) {
        conversation.messages.push(incomingMsgObj);
        conversation.lastMessagePreview = msg.body;
        conversation.lastMessageTime = timeStr;
        conversation.needsAttention = true;
      }
      if (contactProfileName && (!conversation.contactName || conversation.contactName.startsWith('WhatsApp ('))) {
        conversation.contactName = contactProfileName;
      }
    }

    dbChanged = true;
    processedMessages++;

    // 3. Grounded AI Response Generation & Outbound Dispatch
    const autoReplyEnabled = db.automation?.autoReplyEnabled !== false;
    const isHumanAssigned = !!conversation.isHumanAssigned;

    if (!autoReplyEnabled) {
      addDiagnosticLog('info', 'automation', `[${correlationId}] Auto-reply is paused globally in Automation settings`);
      continue;
    }

    if (isHumanAssigned) {
      addDiagnosticLog('info', 'automation', `[${correlationId}] Auto-reply skipped: conversation assigned to human (${conversation.assignedTo})`);
      continue;
    }

    if (!msg.body) {
      addDiagnosticLog('warn', 'automation', `[${correlationId}] Inbound message has empty text body; skipping auto-reply`);
      continue;
    }

    // Check for WhatsApp Marketing Consent Keywords (STOP / UNSUBSCRIBE / START)
    const normalizedBody = msg.body.trim().toUpperCase();
    const isStopKeyword = /^(STOP|UNSUBSCRIBE|CANCEL|OPT[\s_-]?OUT|ROK|BAND\s*KARO)$/i.test(normalizedBody);
    const isStartKeyword = /^(START|UNSTOP|SUBSCRIBE|OPT[\s_-]?IN|CHALU\s*KARO)$/i.test(normalizedBody);

    if (isStopKeyword) {
      addDiagnosticLog('info', 'marketing_consent', `[${correlationId}] Received unsubscribe keyword "${msg.body}" from ${rawFrom}. Updating consent to opted_out.`);
      await optOutCustomer(rawFrom, `Customer replied ${normalizedBody} via WhatsApp`);
      if (Array.isArray(db?.marketingCustomers)) {
        const cleanId = String(rawFrom).replace(/\D/g, '');
        for (const c of db.marketingCustomers) {
          const custClean = String(c.phoneNumber || c.rawPhone || '').replace(/\D/g, '');
          if (c.rawPhone === cleanId || custClean === cleanId || custClean.endsWith(cleanId) || cleanId.endsWith(custClean)) {
            c.consentStatus = 'opted_out';
            c.consentSource = `Customer replied ${normalizedBody} via WhatsApp`;
          }
        }
      }

      const bizName = db.business?.name || 'our business';
      const optOutReply = `You have been successfully unsubscribed from promotional updates from ${bizName}. You will no longer receive marketing messages. Reply START at any time to opt back in.`;

      const outboundResult = await sendWhatsAppMessage({
        to: rawFrom,
        text: optOutReply,
        replyToMessageId: msg.id,
        db
      });

      const optOutMsgObj = {
        id: 'msg-' + Date.now(),
        sender: 'ai',
        text: optOutReply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        deliveryStatus: outboundResult.success ? 'sent' : 'failed',
        groundedIn: 'Consent System',
        correlationId
      };
      conversation.messages.push(optOutMsgObj);
      conversation.lastMessagePreview = optOutReply;
      dbChanged = true;
      continue;
    }

    if (isStartKeyword) {
      addDiagnosticLog('info', 'marketing_consent', `[${correlationId}] Received subscribe keyword "${msg.body}" from ${rawFrom}. Updating consent to opted_in.`);
      const customers = await getMarketingCustomers();
      for (const c of customers) {
        const custClean = String(c.phoneNumber || c.rawPhone || '').replace(/\D/g, '');
        if (c.rawPhone === rawFrom || custClean === rawFrom || custClean.endsWith(rawFrom) || rawFrom.endsWith(custClean)) {
          await updateMarketingCustomer(c.id, {
            consentStatus: 'opted_in',
            consentSource: 'Customer WhatsApp START keyword',
            consentTimestamp: new Date().toISOString()
          });
        }
      }
      if (Array.isArray(db?.marketingCustomers)) {
        const cleanId = String(rawFrom).replace(/\D/g, '');
        for (const c of db.marketingCustomers) {
          const custClean = String(c.phoneNumber || c.rawPhone || '').replace(/\D/g, '');
          if (c.rawPhone === cleanId || custClean === cleanId || custClean.endsWith(cleanId) || cleanId.endsWith(custClean)) {
            c.consentStatus = 'opted_in';
            c.consentSource = 'Customer WhatsApp START keyword';
            c.consentTimestamp = new Date().toISOString();
          }
        }
      }

      const bizName = db.business?.name || 'our business';
      const optInReply = `Welcome back! You have successfully re-subscribed to promotional updates and special offers from ${bizName}. Reply STOP at any time to unsubscribe.`;

      const outboundResult = await sendWhatsAppMessage({
        to: rawFrom,
        text: optInReply,
        replyToMessageId: msg.id,
        db
      });

      const optInMsgObj = {
        id: 'msg-' + Date.now(),
        sender: 'ai',
        text: optInReply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        deliveryStatus: outboundResult.success ? 'sent' : 'failed',
        groundedIn: 'Consent System',
        correlationId
      };
      conversation.messages.push(optInMsgObj);
      conversation.lastMessagePreview = optInReply;
      dbChanged = true;
      continue;
    }

    // Call Grounded AI Engine
    addDiagnosticLog('info', 'ai_pipeline', `[${correlationId}] Generating grounded AI response for query: "${msg.body}"`);

    let aiResult;
    try {
      aiResult = await generateGroundedAiResponse({
        userQuery: msg.body,
        knowledgeBase: db.knowledgeBase || [],
        business: db.business || {},
        conversationHistory: conversation.messages || [],
        currentMessageId: msg.id
      });
    } catch (aiErr) {
      addDiagnosticLog('error', 'ai_pipeline', `[${correlationId}] AI generation exception: ${aiErr.message}`);
      const bizName = db.business?.name && db.business.name.trim() ? db.business.name.trim() : '';
      aiResult = {
        replyText: `Hello! Thanks for reaching out${bizName ? ` to ${bizName}` : ''}. We received your message and our team will get back to you shortly.`,
        matchedKbTitle: null,
        source: 'error_fallback',
        confidence: 0.5,
        model: process.env.OPENROUTER_MODEL || 'openrouter/free'
      };
    }

    diagnosticState.lastAiResult = {
      timestamp: new Date().toISOString(),
      correlationId,
      query: msg.body,
      replyText: aiResult.replyText,
      source: aiResult.source,
      provider: aiResult.provider || (aiResult.source === 'openrouter' ? 'OpenRouter' : 'Local Rules Engine'),
      model: aiResult.model || process.env.OPENROUTER_MODEL || 'openrouter/free',
      upstreamModel: aiResult.upstreamModel || null,
      confidence: aiResult.confidence,
      matchedKbTitle: aiResult.matchedKbTitle,
      reasoningDetailsCount: aiResult.reasoningDetails?.length || 0,
      attempts: aiResult.attempts || 1
    };

    addDiagnosticLog('info', 'ai_pipeline', `[${correlationId}] AI generated reply [${aiResult.source}, model ${aiResult.model || 'openrouter/free'}, confidence ${aiResult.confidence}]: "${aiResult.replyText}"`);

    // Check confidence threshold for human escalation
    const confidenceThreshold = db.automation?.confidenceThreshold || 0.70;
    let finalReplyText = aiResult.replyText;
    let isEscalated = false;

    if (aiResult.confidence < confidenceThreshold) {
      isEscalated = true;
      conversation.isHumanAssigned = true;
      conversation.assignedTo = 'Human Staff (Escalated)';
      conversation.needsAttention = true;
      finalReplyText = `Hello! Thank you for messaging ${db.business?.name || 'us'}. I am connecting you with one of our staff members who will assist you with this directly.`;
      addDiagnosticLog('warn', 'escalation', `[${correlationId}] Confidence ${aiResult.confidence} below threshold ${confidenceThreshold}. Escalating to human.`);
    }

    // Deduplication check: Ensure outbound reply for this message is sent only once
    const outboundReplyKey = `reply_to_${msg.id}`;
    if (isDuplicateMessage(outboundReplyKey)) {
      addDiagnosticLog('info', 'dedup', `[${correlationId}] Outbound reply for incoming wamid ${msg.id} was already dispatched; skipping duplicate.`);
      continue;
    }

    // Send the reply through official Meta WhatsApp Cloud API
    const targetPhoneId = parsedEvent.phoneNumberId || db.whatsapp.phoneNumberId;
    const sendResult = await sendWhatsAppMessage({
      to: rawFrom,
      text: finalReplyText,
      replyToMessageId: msg.id,
      phoneNumberId: targetPhoneId,
      db
    });

    const replyTimeStr = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });

    const replyMsgObj = {
      id: sendResult.messageId || 'msg-' + Date.now(),
      sender: 'ai',
      text: finalReplyText,
      timestamp: replyTimeStr,
      deliveryStatus: sendResult.success ? 'sent' : 'failed',
      groundedIn: aiResult.matchedKbTitle || (isEscalated ? 'Human Handover' : 'Business Knowledge Base'),
      aiConfidence: aiResult.confidence,
      aiSource: aiResult.source,
      aiModel: aiResult.model || process.env.OPENROUTER_MODEL || 'openrouter/free',
      upstreamModel: aiResult.upstreamModel || null,
      reasoningDetails: aiResult.reasoningDetails || null,
      correlationId,
      errorCode: sendResult.code || null,
      errorRecommendation: sendResult.recommendation || null,
      sentAt: new Date().toISOString()
    };

    conversation.messages.push(replyMsgObj);
    conversation.lastMessagePreview = finalReplyText;
    conversation.lastMessageTime = replyTimeStr;
    dbChanged = true;

    if (!sendResult.success) {
      addDiagnosticLog('error', 'outbound', `[${correlationId}] Outbound reply to ${rawFrom} failed: ${sendResult.error}`, {
        code: sendResult.code,
        recommendation: sendResult.recommendation
      });
    } else {
      addDiagnosticLog('info', 'outbound', `[${correlationId}] Automatic AI reply delivered to ${rawFrom} (wamid: ${sendResult.messageId})`);
    }
  }

  // 4. Process delivery statuses (sent, delivered, read, failed)
  for (const status of parsedEvent.statuses) {
    if (!status.id) continue;
    let found = false;

    for (const conv of (db.conversations || [])) {
      for (const m of (conv.messages || [])) {
        if (m.id === status.id || m.rawWamid === status.id) {
          m.deliveryStatus = status.status;
          if (status.status === 'delivered') m.deliveredAt = new Date(status.timestamp * 1000).toISOString();
          if (status.status === 'read') m.readAt = new Date(status.timestamp * 1000).toISOString();
          if (status.status === 'failed' && status.errors) {
            m.error = status.errors[0]?.message || 'Delivery failed';
          }
          found = true;
          dbChanged = true;
          processedStatuses++;
          break;
        }
      }
      if (found) break;
    }
  }

  if (dbChanged && typeof writeDb === 'function') {
    await writeDb(db);
  }

  return {
    processedMessages,
    processedStatuses
  };
}
