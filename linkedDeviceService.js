import QRCode from 'qrcode';
import pino from 'pino';
import makeWASocket, { DisconnectReason } from '@whiskeysockets/baileys';
import { usePersistentAuthState, clearSessionAuth, hasSavedSession, getSafeAuthDir } from './persistentAuthStore.js';
import { generateGroundedAiResponse } from './aiService.js';
import { formatPhoneNumber, normalizeRawPhone, isDuplicateMessage } from './whatsappService.js';
import { optOutCustomer, getMarketingCustomers, updateMarketingCustomer } from './database/marketingDb.js';

// Multi-session state store (maps sessionId -> session state)
const activeSessions = new Map();

/**
 * Returns or initializes the state object for a given sessionId
 */
export function getSessionState(sessionId = 'default') {
  const cleanId = String(sessionId || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
  let session = activeSessions.get(cleanId);
  if (!session) {
    session = {
      sessionId: cleanId,
      status: 'idle', // 'idle' | 'initializing' | 'qr_ready' | 'pairing_code_ready' | 'connected' | 'disconnected' | 'logged_out'
      qrRaw: null,
      qrDataUrl: null,
      qrGeneratedAt: null,
      qrExpiresAt: null,
      pairingCode: null,
      connectedPhone: null,
      connectedName: null,
      connectedJid: null,
      platform: 'WhatsApp Multi-Device',
      lastConnectedAt: null,
      lastError: null,
      reconnectAttempts: 0,
      activeSocket: null,
      isExplicitLogout: false
    };
    activeSessions.set(cleanId, session);
  }
  return session;
}

// Global linked device state proxy for backwards compatibility with default session
export const linkedDeviceState = new Proxy({}, {
  get(target, prop) {
    const session = getSessionState('default');
    return session[prop];
  },
  set(target, prop, value) {
    const session = getSessionState('default');
    session[prop] = value;
    return true;
  }
});

// Architecture inspired by whatsapp-automation reference:
// - Sequential chat queuing prevents race conditions
// - Timestamp filtering ignores historical backlog
// - Anti-spam cooldown prevents message loops
// - Live auto-reply rules & global fallback
const startedAt = Math.floor(Date.now() / 1000);
const busyChats = new Set();
const chatQueues = new Map();
const lastReplies = new Map();

// Global DB access hooks set by server.js
let globalDbReader = null;
let globalDbWriter = null;

export function configureLinkedDeviceHooks({ readDb, writeDb }) {
  globalDbReader = readDb;
  globalDbWriter = writeDb;
}

/**
 * Returns current Linked Device auto-reply configuration & rules
 * (Mirroring whatsapp-automation state architecture)
 */
export function getLinkedDeviceSettings() {
  const isConnected = linkedDeviceState.status === 'connected' && !!linkedDeviceState.activeSocket;
  const dbReader = globalDbReader;
  let db = null;
  if (typeof dbReader === 'function') {
    try {
      db = dbReader();
    } catch (e) {}
  }

  const automation = db?.automation || {};
  const linked = db?.linkedDevice || {};

  return {
    status: isConnected ? 'ready' : (linkedDeviceState.status || 'disconnected'),
    connectionError: linkedDeviceState.lastError || '',
    rules: linked.autoReplies || automation.autoReplies || {},
    settings: {
      autoReplyToAll: linked.autoReplyToAll ?? automation.autoReplyToAll ?? true,
      defaultReply: linked.defaultReply || automation.welcomeMessage || "Thanks for your message! Our team will get back to you soon.",
      replyDelay: linked.replyDelay ?? 2000,
      logMessages: linked.logMessages ?? true
    },
    ai: {
      enabled: linked.aiEnabled ?? automation.autoReplyEnabled ?? true,
      instructions: linked.aiInstructions || automation.aiInstructions || '',
      cooldownMs: linked.cooldownMs ?? 5000
    }
  };
}

/**
 * Updates Linked Device auto-reply configuration & rules
 */
export async function updateLinkedDeviceSettings(newSettings = {}) {
  const dbReader = globalDbReader;
  const dbWriter = globalDbWriter;
  if (typeof dbReader !== 'function' || typeof dbWriter !== 'function') {
    return { success: false, message: 'Database hooks not configured.' };
  }

  const db = await dbReader();
  if (!db.linkedDevice) db.linkedDevice = {};
  if (!db.automation) db.automation = {};

  if (newSettings.rules !== undefined) {
    db.linkedDevice.autoReplies = newSettings.rules;
    db.automation.autoReplies = newSettings.rules;
  }
  if (newSettings.settings) {
    if (newSettings.settings.autoReplyToAll !== undefined) {
      db.linkedDevice.autoReplyToAll = !!newSettings.settings.autoReplyToAll;
      db.automation.autoReplyToAll = !!newSettings.settings.autoReplyToAll;
    }
    if (newSettings.settings.defaultReply !== undefined) {
      db.linkedDevice.defaultReply = String(newSettings.settings.defaultReply);
      db.automation.welcomeMessage = String(newSettings.settings.defaultReply);
    }
    if (newSettings.settings.replyDelay !== undefined) {
      db.linkedDevice.replyDelay = Number(newSettings.settings.replyDelay) || 0;
    }
    if (newSettings.settings.logMessages !== undefined) {
      db.linkedDevice.logMessages = !!newSettings.settings.logMessages;
    }
  }
  if (newSettings.ai) {
    if (newSettings.ai.enabled !== undefined) {
      db.linkedDevice.aiEnabled = !!newSettings.ai.enabled;
      db.automation.autoReplyEnabled = !!newSettings.ai.enabled;
    }
    if (newSettings.ai.instructions !== undefined) {
      db.linkedDevice.aiInstructions = String(newSettings.ai.instructions);
      db.automation.aiInstructions = String(newSettings.ai.instructions);
    }
    if (newSettings.ai.cooldownMs !== undefined) {
      db.linkedDevice.cooldownMs = Number(newSettings.ai.cooldownMs) || 0;
    }
  }

  await dbWriter(db);
  return { success: true, settings: getLinkedDeviceSettings() };
}

/**
 * Returns chat summaries for linked device UI dashboard
 */
export async function getLinkedDeviceChatSummaries() {
  const dbReader = globalDbReader;
  if (typeof dbReader !== 'function') return [];
  const db = await dbReader();
  const convs = db?.conversations || [];
  return convs.map(c => {
    const lastMsg = (c.messages || []).at(-1);
    return {
      id: c.id,
      name: c.contactName || c.phoneNumber || 'Unknown',
      number: c.rawPhone || c.phoneNumber,
      preview: c.lastMessagePreview || lastMsg?.text || '',
      timestamp: c.lastMessageTime || lastMsg?.timestamp || '',
      unread: c.needsAttention ? 1 : 0
    };
  });
}

/**
 * Returns current Linked Device public status
 */
export function getLinkedDeviceStatus(sessionId = 'default') {
  const session = getSessionState(sessionId);
  const isConnected = session.status === 'connected' && !!session.activeSocket;
  const isQrActive = session.status === 'qr_ready' && !!session.qrDataUrl && (session.qrExpiresAt > Date.now());

  return {
    status: isConnected ? 'connected' : (isQrActive ? 'qr_ready' : session.status),
    isConnected,
    isQrReady: isQrActive,
    qrDataUrl: isQrActive ? session.qrDataUrl : null,
    qrExpiresInSeconds: isQrActive ? Math.max(0, Math.round((session.qrExpiresAt - Date.now()) / 1000)) : 0,
    pairingCode: session.pairingCode,
    connectedPhone: session.connectedPhone,
    connectedName: session.connectedName,
    platform: session.platform || 'WhatsApp Multi-Device',
    lastConnectedAt: session.lastConnectedAt,
    lastError: session.lastError
  };
}

/**
 * Extract plain text body from incoming Baileys WAMessage
 */
export function extractMessageBody(message) {
  if (!message) return '';
  if (message.conversation) return message.conversation;
  if (message.extendedTextMessage?.text) return message.extendedTextMessage.text;
  if (message.imageMessage?.caption) return `[Image]: ${message.imageMessage.caption}`;
  if (message.videoMessage?.caption) return `[Video]: ${message.videoMessage.caption}`;
  if (message.documentMessage) {
    const fn = message.documentMessage.fileName || message.documentMessage.caption || '';
    return fn ? `[Document]: ${fn}` : '[Document received]';
  }
  if (message.buttonsResponseMessage?.selectedDisplayText) return message.buttonsResponseMessage.selectedDisplayText;
  if (message.listResponseMessage?.title) return message.listResponseMessage.title;
  if (message.templateButtonReplyMessage?.selectedDisplayText) return message.templateButtonReplyMessage.selectedDisplayText;
  if (message.audioMessage) return '[Voice Note / Audio received]';
  if (message.locationMessage) return `[Location]: ${message.locationMessage.degreesLatitude}, ${message.locationMessage.degreesLongitude}`;
  return '[Media message received]';
}

/**
 * Initializes or gets the active Baileys Linked Device session
 */
export async function startLinkedDeviceSession({ sessionId = 'default', forceNew = false } = {}) {
  const session = getSessionState(sessionId);

  // If already connected and not forcing new, return current state
  if (session.status === 'connected' && session.activeSocket && !forceNew) {
    return getLinkedDeviceStatus(sessionId);
  }

  // If already initializing, return current state
  if (session.status === 'initializing' && session.activeSocket && !forceNew) {
    return getLinkedDeviceStatus(sessionId);
  }

  // If force new, cleanly close previous socket and wipe auth
  if (forceNew) {
    try {
      if (session.activeSocket) {
        session.activeSocket.end?.();
        session.activeSocket = null;
      }
    } catch (e) {}
    try {
      await clearSessionAuth(sessionId);
    } catch (e) {}
    session.status = 'idle';
    session.qrRaw = null;
    session.qrDataUrl = null;
    session.pairingCode = null;
    session.connectedPhone = null;
    session.connectedName = null;
    session.connectedJid = null;
    session.lastError = null;
  }

  session.status = 'initializing';
  session.isExplicitLogout = false;

  try {
    const { state, saveCreds } = await usePersistentAuthState(sessionId);

    const sock = makeWASocket({
      auth: state,
      logger: pino({ level: 'silent' }),
      printQRInTerminal: false,
      browser: ['FlowPilot AI', 'Chrome', '1.0.0'],
      syncFullHistory: false,
      connectTimeoutMs: 60000,
      defaultQueryTimeoutMs: 60000,
      keepAliveIntervalMs: 30000
    });

    session.activeSocket = sock;

    // Save auth credentials whenever updated
    sock.ev.on('creds.update', saveCreds);

    // Connection updates: QR code, opened, closed
    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      // Handle QR code emission
      if (qr) {
        try {
          session.qrRaw = qr;
          session.qrDataUrl = await QRCode.toDataURL(qr, {
            margin: 2,
            scale: 8,
            color: { dark: '#0f172a', light: '#ffffff' }
          });
          session.qrGeneratedAt = new Date().toISOString();
          session.qrExpiresAt = Date.now() + 35000; // 35 seconds validity
          session.status = 'qr_ready';
          console.log(`[Linked Device - ${sessionId}] Fresh QR Code generated. Ready for mobile WhatsApp scan.`);
        } catch (qrErr) {
          console.error(`[Linked Device - ${sessionId}] Error rendering QR code:`, qrErr);
        }
      }

      // Handle Connection Opened
      if (connection === 'open') {
        const userJid = sock.user?.id || '';
        const rawPhone = userJid.split(':')[0] || userJid.split('@')[0];
        const formattedPhone = formatPhoneNumber(rawPhone);
        const pushName = sock.user?.name || 'My WhatsApp Business';

        session.status = 'connected';
        session.connectedPhone = formattedPhone || `+${rawPhone}`;
        session.connectedName = pushName;
        session.connectedJid = userJid;
        session.platform = 'WhatsApp Web Multi-Device';
        session.lastConnectedAt = new Date().toISOString();
        session.qrRaw = null;
        session.qrDataUrl = null;
        session.pairingCode = null;
        session.reconnectAttempts = 0;
        session.lastError = null;

        console.log(`[Linked Device - ${sessionId}] Successfully linked! Connected as ${formattedPhone} (${pushName})`);

        // Synchronize with database
        await syncConnectedStateToDb({
          phoneNumber: formattedPhone || `+${rawPhone}`,
          verifiedName: pushName,
          jid: userJid
        });
      }

      // Handle Connection Closed
      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const reason = lastDisconnect?.error?.output?.payload?.message || lastDisconnect?.error?.message;
        const isLoggedOut = statusCode === DisconnectReason.loggedOut;

        console.warn(`[Linked Device - ${sessionId}] Connection closed. Status code: ${statusCode}, Reason: ${reason}`);

        if (isLoggedOut || session.isExplicitLogout) {
          console.log(`[Linked Device - ${sessionId}] Device explicitly logged out from mobile WhatsApp.`);
          try {
            await clearSessionAuth(sessionId);
          } catch (e) {}
          session.status = 'logged_out';
          session.activeSocket = null;
          session.connectedPhone = null;
          session.connectedName = null;
          session.connectedJid = null;
          session.qrDataUrl = null;

          await syncDisconnectedStateToDb();
        } else {
          // Temporary drop, attempt reconnection if was previously connected
          session.status = 'disconnected';
          session.lastError = reason;
          if (session.reconnectAttempts < 5) {
            session.reconnectAttempts++;
            const delay = Math.min(3000 * session.reconnectAttempts, 15000);
            console.log(`[Linked Device - ${sessionId}] Attempting auto-reconnect in ${delay}ms (attempt ${session.reconnectAttempts}/5)...`);
            setTimeout(() => {
              startLinkedDeviceSession({ sessionId, forceNew: false }).catch(err => {
                console.warn(`[Linked Device - ${sessionId}] Auto-reconnect failed:`, err.message);
              });
            }, delay);
          }
        }
      }
    });

    // Handle Incoming Messages
    sock.ev.on('messages.upsert', async (event) => {
      await handleIncomingMessagesUpsert(sock, event);
    });

    return getLinkedDeviceStatus(sessionId);
  } catch (err) {
    session.status = 'disconnected';
    session.lastError = err.message;
    console.error(`[Linked Device - ${sessionId}] Failed to initialize Baileys session:`, err);
    throw err;
  }
}

