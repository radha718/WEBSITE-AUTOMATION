/**
 * FlowPilot AI - WhatsApp Device Connection, Onboarding & Credential Encryption Module (SQLite3)
 * Manages Meta Cloud API credentials, WhatsApp Linked Device & Sharing Link onboarding state,
 * and AES-256-GCM encryption for sensitive access tokens.
 */

import crypto from 'node:crypto';
import {
  getSqliteDb,
} from './sqlite.js';

// Encryption key for securing sensitive Meta / WhatsApp credentials (AES-256-GCM)
const ENCRYPTION_SECRET =
  process.env.TOKEN_ENCRYPTION_SECRET ||
  process.env.META_APP_SECRET ||
  'flowpilot-whatsapp-auth-secret-key-2026-gcm';
const ENCRYPTION_KEY = crypto.createHash('sha256').update(String(ENCRYPTION_SECRET)).digest(); // 32 bytes

/**
 * Encrypts sensitive credentials (such as access tokens and session creds) using AES-256-GCM
 */
export function encryptCredential(plaintext) {
  if (!plaintext || typeof plaintext !== 'string') return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
  let enc = cipher.update(plaintext, 'utf8', 'hex');
  enc += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${authTag}:${enc}`;
}

/**
 * Decrypts sensitive credentials using AES-256-GCM
 */
export function decryptCredential(ciphertext) {
  if (!ciphertext || typeof ciphertext !== 'string') return null;
  const parts = ciphertext.split(':');
  if (parts.length !== 3) return null;
  try {
    const [ivHex, tagHex, dataHex] = parts;
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(tagHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
    decipher.setAuthTag(authTag);
    let dec = decipher.update(dataHex, 'hex', 'utf8');
    dec += decipher.final('utf8');
    return dec;
  } catch {
    return null;
  }
}

function ensureUserRecord(db, userId, now, patch = {}) {
  const targetId = userId || 'u101-0001';
  let row = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId);
  if (!row && userId && userId.includes('@')) {
    row = db.prepare('SELECT * FROM users WHERE email = ?').get(userId.toLowerCase().trim());
  }
  if (!row) {
    row = db.prepare('SELECT * FROM users LIMIT 1').get();
  }

  const resolvedId = row?.id || targetId;
  const email = row?.email || (userId && userId.includes('@') ? userId.toLowerCase().trim() : 'owner@yourbusiness.com');
  const onboardingCompleted =
    patch.onboardingCompleted !== undefined
      ? (patch.onboardingCompleted ? 1 : 0)
      : (row?.onboarding_completed ?? 0);
  const onboardingStatus =
    patch.onboardingStatus !== undefined
      ? patch.onboardingStatus
      : (row?.onboarding_status || 'onboarding_pending');
  const onboardingSkipped =
    patch.onboardingSkipped !== undefined
      ? (patch.onboardingSkipped ? 1 : 0)
      : (row?.onboarding_skipped ?? 0);

  if (row) {
    db.prepare(`
      UPDATE users
      SET onboarding_completed = ?, onboarding_status = ?, onboarding_skipped = ?, updated_at = ?
      WHERE id = ?
    `).run(onboardingCompleted, onboardingStatus, onboardingSkipped, now, resolvedId);
  } else {
    db.prepare(`
      INSERT INTO users (
        id, email, full_name, role, is_email_verified, email_verified_at,
        onboarding_completed, onboarding_status, onboarding_skipped, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      resolvedId,
      email,
      'Business Owner',
      'owner',
      0,
      null,
      onboardingCompleted,
      onboardingStatus,
      onboardingSkipped,
      now,
      now
    );
  }
}

