import { EventEmitter } from 'node:events';
import QRCode from 'qrcode';
import pino from 'pino';
import makeWASocket, { DisconnectReason, fetchLatestWaWebVersion } from '@whiskeysockets/baileys';
import { usePersistentAuthState, clearSessionAuth, hasSavedSession, getSafeAuthDir } from './persistentAuthStore.js';
import { generateGroundedAiResponse } from './aiService.js';
import { formatPhoneNumber, normalizeRawPhone, isDuplicateMessage } from './whatsappService.js';
import { getSqliteDb } from './database/db.js';

// Multi-session state store (maps sessionId -> session state)
const activeSessions = new Map();
const sessionEvents = new EventEmitter();
sessionEvents.setMaxListeners(100);

const WA_WEB_FALLBACK_VERSION = [2, 3000, 1057592915];
const WA_WEB_VERSION_TTL_MS = 6 * 60 * 60 * 1000;
let cachedWaWebVersion = null;
let cachedWaWebVersionAt = 0;

async function resolveWaWebVersion(forceRefresh = false) {
  if (
    !forceRefresh &&
    Array.isArray(cachedWaWebVersion) &&
    cachedWaWebVersion.length === 3 &&
    Date.now() - cachedWaWebVersionAt < WA_WEB_VERSION_TTL_MS
  ) {
    return cachedWaWebVersion;
  }

  try {
    const res = await fetchLatestWaWebVersion({ timeout: 8000 });
    if (res?.isLatest && Array.isArray(res?.version) && res.version.length === 3) {
      cachedWaWebVersion = res.version;
      cachedWaWebVersionAt = Date.now();
      return cachedWaWebVersion;
    }
    if (res?.error) {
      console.warn('[Linked Device] fetchLatestWaWebVersion returned non-latest fallback:', res.error?.message || res.error);
    }
  } catch (err) {
    console.warn('[Linked Device] fetchLatestWaWebVersion failed:', err?.message || err);
  }

  return cachedWaWebVersion || WA_WEB_FALLBACK_VERSION;
}