/**
 * Request an 8-character pairing code for phone number pairing
 */
export async function requestLinkedDevicePairingCode(rawPhoneNumber, sessionId = 'default') {
  const cleanDigits = normalizeRawPhone(rawPhoneNumber);
  if (!cleanDigits || cleanDigits.length < 7) {
    throw new Error('A valid phone number with country code is required (e.g. +1 555-123-4567 or 919876543210).');
  }

  const session = getSessionState(sessionId);

  // If already connected, notify caller
  if (session.status === 'connected' && session.activeSocket) {
    return {
      success: true,
      alreadyConnected: true,
      phoneNumber: session.connectedPhone,
      message: 'WhatsApp session is already connected.'
    };
  }

  // Ensure session socket is initialized
  if (!session.activeSocket || session.status === 'idle' || session.status === 'disconnected') {
    await startLinkedDeviceSession({ sessionId, forceNew: true });
  }

  const sock = session.activeSocket;
  if (!sock) {
    throw new Error('Failed to create WhatsApp pairing session.');
  }

  try {
    // Wait brief moment for socket connection initialization
    await new Promise(r => setTimeout(r, 1200));
    const code = await sock.requestPairingCode(cleanDigits);
    // Format pairing code as XXXX-XXXX for crisp readability
    const formattedCode = code ? (code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code) : null;
    session.pairingCode = formattedCode;
    session.status = 'pairing_code_ready';
    return {
      success: true,
      pairingCode: formattedCode,
      phoneNumber: `+${cleanDigits}`,
      instructions: [
        'Open WhatsApp on your phone',
        'Go to Settings > Linked Devices > Link a Device',
        'Tap "Link with phone number instead" at the bottom',
        `Enter the 8-character code: ${formattedCode}`
      ]
    };
  } catch (err) {
    console.error(`[Linked Device - ${sessionId}] Error requesting pairing code:`, err);
    throw new Error('Pairing code request failed: ' + err.message);
  }
}