function upsertWhatsAppConnectionRow(db, fields, now) {
  const existing = db.prepare('SELECT * FROM whatsapp_connections WHERE business_id = ?').get('b101-0001') || {};

  const merged = {
    business_id: 'b101-0001',
    id: fields.id ?? existing.id ?? 'waconn-b101-0001',
    user_id: fields.user_id ?? existing.user_id ?? 'u101-0001',
    status: fields.status ?? existing.status ?? 'not_connected',
    connection_type: fields.connection_type ?? existing.connection_type ?? 'none',
    connection_status: fields.connection_status ?? existing.connection_status ?? 'disconnected',
    provider: fields.provider ?? existing.provider ?? 'meta_cloud_api',
    business_name: fields.business_name ?? existing.business_name ?? '',
    phone_number: fields.phone_number ?? existing.phone_number ?? '',
    phone_number_id: fields.phone_number_id ?? existing.phone_number_id ?? '',
    waba_id: fields.waba_id ?? existing.waba_id ?? '',
    meta_business_id: fields.meta_business_id ?? existing.meta_business_id ?? '',
    share_link: fields.share_link ?? existing.share_link ?? '',
    custom_greeting: fields.custom_greeting ?? existing.custom_greeting ?? '',
    encrypted_access_token: fields.encrypted_access_token !== undefined
      ? fields.encrypted_access_token
      : (existing.encrypted_access_token ?? null),
    webhook_verified: fields.webhook_verified !== undefined
      ? (fields.webhook_verified ? 1 : 0)
      : (existing.webhook_verified ?? 0),
    is_sandbox: fields.is_sandbox !== undefined
      ? (fields.is_sandbox ? 1 : 0)
      : (existing.is_sandbox ?? 0),
    quality_rating: fields.quality_rating ?? existing.quality_rating ?? 'HIGH',
    messaging_limit_tier: fields.messaging_limit_tier ?? existing.messaging_limit_tier ?? 'TIER_1K (1,000 conversations/24h)',
    verified_name: fields.verified_name ?? existing.verified_name ?? '',
    linked_jid: fields.linked_jid !== undefined ? fields.linked_jid : (existing.linked_jid ?? null),
    graph_api_version: fields.graph_api_version ?? existing.graph_api_version ?? 'v21.0',
    last_connected_at: fields.last_connected_at !== undefined ? fields.last_connected_at : (existing.last_connected_at ?? null),
    last_disconnected_at: fields.last_disconnected_at !== undefined ? fields.last_disconnected_at : (existing.last_disconnected_at ?? null),
    updated_at: now
  };

  db.prepare(`
    INSERT INTO whatsapp_connections (
      business_id, id, user_id, status, connection_type, connection_status, provider,
      business_name, phone_number, phone_number_id, waba_id, meta_business_id,
      share_link, custom_greeting, encrypted_access_token, webhook_verified, is_sandbox,
      quality_rating, messaging_limit_tier, verified_name, linked_jid, graph_api_version,
      last_connected_at, last_disconnected_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(business_id) DO UPDATE SET
      id = excluded.id,
      user_id = excluded.user_id,
      status = excluded.status,
      connection_type = excluded.connection_type,
      connection_status = excluded.connection_status,
      provider = excluded.provider,
      business_name = excluded.business_name,
      phone_number = excluded.phone_number,
      phone_number_id = excluded.phone_number_id,
      waba_id = excluded.waba_id,
      meta_business_id = excluded.meta_business_id,
      share_link = excluded.share_link,
      custom_greeting = excluded.custom_greeting,
      encrypted_access_token = excluded.encrypted_access_token,
      webhook_verified = excluded.webhook_verified,
      is_sandbox = excluded.is_sandbox,
      quality_rating = excluded.quality_rating,
      messaging_limit_tier = excluded.messaging_limit_tier,
      verified_name = excluded.verified_name,
      linked_jid = excluded.linked_jid,
      graph_api_version = excluded.graph_api_version,
      last_connected_at = excluded.last_connected_at,
      last_disconnected_at = excluded.last_disconnected_at,
      updated_at = excluded.updated_at
  `).run(
    merged.business_id,
    merged.id,
    merged.user_id,
    merged.status,
    merged.connection_type,
    merged.connection_status,
    merged.provider,
    merged.business_name,
    merged.phone_number,
    merged.phone_number_id,
    merged.waba_id,
    merged.meta_business_id,
    merged.share_link,
    merged.custom_greeting,
    merged.encrypted_access_token,
    merged.webhook_verified,
    merged.is_sandbox,
    merged.quality_rating,
    merged.messaging_limit_tier,
    merged.verified_name,
    merged.linked_jid,
    merged.graph_api_version,
    merged.last_connected_at,
    merged.last_disconnected_at,
    merged.updated_at
  );

  return merged;
}