function normalizeSessionId(sessionId = 'default') {
  return String(sessionId || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
}

/**
 * Returns or initializes the state object for a given sessionId
 */
export function getSessionState(sessionId = 'default') {
  const cleanId = normalizeSessionId(sessionId);
  let session = activeSessions.get(cleanId);
  if (!session) {
    session = {
      sessionId: cleanId,
      status: 'idle', // 'idle' | 'initializing' | 'qr_ready' | 'qr_expired' | 'pairing_code_ready' | 'connected' | 'disconnected' | 'logged_out' | 'error'
      qrRaw: null,
      qrDataUrl: null,
      qrGeneratedAt: null,
      qrExpiresAt: null,
      initializingStartedAt: null,
      initTimeout: null,
      reconnectTimer: null,
      socketGeneration: 0,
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

function teardownSocket(session, targetSocket) {
  const sock = targetSocket || session?.activeSocket;
  if (!sock) return;
  try {
    sock.ev?.removeAllListeners?.('connection.update');
    sock.ev?.removeAllListeners?.('creds.update');
    sock.ev?.removeAllListeners?.('messages.upsert');
    sock.ev?.removeAllListeners?.();
  } catch (e) {}
  try {
    sock.ws?.close?.();
  } catch (e) {}
  try {
    sock.end?.(undefined);
  } catch (e) {}
  if (session && session.activeSocket === sock) {
    session.activeSocket = null;
  }
}

function mapSessionStatus(resolvedStatus) {
  if (resolvedStatus === 'initializing') return 'generating';
  if (resolvedStatus === 'error') return 'failed';
  return resolvedStatus;
}

function getSessionStatusMessage(payload) {
  switch (payload.status) {
    case 'initializing':
      return 'Generating QR Code...';
    case 'qr_ready':
      return 'QR Code ready — scan with WhatsApp';
    case 'qr_expired':
      return 'QR Code expired — refreshing...';
    case 'pairing_code_ready':
      return 'Pairing code ready';
    case 'connected':
      return payload.connectedPhone
        ? `Connected (${payload.connectedPhone})`
        : 'WhatsApp Connected';
    case 'error':
      return payload.lastError || 'QR generation failed';
    case 'logged_out':
    case 'disconnected':
      return 'Disconnected';
    default:
      return 'Initializing session';
  }
}

function syncSessionSnapshotToSqlite(sessionId, payload) {
  try {
    const db = getSqliteDb();
    if (!db) return;

    const cleanId = normalizeSessionId(sessionId);
    const mappedStatus = mapSessionStatus(payload.status);
    const nowIso = new Date().toISOString();

    db.prepare(`
      INSERT INTO whatsapp_sessions (
        session_id, status, raw_status, status_message, is_connected, is_qr_ready,
        qr_data_url, qr_base64, qr_expires_in_seconds, qr_expires_at, pairing_code,
        connected_phone, connected_name, last_error, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(session_id) DO UPDATE SET
        status = excluded.status,
        raw_status = excluded.raw_status,
        status_message = excluded.status_message,
        is_connected = excluded.is_connected,
        is_qr_ready = excluded.is_qr_ready,
        qr_data_url = excluded.qr_data_url,
        qr_base64 = excluded.qr_base64,
        qr_expires_in_seconds = excluded.qr_expires_in_seconds,
        qr_expires_at = excluded.qr_expires_at,
        pairing_code = excluded.pairing_code,
        connected_phone = COALESCE(excluded.connected_phone, whatsapp_sessions.connected_phone),
        connected_name = COALESCE(excluded.connected_name, whatsapp_sessions.connected_name),
        last_error = excluded.last_error,
        updated_at = excluded.updated_at
    `).run(
      cleanId,
      mappedStatus,
      payload.status || null,
      getSessionStatusMessage(payload),
      payload.isConnected ? 1 : 0,
      payload.isQrReady ? 1 : 0,
      payload.qrDataUrl || null,
      payload.qrBase64 || null,
      Number(payload.qrExpiresInSeconds) || 0,
      payload.qrExpiresAt ?? null,
      payload.pairingCode || null,
      payload.connectedPhone || null,
      payload.connectedName || null,
      payload.lastError || null,
      nowIso
    );
  } catch (err) {
    console.warn(`[Linked Device - ${sessionId}] SQLite session sync skipped:`, err?.message || err);
  }
}

function emitSessionStatus(sessionId) {
  const cleanId = normalizeSessionId(sessionId);
  const snapshot = getLinkedDeviceStatus(cleanId);
  sessionEvents.emit(`update:${cleanId}`, snapshot);
  syncSessionSnapshotToSqlite(cleanId, snapshot);
}

export function subscribeLinkedDeviceEvents(sessionId = 'default', listener) {
  const cleanId = normalizeSessionId(sessionId);
  const eventName = `update:${cleanId}`;
  sessionEvents.on(eventName, listener);
  return () => {
    sessionEvents.off(eventName, listener);
  };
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
  const isQrExpired = session.status === 'qr_ready' && (!session.qrDataUrl || session.qrExpiresAt <= Date.now());
  const resolvedStatus = isConnected
    ? 'connected'
    : isQrActive
      ? 'qr_ready'
      : isQrExpired
        ? 'qr_expired'
        : session.status;

  const qrDataUrl = isQrActive ? session.qrDataUrl : null;
  const qrBase64 = qrDataUrl && qrDataUrl.includes(',') ? qrDataUrl.split(',')[1] : qrDataUrl;

  return {
    status: resolvedStatus,
    isConnected,
    isQrReady: isQrActive,
    qrDataUrl,
    qrBase64,
    qrExpiresInSeconds: isQrActive ? Math.max(0, Math.round((session.qrExpiresAt - Date.now()) / 1000)) : 0,
    qrExpiresAt: isQrActive ? session.qrExpiresAt : null,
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

  // If already has an active unexpired QR and not forcing new, return immediately
  if (session.status === 'qr_ready' && session.qrDataUrl && session.qrExpiresAt > Date.now() && !forceNew) {
    return getLinkedDeviceStatus(sessionId);
  }

  // If already initializing recently (< 20s) and socket exists, return current state
  const isRecentlyInitializing =
    session.status === 'initializing' &&
    session.activeSocket &&
    session.initializingStartedAt &&
    Date.now() - session.initializingStartedAt < 20000;

  if (isRecentlyInitializing && !forceNew) {
    return getLinkedDeviceStatus(sessionId);
  }

  if (session.initTimeout) {
    clearTimeout(session.initTimeout);
    session.initTimeout = null;
  }
  if (session.reconnectTimer) {
    clearTimeout(session.reconnectTimer);
    session.reconnectTimer = null;
  }

  // Advance generation before tearing down old socket so stale close events are ignored
  const myGeneration = (session.socketGeneration || 0) + 1;
  session.socketGeneration = myGeneration;

  // Sever any previous Baileys socket and its event listeners cleanly
  if (session.activeSocket) {
    teardownSocket(session, session.activeSocket);
  }

  if (forceNew) {
    try {
      await clearSessionAuth(sessionId);
    } catch (e) {}
    session.status = 'idle';
    session.qrRaw = null;
    session.qrDataUrl = null;
    session.qrGeneratedAt = null;
    session.qrExpiresAt = null;
    session.pairingCode = null;
    session.connectedPhone = null;
    session.connectedName = null;
    session.connectedJid = null;
    session.lastError = null;
    session.reconnectAttempts = 0;
  }

  session.status = 'initializing';
  session.initializingStartedAt = Date.now();
  session.lastError = null;
  session.isExplicitLogout = false;
  emitSessionStatus(sessionId);

  // Guard against stuck handshake so UI never hangs indefinitely on "Generating QR Code..."
  session.initTimeout = setTimeout(() => {
    if (session.socketGeneration !== myGeneration) return;
    if (session.status === 'initializing') {
      console.warn(`[Linked Device - ${sessionId}] QR initialization timed out after 25s.`);
      session.status = 'error';
      session.lastError = 'QR generation timed out while contacting WhatsApp. Please retry.';
      teardownSocket(session, session.activeSocket);
      emitSessionStatus(sessionId);
    }
  }, 25000);

  try {
    const [{ state, saveCreds }, waVersion] = await Promise.all([
      usePersistentAuthState(sessionId),
      resolveWaWebVersion(forceNew)
    ]);

    // If a newer forceNew/disconnect superseded us while awaiting auth state, abort cleanly
    if (session.socketGeneration !== myGeneration) {
      return getLinkedDeviceStatus(sessionId);
    }

    const sock = makeWASocket({
      version: waVersion,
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
    sock.ev.on('creds.update', () => {
      if (session.socketGeneration !== myGeneration || session.activeSocket !== sock) return;
      saveCreds();
    });

    // Connection updates: QR code, opened, closed
    sock.ev.on('connection.update', async (update) => {
      if (session.socketGeneration !== myGeneration || session.activeSocket !== sock) {
        return;
      }

      const { connection, lastDisconnect, qr } = update;

      // Handle QR code emission
      if (qr) {
        if (session.initTimeout) {
          clearTimeout(session.initTimeout);
          session.initTimeout = null;
        }
        try {
          session.qrRaw = qr;
          session.qrDataUrl = await QRCode.toDataURL(qr, {
            margin: 2,
            scale: 10,
            color: { dark: '#0B0F0D', light: '#ffffff' }
          });
          if (session.socketGeneration !== myGeneration || session.activeSocket !== sock) {
            return;
          }
          session.qrGeneratedAt = new Date().toISOString();
          session.qrExpiresAt = Date.now() + 35000; // 35 seconds validity
          session.status = 'qr_ready';
          session.reconnectAttempts = 0;
          session.lastError = null;
          console.log(`[Linked Device - ${sessionId}] Fresh QR Code generated. Ready for mobile WhatsApp scan.`);
          emitSessionStatus(sessionId);
        } catch (qrErr) {
          console.error(`[Linked Device - ${sessionId}] Error rendering QR code:`, qrErr);
          session.status = 'error';
          session.lastError = 'Failed to render QR code image.';
          emitSessionStatus(sessionId);
        }
      }

      // Handle Connection Opened
      if (connection === 'open') {
        if (session.initTimeout) {
          clearTimeout(session.initTimeout);
          session.initTimeout = null;
        }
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
        session.qrExpiresAt = null;
        session.pairingCode = null;
        session.reconnectAttempts = 0;
        session.lastError = null;

        console.log(`[Linked Device - ${sessionId}] Successfully linked! Connected as ${formattedPhone} (${pushName})`);
        emitSessionStatus(sessionId);

        // Synchronize with database
        await syncConnectedStateToDb({
          phoneNumber: formattedPhone || `+${rawPhone}`,
          verifiedName: pushName,
          jid: userJid
        });
      }

      // Handle Connection Closed
      if (connection === 'close') {
        if (session.initTimeout) {
          clearTimeout(session.initTimeout);
          session.initTimeout = null;
        }
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const reason = lastDisconnect?.error?.output?.payload?.message || lastDisconnect?.error?.message;
        const isLoggedOut = statusCode === DisconnectReason.loggedOut;

        console.warn(`[Linked Device - ${sessionId}] Connection closed. Status code: ${statusCode}, Reason: ${reason}`);

        if (isLoggedOut || session.isExplicitLogout) {
          console.log(`[Linked Device - ${sessionId}] Device explicitly logged out from mobile WhatsApp.`);
          teardownSocket(session, sock);
          try {
            await clearSessionAuth(sessionId);
          } catch (e) {}
          session.status = 'logged_out';
          session.connectedPhone = null;
          session.connectedName = null;
          session.connectedJid = null;
          session.qrDataUrl = null;
          session.qrExpiresAt = null;
          session.reconnectAttempts = 0;
          emitSessionStatus(sessionId);

          await syncDisconnectedStateToDb();
        } else {
          // Temporary drop: attempt exponential-backoff reconnection for restartRequired, active sessions, transient stream drops, or a one-time 405 version refresh
          const isRestartRequired = statusCode === DisconnectReason.restartRequired || statusCode === 515;
          const isVersionRefreshRetry = statusCode === 405 && session.reconnectAttempts < 1;
          if (statusCode === 405) {
            cachedWaWebVersion = null;
            cachedWaWebVersionAt = 0;
          }
          const isTransientDrop =
            statusCode === DisconnectReason.connectionClosed ||
            statusCode === DisconnectReason.connectionLost ||
            statusCode === DisconnectReason.timedOut ||
            statusCode === 408 ||
            statusCode === 428 ||
            statusCode === 503 ||
            statusCode === undefined;

          teardownSocket(session, sock);

          if ((isRestartRequired || isVersionRefreshRetry || session.connectedJid || isTransientDrop) && session.reconnectAttempts < 5) {
            session.status = 'initializing';
            session.initializingStartedAt = Date.now();
            session.lastError = null;
            session.reconnectAttempts += 1;
            const exponentialMs = Math.min(1000 * Math.pow(2, session.reconnectAttempts - 1), 16000);
            const jitterMs = Math.floor(Math.random() * 400);
            const delay = isRestartRequired ? 500 : exponentialMs + jitterMs;

            console.log(`[Linked Device - ${sessionId}] Attempting auto-reconnect in ${delay}ms (attempt ${session.reconnectAttempts}/5)...`);
            emitSessionStatus(sessionId);

            if (session.reconnectTimer) {
              clearTimeout(session.reconnectTimer);
            }
            session.reconnectTimer = setTimeout(() => {
              session.reconnectTimer = null;
              if (session.socketGeneration !== myGeneration) return;
              startLinkedDeviceSession({ sessionId, forceNew: false }).catch(err => {
                console.warn(`[Linked Device - ${sessionId}] Auto-reconnect failed:`, err.message);
              });
            }, delay);
          } else {
            session.status = 'error';
            session.lastError = reason || 'Unable to establish WhatsApp connection. Please try again.';
            emitSessionStatus(sessionId);
          }
        }
      }
    });

    // Handle Incoming Messages
    sock.ev.on('messages.upsert', async (event) => {
      if (session.socketGeneration !== myGeneration || session.activeSocket !== sock) return;
      await handleIncomingMessagesUpsert(sock, event);
    });

    return getLinkedDeviceStatus(sessionId);
  } catch (err) {
    if (session.initTimeout) {
      clearTimeout(session.initTimeout);
      session.initTimeout = null;
    }
    if (session.socketGeneration === myGeneration) {
      teardownSocket(session, session.activeSocket);
      session.status = 'error';
      session.lastError = err.message;
      emitSessionStatus(sessionId);
    }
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
  if (!session.activeSocket || session.status === 'idle' || session.status === 'disconnected' || session.status === 'error') {
    await startLinkedDeviceSession({ sessionId, forceNew: true });
  }

  const sock = session.activeSocket;
  if (!sock) {
    throw new Error('Failed to create WhatsApp pairing session.');
  }

  try {
    // Wait until socket handshake is open (QR emitted or ws open, up to 5s)
    const waitStarted = Date.now();
    while (Date.now() - waitStarted < 5000) {
      if (session.status === 'error') {
        throw new Error(session.lastError || 'WhatsApp connection failed.');
      }
      if (session.qrRaw || session.status === 'qr_ready' || sock.ws?.isOpen) {
        break;
      }
      await new Promise(r => setTimeout(r, 200));
    }
    if (!session.qrRaw && Date.now() - waitStarted < 1500) {
      await new Promise(r => setTimeout(r, 1200));
    }
    const code = await sock.requestPairingCode(cleanDigits);
    // Format pairing code as XXXX-XXXX for crisp readability
    const formattedCode = code ? (code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code) : null;
    if (session.initTimeout) {
      clearTimeout(session.initTimeout);
      session.initTimeout = null;
    }
    session.pairingCode = formattedCode;
    session.status = 'pairing_code_ready';
    emitSessionStatus(sessionId);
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
  session.socketGeneration = (session.socketGeneration || 0) + 1;
  if (session.initTimeout) {
    clearTimeout(session.initTimeout);
    session.initTimeout = null;
  }
  if (session.reconnectTimer) {
    clearTimeout(session.reconnectTimer);
    session.reconnectTimer = null;
  }
  try {
    if (session.activeSocket) {
      const sock = session.activeSocket;
      try {
        await sock.logout();
      } catch (e) {}
      teardownSocket(session, sock);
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
  session.qrExpiresAt = null;
  session.pairingCode = null;
  session.reconnectAttempts = 0;
  emitSessionStatus(sessionId);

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