/**
 * Disconnect and unlink the device
 */
export async function disconnectLinkedDevice(sessionId = 'default') {
  const session = getSessionState(sessionId);
  session.isExplicitLogout = true;
  try {
    if (session.activeSocket) {
      try {
        await session.activeSocket.logout();
      } catch (e) {
        session.activeSocket.end?.();
      }
      session.activeSocket = null;
    }
  } catch (e) {}

  try {
    await clearSessionAuth(sessionId);
  } catch (e) {}

  session.status = 'disconnected';
  session.connectedPhone = null;
  session.connectedName = null;
  session.connectedJid = null;
  session.qrRaw = null;
  session.qrDataUrl = null;
  session.pairingCode = null;

  await syncDisconnectedStateToDb();

  return {
    success: true,
    status: 'disconnected',
    message: 'WhatsApp Linked Device unlinked successfully.'
  };
}

/**
 * Send an outbound text message via the active Linked Device socket
 */
export async function sendLinkedDeviceMessage({ to, text, sessionId = 'default' }) {
  const session = getSessionState(sessionId);
  if (session.status !== 'connected' || !session.activeSocket) {
    return {
      success: false,
      code: 'DEVICE_NOT_CONNECTED',
      error: 'WhatsApp Linked Device is not connected. Scan QR code to link device first.'
    };
  }

  const cleanDigits = normalizeRawPhone(to);
  if (!cleanDigits) {
    return {
      success: false,
      code: 'INVALID_RECIPIENT',
      error: 'Invalid recipient phone number.'
    };
  }

  const jid = `${cleanDigits}@s.whatsapp.net`;
  try {
    const result = await session.activeSocket.sendMessage(jid, { text });
    return {
      success: true,
      messageId: result?.key?.id || `ld-${Date.now()}`,
      to: cleanDigits,
      timestamp: new Date().toISOString()
    };
  } catch (err) {
    console.error(`[Linked Device - ${sessionId}] Outbound message to ${cleanDigits} failed:`, err);
    return {
      success: false,
      code: 'SEND_FAILED',
      error: err.message
    };
  }
}