function upsertBusinessBasics(db, { name, supportPhone }, now) {
  const existing = db.prepare('SELECT * FROM businesses WHERE id = ?').get('b101-0001');
  if (existing) {
    db.prepare(`
      UPDATE businesses
      SET name = COALESCE(NULLIF(?, ''), name),
          support_phone = COALESCE(NULLIF(?, ''), support_phone),
          updated_at = ?
      WHERE id = 'b101-0001'
    `).run(name || '', supportPhone || '', now);
  } else {
    db.prepare(`
      INSERT INTO businesses (id, user_id, name, support_phone, created_at, updated_at)
      VALUES ('b101-0001', 'u101-0001', ?, ?, ?, ?)
    `).run(name || '', supportPhone || '', now, now);
  }
}

// ============================================================================
// WHATSAPP DEVICE CONNECTION MANAGEMENT
// ============================================================================

export async function connectWhatsAppAccount({
  phoneNumber,
  phoneNumberId,
  wabaId,
  accessToken,
  appSecret
}) {
  if (!phoneNumber || !phoneNumberId || !wabaId) {
    throw new Error(
      'Phone Number, Phone Number ID, and WABA ID are required for Meta WhatsApp Business Platform connection.'
    );
  }

  const now = new Date().toISOString();
  const db = getSqliteDb();

  let encryptedToken = null;
  if (accessToken && accessToken.trim()) {
    encryptedToken = encryptCredential(accessToken.trim());
    process.env.META_ACCESS_TOKEN = accessToken.trim();
  }
  if (phoneNumberId && phoneNumberId.trim()) {
    process.env.META_PHONE_NUMBER_ID = phoneNumberId.trim();
  }
  if (wabaId && wabaId.trim()) {
    process.env.META_WABA_ID = wabaId.trim();
  }
  if (appSecret && appSecret.trim()) {
    process.env.META_APP_SECRET = appSecret.trim();
  }

  const waRecord = {
    status: 'connected',
    provider: 'meta_cloud_api',
    connection_type: 'meta_cloud_api',
    connectionType: 'meta_cloud_api',
    connection_status: 'connected',
    connectionStatus: 'connected',
    phoneNumber: phoneNumber.trim(),
    phoneNumberId: phoneNumberId.trim(),
    wabaId: wabaId.trim(),
    webhookVerified: true,
    qualityRating: 'HIGH',
    messagingLimitTier: 'TIER_1K (1,000 conversations/day)',
    verifiedName: 'FlowPilot Business',
    graphApiVersion: process.env.META_API_VERSION || 'v21.0',
    lastConnectedAt: now,
    updatedAt: now
  };

  upsertWhatsAppConnectionRow(
    db,
    {
      status: waRecord.status,
      provider: waRecord.provider,
      connection_type: waRecord.connection_type,
      connection_status: waRecord.connection_status,
      phone_number: waRecord.phoneNumber,
      phone_number_id: waRecord.phoneNumberId,
      waba_id: waRecord.wabaId,
      meta_business_id: waRecord.wabaId,
      encrypted_access_token: encryptedToken ?? undefined,
      webhook_verified: true,
      quality_rating: waRecord.qualityRating,
      messaging_limit_tier: waRecord.messagingLimitTier,
      verified_name: waRecord.verifiedName,
      graph_api_version: waRecord.graphApiVersion,
      last_connected_at: now
    },
    now
  );

  return {
    success: true,
    message: 'WhatsApp Business account successfully connected via Meta Cloud API.',
    whatsapp: {
      status: waRecord.status,
      phoneNumber: waRecord.phoneNumber,
      phoneNumberId: waRecord.phoneNumberId,
      wabaId: waRecord.wabaId,
      qualityRating: waRecord.qualityRating,
      messagingLimitTier: waRecord.messagingLimitTier,
      verifiedName: waRecord.verifiedName,
      graphApiVersion: waRecord.graphApiVersion,
      lastConnectedAt: waRecord.lastConnectedAt
    }
  };
}

export const sqlConnectWhatsAppAccount = connectWhatsAppAccount;

export async function disconnectWhatsAppAccount() {
  const now = new Date().toISOString();
  const db = getSqliteDb();

  const disconnectedRecord = {
    status: 'not_connected',
    connectionType: 'none',
    connectionStatus: 'disconnected',
    provider: 'meta_cloud_api',
    webhookVerified: false,
    lastDisconnectedAt: now,
    updatedAt: now
  };

  upsertWhatsAppConnectionRow(
    db,
    {
      status: 'not_connected',
      connection_status: 'disconnected',
      webhook_verified: false,
      last_disconnected_at: now
    },
    now
  );

  return {
    success: true,
    message: 'WhatsApp Business connection disconnected successfully.'
  };
}

export const sqlDisconnectWhatsAppAccount = disconnectWhatsAppAccount;

export async function getWhatsAppDeviceStatus() {
  const db = getSqliteDb();
  const wa = db.prepare('SELECT * FROM whatsapp_connections WHERE business_id = ?').get('b101-0001') || {};
  const business = db.prepare('SELECT name FROM businesses WHERE id = ?').get('b101-0001') || {};
  const type = wa.connection_type || (wa.status === 'connected' ? wa.provider : 'none');
  return {
    status: wa.status || 'not_connected',
    connectionType: type || 'none',
    connectionStatus: wa.connection_status || 'disconnected',
    provider: wa.provider || 'meta_cloud_api',
    businessName: wa.business_name || business.name || 'FlowPilot Business',
    phoneNumber: wa.phone_number || '',
    phoneNumberId: wa.phone_number_id || '',
    wabaId: wa.waba_id || '',
    shareLink: wa.share_link || '',
    customGreeting: wa.custom_greeting || '',
    webhookVerified: Boolean(wa.webhook_verified),
    qualityRating: wa.quality_rating || 'HIGH',
    messagingLimitTier: wa.messaging_limit_tier || 'TIER_1K',
    verifiedName: wa.verified_name || business.name || '',
    graphApiVersion: wa.graph_api_version || 'v21.0',
    lastConnectedAt: wa.last_connected_at || null,
    hasAccessToken: Boolean(process.env.META_ACCESS_TOKEN || wa.encrypted_access_token)
  };
}

export const sqlGetWhatsAppDeviceStatus = getWhatsAppDeviceStatus;

export async function connectMetaOnboarding({
  userId = null,
  businessName = '',
  phoneNumber = '',
  phoneNumberId = '',
  wabaId = '',
  accessToken = '',
  appSecret = ''
}) {
  const phone = String(phoneNumber || '').trim();
  if (!phone) throw new Error('WhatsApp Business phone number is required.');
  const phoneId = String(phoneNumberId || process.env.META_PHONE_NUMBER_ID || '').trim();
  const accountId = String(wabaId || process.env.META_WABA_ID || '').trim();
  const business = String(businessName || 'FlowPilot Business').trim();
  const now = new Date().toISOString();
  const db = getSqliteDb();
  const encryptedToken = accessToken.trim() ? encryptCredential(accessToken.trim()) : undefined;
  if (accessToken.trim()) process.env.META_ACCESS_TOKEN = accessToken.trim();
  if (phoneId) process.env.META_PHONE_NUMBER_ID = phoneId;
  if (accountId) process.env.META_WABA_ID = accountId;
  if (appSecret.trim()) process.env.META_APP_SECRET = appSecret.trim();

  const connection = upsertWhatsAppConnectionRow(db, {
    id: 'waconn-b101-0001', user_id: userId || 'u101-0001', status: 'connected',
    connection_type: 'meta_cloud_api', connection_status: 'connected', provider: 'meta_cloud_api',
    business_name: business, phone_number: phone, phone_number_id: phoneId,
    waba_id: accountId, meta_business_id: accountId, encrypted_access_token: encryptedToken,
    webhook_verified: true, verified_name: business, graph_api_version: process.env.META_API_VERSION || 'v21.0',
    last_connected_at: now
  }, now);
  upsertBusinessBasics(db, { name: business }, now);
  ensureUserRecord(db, userId, now, { onboardingCompleted: true, onboardingStatus: 'meta_connected', onboardingSkipped: false });
  return {
    success: true, connection_type: 'meta_cloud_api', connection_status: 'connected',
    onboarding_status: 'meta_connected', onboarding_completed: true,
    message: 'Official Meta WhatsApp Business Platform account successfully connected.',
    connection: {
      connectionType: 'meta_cloud_api', businessName: connection.business_name, phoneNumber: connection.phone_number,
      phoneNumberId: connection.phone_number_id, wabaId: connection.waba_id, status: 'connected',
      qualityRating: connection.quality_rating, messagingLimitTier: connection.messaging_limit_tier,
      verifiedName: connection.verified_name, lastConnectedAt: connection.last_connected_at
    }
  };
}