/**
 * Handle incoming messages from Baileys events and run FlowPilot Grounded AI Engine
 * (Architecture referencing whatsapp-automation with sequential queues, cooldown, rules, delay)
 */
async function handleIncomingMessagesUpsert(sock, event) {
  const { messages } = event;
  if (!Array.isArray(messages) || messages.length === 0) return;

  const dbReader = globalDbReader;
  const dbWriter = globalDbWriter;

  for (const msg of messages) {
    // 1. Skip messages sent from self
    if (msg.key?.fromMe) continue;

    // 2. Skip messages timestamped before startup (anti-backlog from whatsapp-automation)
    const msgTimestamp = Number(msg.messageTimestamp) || 0;
    if (msgTimestamp > 0 && msgTimestamp < startedAt) {
      continue;
    }

    const remoteJid = msg.key?.remoteJid || '';
    // Skip status broadcasts or group messages if not direct chat
    if (!remoteJid || remoteJid === 'status@broadcast' || remoteJid.endsWith('@g.us')) continue;

    const messageId = msg.key?.id;
    if (isDuplicateMessage(messageId)) continue;

    const textBody = extractMessageBody(msg.message);
    if (!textBody || !textBody.trim()) continue;

    const rawFrom = normalizeRawPhone(remoteJid);
    const chatId = remoteJid;

    // 3. Serialize messages per chat via chatQueues (prevents race conditions)
    const previous = chatQueues.get(chatId) || Promise.resolve();
    const pending = previous.catch(() => {}).then(async () => {
      await processSingleIncomingMessage(sock, msg, rawFrom, chatId, messageId, textBody, dbReader, dbWriter);
    });
    chatQueues.set(chatId, pending);
    pending.finally(() => {
      if (chatQueues.get(chatId) === pending) chatQueues.delete(chatId);
    }).catch(err => console.error('[Linked Device] Message queue error:', err.message));
  }
}