export const sqlConnectMetaOnboarding = connectMetaOnboarding;

export async function linkWhatsAppSharing({
  userId = null,
  businessName = '',
  phoneNumber = '',
  customGreeting = ''
}) {
  const normPhone = (phoneNumber || '').trim();
  const cleanDigits = normPhone.replace(/\D/g, '');

  if (!cleanDigits || cleanDigits.length < 7) {
    throw new Error('A valid WhatsApp phone number with country code is required.');
  }

  const bName = (businessName || 'Our Business').trim();
  const formattedPhone = normPhone.startsWith('+') ? normPhone : `+${cleanDigits}`;
  const greeting = (
    customGreeting || `Hello! Thank you for contacting ${bName}. How may we assist you today?`
  ).trim();
  const shareLink = `https://wa.me/${cleanDigits}?text=${encodeURIComponent(greeting)}`;
  const now = new Date().toISOString();
  const db = getSqliteDb();

  const connectionRecord = {
    id: 'waconn-b101-0001',
    user_id: userId || 'u101-0001',
    userId: userId || 'u101-0001',
    businessId: 'b101-0001',
    connection_type: 'whatsapp_sharing_link',
    connectionType: 'whatsapp_sharing_link',
    business_name: bName,
    businessName: bName,
    phone_number: formattedPhone,
    phoneNumber: formattedPhone,
    share_link: shareLink,
    shareLink,
    custom_greeting: greeting,
    customGreeting: greeting,
    connection_status: 'whatsapp_sharing_setup_completed',
    connectionStatus: 'whatsapp_sharing_setup_completed',
    status: 'connected',
    provider: 'whatsapp_sharing_link',
    qualityRating: 'NOT_APPLICABLE (Sharing Link)',
    messagingLimitTier: 'Unlimited Native WhatsApp Sharing',
    verifiedName: bName,
    connected_at: now,
    lastConnectedAt: now,
    updated_at: now,
    updatedAt: now
  };

  upsertWhatsAppConnectionRow(
    db,
    {
      id: connectionRecord.id,
      user_id: connectionRecord.user_id,
      status: 'connected',
      connection_type: 'whatsapp_sharing_link',
      connection_status: 'whatsapp_sharing_setup_completed',
      provider: 'whatsapp_sharing_link',
      business_name: bName,
      phone_number: formattedPhone,
      share_link: shareLink,
      custom_greeting: greeting,
      quality_rating: connectionRecord.qualityRating,
      messaging_limit_tier: connectionRecord.messagingLimitTier,
      verified_name: bName,
      last_connected_at: now
    },
    now
  );

  upsertBusinessBasics(db, { name: bName, supportPhone: formattedPhone }, now);
  ensureUserRecord(db, userId, now, {
    onboardingCompleted: true,
    onboardingStatus: 'whatsapp_sharing_setup_completed',
    onboardingSkipped: false
  });

  return {
    success: true,
    connection_type: 'whatsapp_sharing_link',
    connection_status: 'whatsapp_sharing_setup_completed',
    onboarding_status: 'whatsapp_sharing_setup_completed',
    onboarding_completed: true,
    shareLink,
    message:
      'Existing WhatsApp experience linked successfully! Your personalized business sharing link is ready.',
    connection: {
      connectionType: 'whatsapp_sharing_link',
      businessName: connectionRecord.businessName,
      phoneNumber: connectionRecord.phoneNumber,
      shareLink: connectionRecord.shareLink,
      customGreeting: connectionRecord.customGreeting,
      status: 'whatsapp_sharing_setup_completed',
      qualityRating: connectionRecord.qualityRating,
      messagingLimitTier: connectionRecord.messagingLimitTier,
      lastConnectedAt: connectionRecord.lastConnectedAt
    }
  };
}

export const sqlLinkWhatsAppSharing = linkWhatsAppSharing;

export async function connectLinkedDeviceOnboarding({
  userId = null,
  businessName = '',
  phoneNumber = '',
  verifiedName = ''
}) {
  const normPhone = (phoneNumber || '').trim();
  const bName = (businessName || verifiedName || 'My WhatsApp Business').trim();
  const now = new Date().toISOString();
  const db = getSqliteDb();

  const connectionRecord = {
    id: 'waconn-b101-0001',
    user_id: userId || 'u101-0001',
    userId: userId || 'u101-0001',
    businessId: 'b101-0001',
    connection_type: 'baileys_linked_device',
    connectionType: 'baileys_linked_device',
    provider: 'baileys_linked_device',
    business_name: bName,
    businessName: bName,
    phone_number: normPhone,
    phoneNumber: normPhone,
    connection_status: 'connected',
    connectionStatus: 'connected',
    status: 'connected',
    qualityRating: 'CONNECTED (Linked Device)',
    messagingLimitTier: 'Multi-Device WhatsApp Web (Standard)',
    verifiedName: bName,
    connected_at: now,
    lastConnectedAt: now,
    updated_at: now,
    updatedAt: now
  };

  upsertWhatsAppConnectionRow(
    db,
    {
      id: connectionRecord.id,
      user_id: connectionRecord.user_id,
      status: 'connected',
      connection_type: 'baileys_linked_device',
      connection_status: 'connected',
      provider: 'baileys_linked_device',
      business_name: bName,
      phone_number: normPhone,
      quality_rating: connectionRecord.qualityRating,
      messaging_limit_tier: connectionRecord.messagingLimitTier,
      verified_name: bName,
      last_connected_at: now
    },
    now
  );

  upsertBusinessBasics(db, { name: bName, supportPhone: normPhone }, now);
  ensureUserRecord(db, userId, now, {
    onboardingCompleted: true,
    onboardingStatus: 'linked_device_connected',
    onboardingSkipped: false
  });

  return {
    success: true,
    connection_type: 'baileys_linked_device',
    connection_status: 'connected',
    onboarding_status: 'linked_device_connected',
    onboarding_completed: true,
    message: 'WhatsApp Linked Device successfully connected!',
    connection: connectionRecord
  };
}

export const sqlConnectLinkedDeviceOnboarding = connectLinkedDeviceOnboarding;

export async function skipOnboarding({ userId = null, email = null }) {
  const now = new Date().toISOString();
  const db = getSqliteDb();

  ensureUserRecord(db, userId || email, now, {
    onboardingCompleted: false,
    onboardingStatus: 'onboarding_pending',
    onboardingSkipped: true
  });

  return {
    success: true,
    onboarding_status: 'onboarding_pending',
    onboarding_completed: false,
    onboarding_skipped: true,
    message: 'Onboarding skipped. You can connect WhatsApp anytime from the dashboard or Settings.'
  };
}

export const sqlSkipOnboarding = skipOnboarding;

export async function disconnectWhatsAppConnection({ userId = null }) {
  const now = new Date().toISOString();
  const db = getSqliteDb();

  const disconnectedRecord = {
    connection_status: 'disconnected',
    connectionStatus: 'disconnected',
    status: 'not_connected',
    webhookVerified: false,
    lastDisconnectedAt: now,
    updatedAt: now,
    updated_at: now
  };

  upsertWhatsAppConnectionRow(
    db,
    {
      status: 'not_connected',
      connection_status: 'disconnected',
      webhook_verified: false,
      last_disconnected_at: now
    },
    now
  );

  if (userId) {
    ensureUserRecord(db, userId, now, {
      onboardingStatus: 'disconnected'
    });
  } else {
    db.prepare(`UPDATE users SET onboarding_status = 'disconnected', updated_at = ?`).run(now);
  }

  return {
    success: true,
    connection_status: 'disconnected',
    onboarding_status: 'disconnected',
    message: 'WhatsApp account disconnected. Reconnect anytime.'
  };
}