/**
 * Process a single queued incoming message with auto-reply rules and AI
 */
async function processSingleIncomingMessage(sock, msg, rawFrom, chatId, messageId, textBody, dbReader, dbWriter) {
  const formattedPhone = formatPhoneNumber(rawFrom);
  const senderName = msg.pushName || `WhatsApp User (${formattedPhone.slice(-4) || rawFrom.slice(-4)})`;
  const correlationId = 'corr_ld_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6);

  console.log(`[Linked Device] Inbound message from ${rawFrom} (${senderName}): "${textBody}"`);

  let db = null;
  if (typeof dbReader === 'function') {
    try {
      db = await dbReader();
    } catch (e) {}
  }

  if (!db) return;

  // Locate or create conversation
  let conversation = (db.conversations || []).find(c => {
    const cleanExisting = normalizeRawPhone(c.rawPhone || c.phoneNumber || '');
    return cleanExisting === rawFrom ||
      (cleanExisting.length >= 10 && rawFrom.endsWith(cleanExisting)) ||
      (rawFrom.length >= 10 && cleanExisting.endsWith(rawFrom));
  });

  const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const incomingMsgObj = {
    id: messageId,
    sender: 'customer',
    text: textBody,
    timestamp: timeStr,
    deliveryStatus: 'read',
    rawWamid: messageId,
    source: 'baileys_linked_device',
    correlationId,
    receivedAt: new Date().toISOString()
  };

  if (!conversation) {
    conversation = {
      id: 'conv-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      contactName: senderName,
      phoneNumber: formattedPhone || 'Phone number unavailable',
      rawPhone: rawFrom,
      whatsappId: rawFrom,
      status: 'new',
      needsAttention: true,
      isHumanAssigned: false,
      assignedTo: 'AI Assistant',
      lastMessagePreview: textBody,
      lastMessageTime: timeStr,
      messages: [incomingMsgObj]
    };
    if (!db.conversations) db.conversations = [];
    db.conversations.unshift(conversation);
  } else {
    if (!conversation.phoneNumber || conversation.phoneNumber === 'Phone number unavailable') {
      conversation.phoneNumber = formattedPhone || 'Phone number unavailable';
    }
    if (!conversation.rawPhone) conversation.rawPhone = rawFrom;
    conversation.whatsappId = rawFrom;
    if (!conversation.messages) conversation.messages = [];
    conversation.messages.push(incomingMsgObj);
    conversation.lastMessagePreview = textBody;
    conversation.lastMessageTime = timeStr;
    conversation.needsAttention = true;
    if (senderName && (!conversation.contactName || conversation.contactName.startsWith('WhatsApp ('))) {
      conversation.contactName = senderName;
    }
  }

  // Check for Marketing Consent Keywords (STOP / START)
  const normalizedBody = textBody.trim().toUpperCase();
  const isStopKeyword = /^(STOP|UNSUBSCRIBE|CANCEL|OPT[\s_-]?OUT|ROK|BAND\s*KARO)$/i.test(normalizedBody);
  const isStartKeyword = /^(START|UNSTOP|SUBSCRIBE|OPT[\s_-]?IN|CHALU\s*KARO)$/i.test(normalizedBody);

  if (isStopKeyword) {
    await optOutCustomer(rawFrom, `Customer replied ${normalizedBody} via Linked Device`);
    const bizName = db.business?.name || 'our business';
    const optOutReply = `You have been successfully unsubscribed from promotional updates from ${bizName}. Reply START at any time to opt back in.`;
    await sock.sendMessage(chatId, { text: optOutReply });

    conversation.messages.push({
      id: 'msg-' + Date.now(),
      sender: 'ai',
      text: optOutReply,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      deliveryStatus: 'sent',
      groundedIn: 'Consent System'
    });
    conversation.lastMessagePreview = optOutReply;
    if (typeof dbWriter === 'function') await dbWriter(db);
    return;
  }

  if (isStartKeyword) {
    const customers = await getMarketingCustomers();
    for (const c of customers) {
      if (c.rawPhone === rawFrom || c.phoneNumber.includes(rawFrom)) {
        await updateMarketingCustomer(c.id, {
          consentStatus: 'opted_in',
          consentSource: 'Customer WhatsApp START keyword',
          consentTimestamp: new Date().toISOString()
        });
      }
    }
    const bizName = db.business?.name || 'our business';
    const optInReply = `Welcome back! You have successfully re-subscribed to promotional updates from ${bizName}. Reply STOP at any time to unsubscribe.`;
    await sock.sendMessage(chatId, { text: optInReply });

    conversation.messages.push({
      id: 'msg-' + Date.now(),
      sender: 'ai',
      text: optInReply,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      deliveryStatus: 'sent',
      groundedIn: 'Consent System'
    });
    conversation.lastMessagePreview = optInReply;
    if (typeof dbWriter === 'function') await dbWriter(db);
    return;
  }

  // If conversation is marked for human staff, do not auto-reply
  if (conversation.isHumanAssigned) {
    if (typeof dbWriter === 'function') await dbWriter(db);
    return;
  }

  // Anti-spam cooldown check (referencing whatsapp-automation)
  const cooldownMs = Number(db.linkedDevice?.cooldownMs ?? db.automation?.cooldownMs ?? 3000);
  const lastReplyTime = lastReplies.get(chatId) || 0;
  if (cooldownMs > 0 && (Date.now() - lastReplyTime < cooldownMs)) {
    console.log(`[Linked Device] ⏳ Reply skipped for ${rawFrom}: configured chat cooldown is active.`);
    if (typeof dbWriter === 'function') await dbWriter(db);
    return;
  }

  // Auto-Reply Rule Matching (referencing whatsapp-automation config.autoReplies)
  const autoReplies = db.linkedDevice?.autoReplies || db.automation?.autoReplies || {};
  let matchedRuleName = null;
  let ruleReplyText = null;

  for (const [ruleName, rule] of Object.entries(autoReplies)) {
    if (rule && rule.enabled !== false) {
      const ruleNum = normalizeRawPhone(String(rule.number || ''));
      if (ruleNum && (ruleNum === rawFrom || rawFrom.endsWith(ruleNum) || ruleNum.endsWith(rawFrom))) {
        matchedRuleName = ruleName;
        ruleReplyText = rule.reply;
        break;
      }
    }
  }

  // Check global auto-reply setting
  const autoReplyToAll = db.linkedDevice?.autoReplyToAll ?? db.automation?.autoReplyToAll ?? true;
  const aiEnabled = db.linkedDevice?.aiEnabled ?? db.automation?.autoReplyEnabled !== false;

  // If no contact rule and global auto reply disabled, stop here
  if (!matchedRuleName && !autoReplyToAll) {
    if (typeof dbWriter === 'function') await dbWriter(db);
    return;
  }

  let finalReplyText = '';
  let groundedSource = 'Auto-Reply';
  let aiConfidence = 1.0;
  let isEscalated = false;

  if (matchedRuleName && ruleReplyText) {
    // 1. Specific contact rule match
    finalReplyText = ruleReplyText;
    groundedSource = `Rule: ${matchedRuleName}`;
  } else if (aiEnabled) {
    // 2. AI Auto Reply Pipeline with Grounded Engine
    try {
      const customAiInstructions = db.linkedDevice?.aiInstructions || db.automation?.aiInstructions || '';
      const aiResult = await generateGroundedAiResponse({
        userQuery: textBody,
        knowledgeBase: db.knowledgeBase || [],
        business: db.business || {},
        conversationHistory: conversation.messages || [],
        currentMessageId: messageId,
        customInstructions: customAiInstructions
      });

      const confidenceThreshold = db.automation?.confidenceThreshold || 0.70;
      finalReplyText = aiResult.replyText;
      groundedSource = aiResult.matchedKbTitle || 'Business Knowledge Base';
      aiConfidence = aiResult.confidence;

      if (aiResult.confidence < confidenceThreshold) {
        isEscalated = true;
        conversation.isHumanAssigned = true;
        conversation.assignedTo = 'Human Staff (Escalated)';
        conversation.needsAttention = true;
        finalReplyText = `Hello! Thank you for messaging ${db.business?.name || 'us'}. I am connecting you with one of our staff members who will assist you directly.`;
        groundedSource = 'Human Handover';
      }
    } catch (aiErr) {
      const fallbackReply = db.linkedDevice?.defaultReply || db.automation?.defaultReply || db.automation?.welcomeMessage;
      const bizName = db.business?.name ? db.business.name.trim() : '';
      finalReplyText = fallbackReply || `Hello! Thanks for reaching out${bizName ? ` to ${bizName}` : ''}. We received your message and our team will get back to you shortly.`;
      groundedSource = 'Fallback Reply';
      aiConfidence = 0.5;
    }
  } else {
    // 3. Fixed default reply when AI disabled
    finalReplyText = db.linkedDevice?.defaultReply || db.automation?.defaultReply || db.automation?.welcomeMessage || 'Thanks for reaching out! We received your message.';
    groundedSource = 'Default Auto-Reply';
  }

  if (!finalReplyText) {
    if (typeof dbWriter === 'function') await dbWriter(db);
    return;
  }

  // Simulated typing / reply delay (referencing whatsapp-automation replyDelay)
  const replyDelay = Number(db.linkedDevice?.replyDelay ?? db.automation?.replyDelay ?? 1500);
  if (replyDelay > 0) {
    await new Promise(r => setTimeout(r, Math.min(replyDelay, 10000)));
  }

  // Dispatch reply via Baileys socket
  let outboundId = 'msg-' + Date.now();
  try {
    const sendResult = await sock.sendMessage(chatId, { text: finalReplyText });
    outboundId = sendResult?.key?.id || outboundId;
    lastReplies.set(chatId, Date.now());
    console.log(`[Linked Device] Auto-reply dispatched to ${rawFrom} (id: ${outboundId})`);
  } catch (sendErr) {
    console.error(`[Linked Device] Failed to send auto-reply to ${rawFrom}:`, sendErr);
  }

  const replyTimeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  conversation.messages.push({
    id: outboundId,
    sender: 'ai',
    text: finalReplyText,
    timestamp: replyTimeStr,
    deliveryStatus: 'sent',
    groundedIn: groundedSource,
    aiConfidence,
    source: 'baileys_linked_device',
    correlationId,
    sentAt: new Date().toISOString()
  });
  conversation.lastMessagePreview = finalReplyText;
  conversation.lastMessageTime = replyTimeStr;

  if (typeof dbWriter === 'function') {
    await dbWriter(db);
  }
}