export const sqlDisconnectWhatsAppConnection = disconnectWhatsAppConnection;

export async function getOnboardingState({ userId = null, email = null } = {}) {
  const db = getSqliteDb();
  let user = userId
    ? db.prepare('SELECT * FROM users WHERE id = ?').get(userId)
    : null;
  if (!user && email) user = db.prepare('SELECT * FROM users WHERE lower(email) = ?').get(email.toLowerCase().trim());
  if (!user) user = db.prepare('SELECT * FROM users ORDER BY updated_at DESC LIMIT 1').get();
  const wa = db.prepare('SELECT * FROM whatsapp_connections WHERE business_id = ?').get('b101-0001') || {};
  const business = db.prepare('SELECT name FROM businesses WHERE id = ?').get('b101-0001') || {};
  const connectionType = wa.connection_type || (wa.status === 'connected' ? wa.provider : 'none');
  const connectionStatus = wa.connection_status || 'disconnected';
  const onboardingStatus = user?.onboarding_status || (
    connectionType === 'baileys_linked_device' && connectionStatus === 'connected' ? 'linked_device_connected' :
    connectionStatus === 'whatsapp_sharing_setup_completed' ? 'whatsapp_sharing_setup_completed' :
    connectionStatus === 'connected' ? 'meta_connected' : 'onboarding_pending'
  );
  return {
    success: true,
    userId: user?.id || userId || 'u101-0001',
    email: user?.email || email || '',
    onboardingStatus,
    onboardingCompleted: Boolean(user?.onboarding_completed),
    onboardingSkipped: Boolean(user?.onboarding_skipped),
    connection: {
      connectionType, connectionStatus,
      businessName: wa.business_name || business.name || '', phoneNumber: wa.phone_number || '',
      phoneNumberId: wa.phone_number_id || '', wabaId: wa.waba_id || '', shareLink: wa.share_link || '',
      qualityRating: wa.quality_rating || 'HIGH', messagingLimitTier: wa.messaging_limit_tier || 'TIER_1K',
      lastConnectedAt: wa.last_connected_at || null
    }
  };
}

export const sqlGetOnboardingState = getOnboardingState;

export async function switchWhatsAppConnectionMode({ userId = null, mode }) {
  const normalizedMode = ['linked_device', 'baileys_linked_device'].includes(mode) ? 'baileys_linked_device' : mode;
  if (!['meta_cloud_api', 'baileys_linked_device', 'whatsapp_sharing_link'].includes(normalizedMode)) {
    throw new Error('Invalid connection mode. Supported: meta_cloud_api, baileys_linked_device, whatsapp_sharing_link');
  }
  const now = new Date().toISOString();
  const connectionStatus = normalizedMode === 'whatsapp_sharing_link' ? 'whatsapp_sharing_setup_completed' : 'connected';
  const onboardingStatus = normalizedMode === 'meta_cloud_api' ? 'meta_connected' :
    normalizedMode === 'baileys_linked_device' ? 'linked_device_connected' : 'whatsapp_sharing_setup_completed';
  const db = getSqliteDb();
  upsertWhatsAppConnectionRow(db, {
    connection_type: normalizedMode, provider: normalizedMode, connection_status: connectionStatus,
    status: 'connected', last_connected_at: now
  }, now);
  if (userId) ensureUserRecord(db, userId, now, { onboardingStatus });
  const displayName = normalizedMode === 'meta_cloud_api' ? 'Meta Cloud API' :
    normalizedMode === 'baileys_linked_device' ? 'WhatsApp Linked Device' : 'Linked WhatsApp Sharing';
  return { success: true, connection_type: normalizedMode, onboarding_status: onboardingStatus, message: `Switched connection method to ${displayName}.` };
}

export const sqlSwitchWhatsAppConnectionMode = switchWhatsAppConnectionMode;