/**
 * Synchronize connected Linked Device state into database & local cache
 */
async function syncConnectedStateToDb({ phoneNumber, verifiedName, jid }) {
  const dbReader = globalDbReader;
  const dbWriter = globalDbWriter;
  if (typeof dbReader !== 'function' || typeof dbWriter !== 'function') return;

  try {
    const db = await dbReader();
    if (!db.whatsapp) db.whatsapp = {};

    db.whatsapp.status = 'connected';
    db.whatsapp.connectionStatus = 'connected';
    db.whatsapp.connectionType = 'baileys_linked_device';
    db.whatsapp.provider = 'baileys_linked_device';
    db.whatsapp.phoneNumber = phoneNumber;
    db.whatsapp.verifiedName = verifiedName || db.business?.name || 'FlowPilot Linked Device';
    db.whatsapp.linkedJid = jid;
    db.whatsapp.qualityRating = 'CONNECTED (Linked Device)';
    db.whatsapp.messagingLimitTier = 'Multi-Device WhatsApp Web (Standard)';
    db.whatsapp.lastConnectedAt = new Date().toISOString();

    if (db.user) {
      db.user.onboardingCompleted = true;
      db.user.onboarding_completed = true;
      db.user.onboardingStatus = 'linked_device_connected';
      db.user.onboarding_status = 'linked_device_connected';
      db.user.onboardingSkipped = false;
    }

    await dbWriter(db);
  } catch (err) {
    console.warn('[Linked Device] Error syncing connected state to DB:', err.message);
  }
}

/**
 * Synchronize disconnected state into database
 */
async function syncDisconnectedStateToDb() {
  const dbReader = globalDbReader;
  const dbWriter = globalDbWriter;
  if (typeof dbReader !== 'function' || typeof dbWriter !== 'function') return;

  try {
    const db = await dbReader();
    if (!db.whatsapp) db.whatsapp = {};

    db.whatsapp.status = 'not_connected';
    db.whatsapp.connectionStatus = 'disconnected';
    db.whatsapp.lastDisconnectedAt = new Date().toISOString();

    await dbWriter(db);
  } catch (err) {
    console.warn('[Linked Device] Error syncing disconnected state to DB:', err.message);
  }
}

/**
 * Auto-restore previous Linked Device session on server reboot if creds exist
 */
export async function autoRestoreLinkedDeviceSession(sessionId = 'default') {
  const has = await hasSavedSession(sessionId);
  if (has) {
    console.log(`[Linked Device] Found existing auth credentials for session "${sessionId}". Restoring session...`);
    try {
      await startLinkedDeviceSession({ sessionId, forceNew: false });
    } catch (e) {
      console.warn(`[Linked Device] Auto-restore notice for "${sessionId}":`, e.message);
    }
  } else {
    console.log(`[Linked Device] No saved credentials found for "${sessionId}". Idle until user opens Link Device modal.`);
  }
}
