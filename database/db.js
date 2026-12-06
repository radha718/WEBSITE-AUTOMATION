/**
 * FlowPilot AI - Native Node.js SQLite3 Database Access Layer (DAL)
 * Uses Node.js built-in `node:sqlite` (`DatabaseSync`) backed by `database/flowpilot.sqlite`,
 * with all persistent application data stored in SQLite.
 */
import crypto from 'node:crypto';
import {
  getSqliteDb,
  getDatabase,
  withTransaction
} from './sqlite.js';
import {
  connectWhatsAppAccount,
  disconnectWhatsAppAccount,
  getWhatsAppDeviceStatus,
  connectMetaOnboarding,
  connectLinkedDeviceOnboarding,
  linkWhatsAppSharing,
  skipOnboarding,
  disconnectWhatsAppConnection,
  getOnboardingState,
  switchWhatsAppConnectionMode,
  encryptCredential,
  decryptCredential
} from './whatsappDb.js';

export { getSqliteDb, getDatabase };

let isSeeded = false;

// In-memory cache for rapid repeated reads
let memoryCache = null;
let memoryCacheTime = 0;
const CACHE_TTL_MS = 1500;

function safeJsonParse(str, fallback) {
  if (!str) return fallback;
  if (typeof str !== 'string') return str;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function mapUserRow(row, waRow = null) {
  if (!row) {
    return {
      id: 'u101-0001',
      email: '',
      fullName: '',
      role: 'owner',
      isEmailVerified: false,
      emailVerifiedAt: null,
      onboardingCompleted: false,
      onboarding_completed: false,
      onboardingStatus: 'onboarding_pending',
      onboarding_status: 'onboarding_pending',
      onboardingSkipped: false,
      onboarding_skipped: false
    };
  }

  const connectionStatus =
    waRow?.connection_status ||
    (waRow?.status === 'connected' ? 'connected' : 'disconnected');

  const onboardingCompleted = Boolean(row.onboarding_completed);
  const onboardingStatus =
    row.onboarding_status ||
    (connectionStatus === 'connected'
      ? 'meta_connected'
      : connectionStatus === 'whatsapp_sharing_setup_completed'
        ? 'whatsapp_sharing_setup_completed'
        : 'onboarding_pending');

  return {
    id: row.id || 'u101-0001',
    email: row.email || '',
    fullName: row.full_name || '',
    full_name: row.full_name || '',
    role: row.role || 'owner',
    isEmailVerified: Boolean(row.is_email_verified),
    is_email_verified: row.is_email_verified ? 1 : 0,
    emailVerifiedAt: row.email_verified_at || null,
    email_verified_at: row.email_verified_at || null,
    onboardingCompleted,
    onboarding_completed: onboardingCompleted,
    onboardingStatus,
    onboarding_status: onboardingStatus,
    onboardingSkipped: Boolean(row.onboarding_skipped),
    onboarding_skipped: Boolean(row.onboarding_skipped)
  };
}

function mapBusinessRow(row) {
  if (!row) {
    return {
      id: 'b101-0001',
      name: '',
      description: '',
      industry: '',
      supportEmail: '',
      supportEmailVerified: false,
      supportPhone: '',
      address: '',
      timezone: 'UTC',
      businessHours: '',
      currency: 'USD'
    };
  }
  return {
    id: row.id || 'b101-0001',
    name: row.name || '',
    description: row.description || '',
    industry: row.industry || '',
    supportEmail: row.support_email || '',
    supportEmailVerified: Boolean(row.support_email_verified),
    supportPhone: row.support_phone || '',
    address: row.address || '',
    timezone: row.timezone || 'UTC',
    businessHours: row.business_hours || '',
    currency: row.currency || 'USD'
  };
}

function mapAutomationRow(row) {
  if (!row) {
    return {
      autoReplyEnabled: true,
      welcomeMessage: 'Hello! Thank you for contacting us. How can we help you today?',
      followupDelayHours: 4,
      followupMessage: 'Hi! Just following up to see if you have any questions.',
      confidenceThreshold: 0.75,
      autoReplies: {},
      autoReplyToAll: true,
      aiInstructions: ''
    };
  }
  return {
    autoReplyEnabled: row.auto_reply_enabled !== 0,
    welcomeMessage:
      row.welcome_message || 'Hello! Thank you for contacting us. How can we help you today?',
    followupDelayHours: Number(row.followup_delay_hours) || 4,
    followupMessage:
      row.followup_message || 'Hi! Just following up to see if you have any questions.',
    confidenceThreshold: Number(row.confidence_threshold) || 0.75,
    autoReplies: safeJsonParse(row.auto_replies_json, {}),
    autoReplyToAll: row.auto_reply_to_all !== 0,
    aiInstructions: row.ai_instructions || ''
  };
}

function mapWhatsAppRow(wa, mappedBizName = '') {
  if (!wa) {
    return {
      status: 'not_connected',
      connectionType: 'none',
      connectionStatus: 'disconnected',
      provider: 'meta_cloud_api',
      businessName: mappedBizName || '',
      phoneNumber: '',
      phoneNumberId: '',
      wabaId: '',
      shareLink: '',
      customGreeting: '',
      webhookVerified: false,
      isSandbox: false,
      qualityRating: 'HIGH',
      messagingLimitTier: 'TIER_1K (1,000 conversations/24h)',
      verifiedName: mappedBizName || '',
      lastConnectedAt: null,
      graphApiVersion: 'v21.0'
    };
  }

  const connectionType =
    wa.connection_type || (wa.status === 'connected' ? 'meta_cloud_api' : 'none');
  const connectionStatus =
    wa.connection_status || (wa.status === 'connected' ? 'connected' : 'disconnected');
  const isLinkMode = connectionType === 'whatsapp_sharing_link';
  const isLinkedDevice = connectionType === 'baileys_linked_device';
  const phoneNumber = wa.phone_number || '';

  return {
    status:
      wa.status ||
      (connectionStatus === 'whatsapp_sharing_setup_completed'
        ? 'connected'
        : connectionStatus === 'connected'
          ? 'connected'
          : 'not_connected'),
    connectionType,
    connectionStatus,
    provider:
      wa.provider ||
      (isLinkedDevice
        ? 'baileys_linked_device'
        : isLinkMode
          ? 'whatsapp_sharing_link'
          : 'meta_cloud_api'),
    businessName: wa.business_name || mappedBizName || '',
    phoneNumber,
    phoneNumberId: wa.phone_number_id || '',
    wabaId: wa.waba_id || '',
    shareLink:
      wa.share_link ||
      (phoneNumber ? `https://wa.me/${phoneNumber.replace(/\D/g, '')}` : ''),
    customGreeting: wa.custom_greeting || '',
    webhookVerified: Boolean(wa.webhook_verified),
    isSandbox: Boolean(wa.is_sandbox),
    qualityRating:
      wa.quality_rating ||
      (isLinkedDevice
        ? 'CONNECTED (Linked Device)'
        : isLinkMode
          ? 'NOT_APPLICABLE (Direct Link)'
          : 'HIGH'),
    messagingLimitTier:
      wa.messaging_limit_tier ||
      (isLinkedDevice
        ? 'Multi-Device WhatsApp Web (Standard)'
        : isLinkMode
          ? 'Unlimited Native WhatsApp Sharing'
          : 'TIER_1K (1,000 conversations/24h)'),
    verifiedName: wa.verified_name || wa.business_name || mappedBizName || '',
    linkedJid: wa.linked_jid || undefined,
    lastConnectedAt: wa.last_connected_at || null,
    lastDisconnectedAt: wa.last_disconnected_at || null,
    graphApiVersion: wa.graph_api_version || 'v21.0'
  };
}

function mapMessageRow(row) {
  const extra = safeJsonParse(row.extra_json, {});
  const msg = {
    ...extra,
    id: row.id,
    sender: row.sender,
    text: row.text,
    timestamp: row.timestamp,
    deliveryStatus: row.delivery_status || 'delivered',
    groundedIn: row.grounded_in || null,
    createdAt: row.created_at
  };

  if (row.ai_source) msg.aiSource = row.ai_source;
  if (row.ai_confidence !== null && row.ai_confidence !== undefined) {
    msg.aiConfidence = Number(row.ai_confidence);
  }
  if (row.ai_model) msg.aiModel = row.ai_model;
  if (row.upstream_model) msg.upstreamModel = row.upstream_model;
  if (row.reasoning_details_json) {
    msg.reasoningDetails = safeJsonParse(row.reasoning_details_json, null);
  }
  if (row.raw_wamid) msg.rawWamid = row.raw_wamid;
  if (row.source) msg.source = row.source;
  if (row.correlation_id) msg.correlationId = row.correlation_id;
  if (row.error_code) msg.errorCode = row.error_code;
  if (row.error_recommendation) msg.errorRecommendation = row.error_recommendation;

  return msg;
}

function upsertMessageRow(db, conversationId, msg, now) {
  const id =
    msg.id ||
    `msg-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;

  const {
    id: _id,
    sender,
    text,
    timestamp,
    deliveryStatus,
    groundedIn,
    aiSource,
    aiConfidence,
    aiModel,
    upstreamModel,
    reasoningDetails,
    rawWamid,
    source,
    correlationId,
    errorCode,
    errorRecommendation,
    createdAt,
    ...rest
  } = msg;

  db.prepare(`
    INSERT INTO messages (
      id, conversation_id, sender, text, timestamp, delivery_status,
      grounded_in, ai_source, ai_confidence, ai_model, upstream_model,
      reasoning_details_json, raw_wamid, source, correlation_id,
      error_code, error_recommendation, extra_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      sender = excluded.sender,
      text = excluded.text,
      timestamp = excluded.timestamp,
      delivery_status = excluded.delivery_status,
      grounded_in = excluded.grounded_in,
      ai_source = excluded.ai_source,
      ai_confidence = excluded.ai_confidence,
      ai_model = excluded.ai_model,
      upstream_model = excluded.upstream_model,
      reasoning_details_json = excluded.reasoning_details_json,
      raw_wamid = excluded.raw_wamid,
      source = excluded.source,
      correlation_id = excluded.correlation_id,
      error_code = excluded.error_code,
      error_recommendation = excluded.error_recommendation,
      extra_json = excluded.extra_json
  `).run(
    id,
    conversationId,
    sender || 'customer',
    text || '',
    timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    deliveryStatus || 'delivered',
    groundedIn || null,
    aiSource || null,
    aiConfidence !== undefined && aiConfidence !== null ? Number(aiConfidence) : null,
    aiModel || null,
    upstreamModel || null,
    reasoningDetails ? JSON.stringify(reasoningDetails) : null,
    rawWamid || null,
    source || null,
    correlationId || null,
    errorCode || null,
    errorRecommendation || null,
    Object.keys(rest).length > 0 ? JSON.stringify(rest) : null,
    createdAt || now
  );
}

/**
 * Seeds initial baseline records into SQLite3 if the database is brand new
 */
export async function seedInitialDataIfEmpty(db = getSqliteDb()) {
  if (!db || isSeeded) return;

  try {
    const bizRow = db.prepare('SELECT id FROM businesses WHERE id = ?').get('b101-0001');
    if (bizRow) {
      isSeeded = true;
      return;
    }

    const now = new Date().toISOString();

    withTransaction(db, () => {
      const bizDoc = { id: 'b101-0001' };
      const userDoc = { id: 'u101-0001', email: '' };

      db.prepare(`
        INSERT OR IGNORE INTO businesses (
          id, user_id, name, description, industry, support_email, support_email_verified,
          support_phone, address, timezone, business_hours, currency, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        bizDoc.id || 'b101-0001',
        userDoc.id || 'u101-0001',
        bizDoc.name || '',
        bizDoc.description || '',
        bizDoc.industry || '',
        bizDoc.supportEmail || '',
        bizDoc.supportEmailVerified ? 1 : 0,
        bizDoc.supportPhone || '',
        bizDoc.address || '',
        bizDoc.timezone || 'UTC',
        bizDoc.businessHours || '',
        bizDoc.currency || 'USD',
        now,
        now
      );

      db.prepare(`
        INSERT OR IGNORE INTO automation_settings (
          business_id, user_id, auto_reply_enabled, welcome_message, followup_delay_hours,
          followup_message, confidence_threshold, auto_replies_json, auto_reply_to_all,
          ai_instructions, linked_device_json, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        bizDoc.id || 'b101-0001',
        userDoc.id || 'u101-0001',
        1,
        'Hello! Thank you for contacting us. How can we help you today?',
        4,
        'Hi! Just following up to see if you have any questions.',
        0.75,
        '{}',
        1,
        '',
        '{}',
        now
      );

      db.prepare(`
        INSERT OR IGNORE INTO whatsapp_connections (
          business_id, id, user_id, status, connection_type, connection_status, provider,
          business_name, phone_number, phone_number_id, waba_id, share_link, custom_greeting,
          webhook_verified, is_sandbox, quality_rating, messaging_limit_tier, verified_name,
          graph_api_version, last_connected_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        bizDoc.id || 'b101-0001',
        'waconn-b101-0001',
        userDoc.id || 'u101-0001',
        'not_connected',
        'none',
        'disconnected',
        'meta_cloud_api',
        '',
        '',
        '',
        '',
        '',
        0,
        0,
        'HIGH',
        'TIER_1K (1,000 conversations/24h)',
        '',
        'v21.0',
        null,
        now
      );

    });

    isSeeded = true;
  } catch (err) {
    console.warn('[SQLite] Seeding warning:', err.message);
  }
}

// ============================================================================
// DATA ACCESS LAYER (POWERED BY NATIVE NODE.JS SQLITE3)
// ============================================================================

/**
 * Returns full composite data matching the AppData contract
 */
export async function getFullData(userEmailOrId = null) {
  const db = getSqliteDb();

  const now = Date.now();
  if (memoryCache && now - memoryCacheTime < CACHE_TTL_MS) {
    if (userEmailOrId) {
      const norm = userEmailOrId.trim().toLowerCase();
      const match =
        memoryCache.user &&
        ((memoryCache.user.email || '').toLowerCase() === norm ||
          memoryCache.user.id === userEmailOrId);
      if (match) return memoryCache;
    } else {
      return memoryCache;
    }
  }

  await seedInitialDataIfEmpty(db);

  try {
    let userRow = null;
    if (userEmailOrId) {
      const norm = userEmailOrId.trim().toLowerCase();
      userRow =
        db.prepare('SELECT * FROM users WHERE lower(email) = ? LIMIT 1').get(norm) ||
        db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(userEmailOrId);
    }
    if (!userRow) {
      userRow = db.prepare('SELECT * FROM users ORDER BY updated_at DESC LIMIT 1').get();
    }

    const waRow = db
      .prepare('SELECT * FROM whatsapp_connections WHERE business_id = ?')
      .get('b101-0001');
    const bizRow = db
      .prepare('SELECT * FROM businesses WHERE id = ?')
      .get('b101-0001');
    const autoRow = db
      .prepare('SELECT * FROM automation_settings WHERE business_id = ?')
      .get('b101-0001');

    const mappedUser = mapUserRow(userRow, waRow);
    const mappedBiz = mapBusinessRow(bizRow);
    const mappedAuto = mapAutomationRow(autoRow);
    const mappedWa = mapWhatsAppRow(waRow, mappedBiz.name);
    const linkedDevice = safeJsonParse(autoRow?.linked_device_json, {});

    const kbRows = db
      .prepare('SELECT * FROM knowledge_base_items ORDER BY updated_at DESC')
      .all();
    const knowledgeBase = kbRows.map(k => ({
      id: k.id,
      category: k.category,
      categoryLabel: k.category_label || k.category,
      title: k.title,
      content: k.content,
      updatedAt: k.updated_at
    }));

    const convRows = db
      .prepare('SELECT * FROM conversations ORDER BY updated_at DESC')
      .all();
    const allMsgRows = db
      .prepare('SELECT * FROM messages ORDER BY created_at ASC, rowid ASC')
      .all();

    const msgsByConv = new Map();
    for (const m of allMsgRows) {
      if (!msgsByConv.has(m.conversation_id)) {
        msgsByConv.set(m.conversation_id, []);
      }
      msgsByConv.get(m.conversation_id).push(mapMessageRow(m));
    }

    const conversations = convRows.map(c => ({
      id: c.id,
      contactName: c.contact_name || 'Customer',
      phoneNumber: c.phone_number || '',
      rawPhone: c.raw_phone || null,
      whatsappId: c.whatsapp_id || null,
      status: c.status || 'new',
      needsAttention: Boolean(c.needs_attention),
      isHumanAssigned: Boolean(c.is_human_assigned),
      assignedTo: c.assigned_to || 'AI Assistant',
      lastMessagePreview: c.last_message_preview || '',
      lastMessageTime: c.last_message_time || '',
      messages: msgsByConv.get(c.id) || [],
      updatedAt: c.updated_at
    }));

    const teamRows = db
      .prepare('SELECT * FROM team_members ORDER BY created_at ASC')
      .all();
    const team = teamRows.map(t => ({
      id: t.id,
      name: t.name,
      email: t.email,
      role: t.role || 'Agent',
      status: t.status || 'Active'
    }));

    const delRows = db
      .prepare('SELECT * FROM data_deletion_requests ORDER BY requested_at DESC LIMIT 50')
      .all();
    const dataDeletionRequests = delRows.map(d => ({
      confirmationCode: d.confirmation_code,
      userId: d.user_id || null,
      identifier: d.identifier || '',
      requestType: d.request_type || 'customer_conversation_purge',
      reason: d.reason || '',
      status: d.status || 'completed',
      source: d.source || 'web_form',
      details: d.details || '',
      retentionExceptions: d.retention_exceptions || '',
      requestedAt: d.requested_at,
      completedAt: d.completed_at || null
    }));

    const fullData = {
      business: mappedBiz,
      user: mappedUser,
      whatsapp: mappedWa,
      automation: mappedAuto,
      linkedDevice,
      knowledgeBase,
      conversations,
      team,
      dataDeletionRequests
    };

    memoryCache = fullData;
    memoryCacheTime = Date.now();
    return fullData;
  } catch (err) {
    console.error('[SQLite] Error in getFullData:', err.message);
    throw err;
  }
}

export const sqlGetFullData = getFullData;

/**
 * Saves or updates a user in SQLite.
 */
export async function upsertUser({
  email,
  fullName = '',
  role = 'owner',
  isEmailVerified = false,
  emailVerifiedAt = null,
  onboardingCompleted = undefined,
  onboardingStatus = undefined,
  onboardingSkipped = undefined
}) {
  const normEmail = (email || '').trim().toLowerCase();
  if (!normEmail) throw new Error('Email is required');

  const now = new Date().toISOString();
  const db = getSqliteDb();

  const existing = db
    .prepare('SELECT * FROM users WHERE lower(email) = ? LIMIT 1')
    .get(normEmail);

  let userId;
  let userData;

  if (existing) {
    userId = existing.id;
    const nextCompleted =
      onboardingCompleted !== undefined
        ? Boolean(onboardingCompleted)
        : Boolean(existing.onboarding_completed);
    const nextStatus =
      onboardingStatus || existing.onboarding_status || 'onboarding_pending';
    const nextSkipped =
      onboardingSkipped !== undefined
        ? Boolean(onboardingSkipped)
        : Boolean(existing.onboarding_skipped);
    const nextVerified =
      isEmailVerified !== undefined
        ? Boolean(isEmailVerified)
        : Boolean(existing.is_email_verified);
    const nextVerifiedAt = emailVerifiedAt || existing.email_verified_at || null;
    const nextName = fullName || existing.full_name || 'Business Owner';
    const nextRole = role || existing.role || 'owner';

    db.prepare(`
      UPDATE users
      SET full_name = ?, role = ?, is_email_verified = ?, email_verified_at = ?,
          onboarding_completed = ?, onboarding_status = ?, onboarding_skipped = ?, updated_at = ?
      WHERE id = ?
    `).run(
      nextName,
      nextRole,
      nextVerified ? 1 : 0,
      nextVerifiedAt,
      nextCompleted ? 1 : 0,
      nextStatus,
      nextSkipped ? 1 : 0,
      now,
      userId
    );

    userData = {
      id: userId,
      email: normEmail,
      fullName: nextName,
      role: nextRole,
      isEmailVerified: nextVerified,
      emailVerifiedAt: nextVerifiedAt,
      onboardingCompleted: nextCompleted,
      onboarding_completed: nextCompleted,
      onboardingStatus: nextStatus,
      onboarding_status: nextStatus,
      onboardingSkipped: nextSkipped,
      onboarding_skipped: nextSkipped,
      createdAt: existing.created_at,
      updatedAt: now
    };
  } else {
    userId = `u-${Date.now()}`;
    const isCompleted =
      onboardingCompleted !== undefined ? Boolean(onboardingCompleted) : false;
    const status =
      onboardingStatus || (isCompleted ? 'meta_connected' : 'onboarding_pending');
    const isSkipped = Boolean(onboardingSkipped);

    db.prepare(`
      INSERT INTO users (
        id, email, full_name, role, is_email_verified, email_verified_at,
        onboarding_completed, onboarding_status, onboarding_skipped, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      normEmail,
      fullName || 'Business Owner',
      role,
      isEmailVerified ? 1 : 0,
      emailVerifiedAt,
      isCompleted ? 1 : 0,
      status,
      isSkipped ? 1 : 0,
      now,
      now
    );

    userData = {
      id: userId,
      email: normEmail,
      fullName: fullName || 'Business Owner',
      role,
      isEmailVerified: Boolean(isEmailVerified),
      emailVerifiedAt,
      onboardingCompleted: isCompleted,
      onboarding_completed: isCompleted,
      onboardingStatus: status,
      onboarding_status: status,
      onboardingSkipped: isSkipped,
      onboarding_skipped: isSkipped,
      createdAt: now,
      updatedAt: now
    };
  }

  memoryCache = null;

  return {
    id: userId,
    email: normEmail,
    fullName: userData.fullName,
    full_name: userData.fullName,
    role: userData.role,
    isEmailVerified: userData.isEmailVerified,
    is_email_verified: userData.isEmailVerified ? 1 : 0,
    emailVerifiedAt: userData.emailVerifiedAt,
    email_verified_at: userData.emailVerifiedAt,
    onboardingCompleted: userData.onboardingCompleted,
    onboarding_completed: userData.onboarding_completed,
    onboardingStatus: userData.onboardingStatus,
    onboarding_status: userData.onboarding_status,
    onboardingSkipped: userData.onboardingSkipped,
    onboarding_skipped: userData.onboarding_skipped
  };
}

export const sqlUpsertUser = upsertUser;

/**
 * Updates business profile settings in SQLite3
 */
export async function updateBusinessSettings(payload) {
  const db = getSqliteDb();
  const now = new Date().toISOString();

  await seedInitialDataIfEmpty(db);

  const existing = mapBusinessRow(
    db.prepare('SELECT * FROM businesses WHERE id = ?').get('b101-0001')
  );

  const updated = {
    ...existing,
    ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
    ...(payload.description !== undefined ? { description: payload.description.trim() } : {}),
    ...(payload.industry !== undefined ? { industry: payload.industry.trim() } : {}),
    ...(payload.supportEmail !== undefined ? { supportEmail: payload.supportEmail.trim() } : {}),
    ...(payload.supportPhone !== undefined ? { supportPhone: payload.supportPhone.trim() } : {}),
    ...(payload.address !== undefined ? { address: payload.address.trim() } : {}),
    ...(payload.timezone !== undefined ? { timezone: payload.timezone.trim() } : {}),
    ...(payload.businessHours !== undefined ? { businessHours: payload.businessHours.trim() } : {}),
    ...(payload.currency !== undefined ? { currency: payload.currency.trim() } : {}),
    updatedAt: now
  };

  db.prepare(`
    INSERT INTO businesses (
      id, user_id, name, description, industry, support_email, support_email_verified,
      support_phone, address, timezone, business_hours, currency, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      description = excluded.description,
      industry = excluded.industry,
      support_email = excluded.support_email,
      support_phone = excluded.support_phone,
      address = excluded.address,
      timezone = excluded.timezone,
      business_hours = excluded.business_hours,
      currency = excluded.currency,
      updated_at = excluded.updated_at
  `).run(
    'b101-0001',
    'u101-0001',
    updated.name,
    updated.description,
    updated.industry,
    updated.supportEmail,
    updated.supportEmailVerified ? 1 : 0,
    updated.supportPhone,
    updated.address,
    updated.timezone,
    updated.businessHours,
    updated.currency || 'USD',
    now,
    now
  );

  memoryCache = null;
  return updated;
}

export const sqlUpdateBusinessSettings = updateBusinessSettings;

/**
 * Knowledge Base SQLite3 CRUD operations
 */
export async function getKnowledgeBase(category = null, search = null) {
  const db = getSqliteDb();
  const rows = db
    .prepare('SELECT * FROM knowledge_base_items ORDER BY updated_at DESC')
    .all();

  let items = rows.map(d => ({
    id: d.id,
    category: d.category,
    categoryLabel: d.category_label || d.category,
    title: d.title || '',
    content: d.content || '',
    updatedAt: d.updated_at
  }));

  if (category && category !== 'all') {
    const targetCat = category === 'faqs' ? 'faq' : category;
    items = items.filter(k => k.category === category || k.category === targetCat);
  }

  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    items = items.filter(
      k =>
        (k.title && k.title.toLowerCase().includes(q)) ||
        (k.content && k.content.toLowerCase().includes(q))
    );
  }

  return items;
}

export const sqlGetKnowledgeBase = getKnowledgeBase;

export async function createKnowledgeItem(item) {
  const db = getSqliteDb();
  const now = new Date().toISOString();
  const id = item.id || `kb-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

  const docData = {
    id,
    businessId: 'b101-0001',
    userId: item.userId || null,
    category: item.category,
    categoryLabel: item.categoryLabel || item.category,
    title: (item.title || '').trim(),
    content: (item.content || '').trim(),
    createdAt: now,
    updatedAt: now
  };

  db.prepare(`
    INSERT INTO knowledge_base_items (
      id, business_id, user_id, category, category_label, title, content, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    docData.id,
    docData.businessId,
    docData.userId,
    docData.category,
    docData.categoryLabel,
    docData.title,
    docData.content,
    docData.createdAt,
    docData.updatedAt
  );

  memoryCache = null;

  return {
    id,
    category: docData.category,
    categoryLabel: docData.categoryLabel,
    title: docData.title,
    content: docData.content,
    updatedAt: now
  };
}

export const sqlCreateKnowledgeItem = createKnowledgeItem;

export async function updateKnowledgeItem(id, payload) {
  const db = getSqliteDb();
  const now = new Date().toISOString();

  const existing = db.prepare('SELECT * FROM knowledge_base_items WHERE id = ?').get(id);
  const clean = { updatedAt: now };
  if (payload.title !== undefined) clean.title = payload.title.trim();
  if (payload.content !== undefined) clean.content = payload.content.trim();
  if (payload.category !== undefined) clean.category = payload.category;
  if (payload.categoryLabel !== undefined) clean.categoryLabel = payload.categoryLabel;

  let found = null;
  if (existing) {
    const nextTitle = clean.title ?? existing.title;
    const nextContent = clean.content ?? existing.content;
    const nextCategory = clean.category ?? existing.category;
    const nextCategoryLabel = clean.categoryLabel ?? existing.category_label;

    db.prepare(`
      UPDATE knowledge_base_items
      SET category = ?, category_label = ?, title = ?, content = ?, updated_at = ?
      WHERE id = ?
    `).run(nextCategory, nextCategoryLabel, nextTitle, nextContent, now, id);

    found = {
      id,
      category: nextCategory,
      categoryLabel: nextCategoryLabel,
      title: nextTitle,
      content: nextContent,
      updatedAt: now
    };
  }

  memoryCache = null;
  return found || { id, ...clean };
}

export const sqlUpdateKnowledgeItem = updateKnowledgeItem;

export async function deleteKnowledgeItem(id) {
  const db = getSqliteDb();
  db.prepare('DELETE FROM knowledge_base_items WHERE id = ?').run(id);

  memoryCache = null;
  return true;
}

export const sqlDeleteKnowledgeItem = deleteKnowledgeItem;

export async function bulkCreateKnowledgeItems(items) {
  const db = getSqliteDb();
  const created = [];
  const now = new Date().toISOString();

  for (const item of items) {
    const id = item.id || `kb-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    created.push({
      id,
      businessId: 'b101-0001',
      userId: item.userId || null,
      category: item.category,
      categoryLabel: item.categoryLabel || item.category,
      title: (item.title || '').trim(),
      content: (item.content || '').trim(),
      createdAt: now,
      updatedAt: now
    });
  }

  if (created.length > 0) {
    withTransaction(db, () => {
      const stmt = db.prepare(`
        INSERT OR REPLACE INTO knowledge_base_items (
          id, business_id, user_id, category, category_label, title, content, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const docData of created) {
        stmt.run(
          docData.id,
          docData.businessId,
          docData.userId,
          docData.category,
          docData.categoryLabel,
          docData.title,
          docData.content,
          docData.createdAt,
          docData.updatedAt
        );
      }
    });
  }

  memoryCache = null;
  return created;
}

export const sqlBulkCreateKnowledgeItems = bulkCreateKnowledgeItems;

/**
 * Automation settings update in SQLite3
 */
export async function updateAutomation(payload) {
  const db = getSqliteDb();
  const now = new Date().toISOString();

  await seedInitialDataIfEmpty(db);

  const existingRow = db
    .prepare('SELECT * FROM automation_settings WHERE business_id = ?')
    .get('b101-0001');
  const existing = mapAutomationRow(existingRow);

  const updated = {
    ...existing,
    ...(payload.autoReplyEnabled !== undefined
      ? { autoReplyEnabled: Boolean(payload.autoReplyEnabled) }
      : {}),
    ...(payload.welcomeMessage !== undefined
      ? { welcomeMessage: payload.welcomeMessage.trim() }
      : {}),
    ...(payload.followupDelayHours !== undefined
      ? { followupDelayHours: Number(payload.followupDelayHours) }
      : {}),
    ...(payload.followupMessage !== undefined
      ? { followupMessage: payload.followupMessage.trim() }
      : {}),
    ...(payload.confidenceThreshold !== undefined
      ? { confidenceThreshold: Number(payload.confidenceThreshold) }
      : {}),
    ...(payload.autoReplies !== undefined ? { autoReplies: payload.autoReplies } : {}),
    ...(payload.autoReplyToAll !== undefined
      ? { autoReplyToAll: Boolean(payload.autoReplyToAll) }
      : {}),
    ...(payload.aiInstructions !== undefined
      ? { aiInstructions: String(payload.aiInstructions) }
      : {}),
    updatedAt: now
  };

  db.prepare(`
    INSERT INTO automation_settings (
      business_id, user_id, auto_reply_enabled, welcome_message, followup_delay_hours,
      followup_message, confidence_threshold, auto_replies_json, auto_reply_to_all,
      ai_instructions, linked_device_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(business_id) DO UPDATE SET
      auto_reply_enabled = excluded.auto_reply_enabled,
      welcome_message = excluded.welcome_message,
      followup_delay_hours = excluded.followup_delay_hours,
      followup_message = excluded.followup_message,
      confidence_threshold = excluded.confidence_threshold,
      auto_replies_json = excluded.auto_replies_json,
      auto_reply_to_all = excluded.auto_reply_to_all,
      ai_instructions = excluded.ai_instructions,
      updated_at = excluded.updated_at
  `).run(
    'b101-0001',
    'u101-0001',
    updated.autoReplyEnabled ? 1 : 0,
    updated.welcomeMessage,
    updated.followupDelayHours,
    updated.followupMessage,
    updated.confidenceThreshold,
    JSON.stringify(updated.autoReplies || {}),
    updated.autoReplyToAll !== false ? 1 : 0,
    updated.aiInstructions || '',
    existingRow?.linked_device_json || '{}',
    now
  );

  memoryCache = null;
  return updated;
}

export const sqlUpdateAutomation = updateAutomation;

/**
 * WhatsApp connection update in SQLite3
 */
export async function updateWhatsAppConnection(payload) {
  const db = getSqliteDb();
  const now = new Date().toISOString();

  await seedInitialDataIfEmpty(db);

  const existing = db
    .prepare('SELECT * FROM whatsapp_connections WHERE business_id = ?')
    .get('b101-0001');

  const status = payload.status || existing?.status || 'connected';
  const connectionStatus =
    payload.connectionStatus ||
    payload.connection_status ||
    (status === 'connected' ? 'connected' : 'disconnected');
  const connectionType =
    payload.connectionType ||
    payload.connection_type ||
    payload.provider ||
    existing?.connection_type ||
    'meta_cloud_api';

  const clean = {
    businessId: 'b101-0001',
    status,
    connectionType,
    connectionStatus,
    provider: payload.provider || existing?.provider || 'meta_cloud_api',
    phoneNumber: payload.phoneNumber ?? existing?.phone_number ?? '',
    phoneNumberId: payload.phoneNumberId ?? existing?.phone_number_id ?? '',
    wabaId: payload.wabaId ?? existing?.waba_id ?? '',
    webhookVerified: Boolean(payload.webhookVerified),
    isSandbox: Boolean(payload.isSandbox),
    lastConnectedAt: payload.lastConnectedAt || existing?.last_connected_at || now,
    graphApiVersion: payload.graphApiVersion || existing?.graph_api_version || 'v21.0',
    updatedAt: now
  };

  db.prepare(`
    INSERT INTO whatsapp_connections (
      business_id, id, user_id, status, connection_type, connection_status, provider,
      phone_number, phone_number_id, waba_id, webhook_verified, is_sandbox,
      last_connected_at, graph_api_version, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(business_id) DO UPDATE SET
      status = excluded.status,
      connection_type = excluded.connection_type,
      connection_status = excluded.connection_status,
      provider = excluded.provider,
      phone_number = excluded.phone_number,
      phone_number_id = excluded.phone_number_id,
      waba_id = excluded.waba_id,
      webhook_verified = excluded.webhook_verified,
      is_sandbox = excluded.is_sandbox,
      last_connected_at = excluded.last_connected_at,
      graph_api_version = excluded.graph_api_version,
      updated_at = excluded.updated_at
  `).run(
    'b101-0001',
    'waconn-b101-0001',
    'u101-0001',
    clean.status,
    clean.connectionType,
    clean.connectionStatus,
    clean.provider,
    clean.phoneNumber,
    clean.phoneNumberId,
    clean.wabaId,
    clean.webhookVerified ? 1 : 0,
    clean.isSandbox ? 1 : 0,
    clean.lastConnectedAt,
    clean.graphApiVersion,
    now
  );

  memoryCache = null;
  return clean;
}

export const sqlUpdateWhatsAppConnection = updateWhatsAppConnection;

/**
 * Team member insert in SQLite3
 */
export async function addTeamMember(member) {
  const db = getSqliteDb();
  const id = member.id || `tm-${Date.now()}`;
  const now = new Date().toISOString();

  const clean = {
    id,
    businessId: 'b101-0001',
    name: member.name.trim(),
    email: member.email.trim(),
    role: member.role || 'Agent',
    status: member.status || 'Active',
    createdAt: now
  };

  db.prepare(`
    INSERT INTO team_members (id, business_id, name, email, role, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(clean.id, clean.businessId, clean.name, clean.email, clean.role, clean.status, clean.createdAt);

  memoryCache = null;
  return clean;
}

export const sqlAddTeamMember = addTeamMember;

/**
 * Conversation & Message SQLite3 Operations
 */
export async function upsertConversation(conv) {
  const db = getSqliteDb();
  const id = conv.id || `conv-${Date.now()}`;
  const now = new Date().toISOString();

  const clean = {
    id,
    businessId: 'b101-0001',
    contactName: conv.contactName || 'Customer',
    phoneNumber: conv.phoneNumber || '',
    rawPhone: conv.rawPhone || '',
    whatsappId: conv.whatsappId || '',
    status: conv.status || 'new',
    needsAttention: Boolean(conv.needsAttention),
    isHumanAssigned: Boolean(conv.isHumanAssigned),
    assignedTo: conv.assignedTo || 'AI Assistant',
    lastMessagePreview: conv.lastMessagePreview || '',
    lastMessageTime: conv.lastMessageTime || '',
    updatedAt: now
  };

  withTransaction(db, () => {
    db.prepare(`
      INSERT INTO conversations (
        id, business_id, user_id, contact_name, phone_number, raw_phone, whatsapp_id,
        status, needs_attention, is_human_assigned, assigned_to, last_message_preview,
        last_message_time, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        contact_name = excluded.contact_name,
        phone_number = excluded.phone_number,
        raw_phone = excluded.raw_phone,
        whatsapp_id = excluded.whatsapp_id,
        status = excluded.status,
        needs_attention = excluded.needs_attention,
        is_human_assigned = excluded.is_human_assigned,
        assigned_to = excluded.assigned_to,
        last_message_preview = excluded.last_message_preview,
        last_message_time = excluded.last_message_time,
        updated_at = excluded.updated_at
    `).run(
      clean.id,
      clean.businessId,
      'u101-0001',
      clean.contactName,
      clean.phoneNumber,
      clean.rawPhone,
      clean.whatsappId,
      clean.status,
      clean.needsAttention ? 1 : 0,
      clean.isHumanAssigned ? 1 : 0,
      clean.assignedTo,
      clean.lastMessagePreview,
      clean.lastMessageTime,
      clean.updatedAt
    );

    if (Array.isArray(conv.messages)) {
      for (const m of conv.messages) {
        upsertMessageRow(db, clean.id, m, now);
      }
    }
  });

  memoryCache = null;
  return id;
}

export const sqlUpsertConversation = upsertConversation;

export async function addMessageToConversation(conversationId, msg) {
  const db = getSqliteDb();
  const now = new Date().toISOString();
  const id =
    msg.id || `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

  const newMsg = {
    ...msg,
    id,
    sender: msg.sender,
    text: msg.text,
    timestamp:
      msg.timestamp ||
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    deliveryStatus: msg.deliveryStatus || 'delivered',
    groundedIn: msg.groundedIn || null,
    createdAt: msg.createdAt || now
  };

  withTransaction(db, () => {
    const existingConv = db
      .prepare('SELECT id FROM conversations WHERE id = ?')
      .get(conversationId);

    if (!existingConv) {
      db.prepare(`
        INSERT INTO conversations (
          id, business_id, user_id, last_message_preview, last_message_time, updated_at
        ) VALUES (?, 'b101-0001', 'u101-0001', ?, ?, ?)
      `).run(
        conversationId,
        String(newMsg.text || '').slice(0, 100),
        newMsg.timestamp,
        now
      );
    } else {
      db.prepare(`
        UPDATE conversations
        SET last_message_preview = ?, last_message_time = ?, updated_at = ?
        WHERE id = ?
      `).run(
        String(newMsg.text || '').slice(0, 100),
        newMsg.timestamp,
        now,
        conversationId
      );
    }

    upsertMessageRow(db, conversationId, newMsg, now);
  });

  memoryCache = null;
  return newMsg;
}

export const sqlAddMessageToConversation = addMessageToConversation;

export async function updateConversationHandover(id, isHumanAssigned, assignedTo) {
  const db = getSqliteDb();
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE conversations
    SET is_human_assigned = ?, assigned_to = ?, updated_at = ?
    WHERE id = ?
  `).run(isHumanAssigned ? 1 : 0, assignedTo, now, id);

  memoryCache = null;
}

export const sqlUpdateConversationHandover = updateConversationHandover;

export async function updateConversationStatus(id, status) {
  const db = getSqliteDb();
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE conversations
    SET status = ?, updated_at = ?
    WHERE id = ?
  `).run(status, now, id);

  memoryCache = null;
}

export const sqlUpdateConversationStatus = updateConversationStatus;

export async function purgeMatchingConversations(identifier) {
  const db = getSqliteDb();
  const cleanId = String(identifier || '').replace(/\s+/g, '');
  let count = 0;

  if (cleanId) {
    const rows = db
      .prepare('SELECT id, phone_number, raw_phone, whatsapp_id FROM conversations')
      .all();

    const toDelete = [];
    for (const r of rows) {
      const phone = (r.phone_number || '').replace(/\s+/g, '');
      const raw = (r.raw_phone || '').replace(/\s+/g, '');
      const wa = (r.whatsapp_id || '').replace(/\s+/g, '');
      if (phone.includes(cleanId) || raw.includes(cleanId) || wa.includes(cleanId)) {
        toDelete.push(r.id);
      }
    }

    if (toDelete.length > 0) {
      withTransaction(db, () => {
        const delStmt = db.prepare('DELETE FROM conversations WHERE id = ?');
        for (const id of toDelete) {
          delStmt.run(id);
        }
      });
      count = toDelete.length;
    }
  }

  memoryCache = null;
  return count;
}

export const sqlPurgeMatchingConversations = purgeMatchingConversations;

export async function wipeAccountData() {
  const db = getSqliteDb();
  const now = new Date().toISOString();

  const convRow = db.prepare('SELECT COUNT(*) AS cnt FROM conversations').get();
  const kbRow = db.prepare('SELECT COUNT(*) AS cnt FROM knowledge_base_items').get();
  const convCount = convRow?.cnt || 0;
  const kbCount = kbRow?.cnt || 0;

  withTransaction(db, () => {
    db.prepare('DELETE FROM messages').run();
    db.prepare('DELETE FROM conversations').run();
    db.prepare('DELETE FROM knowledge_base_items').run();
    db.prepare('DELETE FROM team_members').run();
    db.prepare('DELETE FROM whatsapp_sessions').run();

    db.prepare(`
      UPDATE automation_settings
      SET auto_reply_enabled = 0, updated_at = ?
      WHERE business_id = 'b101-0001'
    `).run(now);

    db.prepare(`
      UPDATE whatsapp_connections
      SET status = 'not_connected',
          connection_type = 'none',
          connection_status = 'disconnected',
          phone_number = '',
          phone_number_id = '',
          waba_id = '',
          share_link = '',
          encrypted_access_token = NULL,
          webhook_verified = 0,
          is_sandbox = 0,
          last_connected_at = NULL,
          updated_at = ?
      WHERE business_id = 'b101-0001'
    `).run(now);
  });

  memoryCache = null;
  return { convCount, kbCount };
}

export const sqlWipeAccountData = wipeAccountData;

/**
 * Data Deletion Request SQLite3 Operations
 */
export async function insertDeletionRequest(req) {
  const db = getSqliteDb();
  const code = req.confirmationCode;
  const id = req.id || `del-${code || Date.now()}`;

  const clean = {
    id,
    confirmationCode: code,
    userId: req.userId || null,
    identifier: req.identifier || '',
    requestType: req.requestType || 'customer_conversation_purge',
    reason: req.reason || '',
    status: req.status || 'completed',
    source: req.source || 'web_form',
    details: req.details || '',
    retentionExceptions: req.retentionExceptions || '',
    requestedAt: req.requestedAt,
    completedAt: req.completedAt || null
  };

  db.prepare(`
    INSERT INTO data_deletion_requests (
      id, confirmation_code, user_id, identifier, request_type, reason,
      status, source, details, retention_exceptions, requested_at, completed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(confirmation_code) DO UPDATE SET
      status = excluded.status,
      details = excluded.details,
      retention_exceptions = excluded.retention_exceptions,
      completed_at = excluded.completed_at
  `).run(
    clean.id,
    clean.confirmationCode,
    clean.userId,
    clean.identifier,
    clean.requestType,
    clean.reason,
    clean.status,
    clean.source,
    clean.details,
    clean.retentionExceptions,
    clean.requestedAt,
    clean.completedAt
  );

  memoryCache = null;
}

export const sqlInsertDeletionRequest = insertDeletionRequest;

export async function getDeletionRequest(code) {
  const db = getSqliteDb();
  const d = db
    .prepare('SELECT * FROM data_deletion_requests WHERE confirmation_code = ?')
    .get(code);

  if (d) {
    return {
      confirmation_code: d.confirmation_code,
      confirmationCode: d.confirmation_code,
      user_id: d.user_id,
      identifier: d.identifier,
      request_type: d.request_type,
      reason: d.reason,
      status: d.status,
      source: d.source,
      details: d.details,
      retention_exceptions: d.retention_exceptions,
      requested_at: d.requested_at,
      completed_at: d.completed_at
    };
  }

  return null;
}

export const sqlGetDeletionRequest = getDeletionRequest;

/**
 * Writes updated application state directly into SQLite tables.
 */
export async function saveFullDb(data) {
  if (!data) return false;

  memoryCache = data;
  memoryCacheTime = Date.now();

  const db = getSqliteDb();
  const now = new Date().toISOString();

  try {
    withTransaction(db, () => {
      if (data.business) {
        const b = data.business;
        db.prepare(`
          INSERT INTO businesses (
            id, user_id, name, description, industry, support_email, support_email_verified,
            support_phone, address, timezone, business_hours, currency, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            description = excluded.description,
            industry = excluded.industry,
            support_email = excluded.support_email,
            support_email_verified = excluded.support_email_verified,
            support_phone = excluded.support_phone,
            address = excluded.address,
            timezone = excluded.timezone,
            business_hours = excluded.business_hours,
            currency = excluded.currency,
            updated_at = excluded.updated_at
        `).run(
          b.id || 'b101-0001',
          data.user?.id || 'u101-0001',
          b.name || '',
          b.description || '',
          b.industry || '',
          b.supportEmail || '',
          b.supportEmailVerified ? 1 : 0,
          b.supportPhone || '',
          b.address || '',
          b.timezone || 'UTC',
          b.businessHours || '',
          b.currency || 'USD',
          now,
          now
        );
      }

      if (data.user && data.user.email) {
        const u = data.user;
        db.prepare(`
          INSERT INTO users (
            id, email, full_name, role, is_email_verified, email_verified_at,
            onboarding_completed, onboarding_status, onboarding_skipped, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            email = excluded.email,
            full_name = excluded.full_name,
            role = excluded.role,
            is_email_verified = excluded.is_email_verified,
            email_verified_at = excluded.email_verified_at,
            onboarding_completed = excluded.onboarding_completed,
            onboarding_status = excluded.onboarding_status,
            onboarding_skipped = excluded.onboarding_skipped,
            updated_at = excluded.updated_at
        `).run(
          u.id || 'u101-0001',
          u.email.toLowerCase(),
          u.fullName || u.full_name || '',
          u.role || 'owner',
          u.isEmailVerified || u.is_email_verified ? 1 : 0,
          u.emailVerifiedAt || u.email_verified_at || null,
          u.onboardingCompleted ?? u.onboarding_completed ? 1 : 0,
          u.onboardingStatus || u.onboarding_status || 'onboarding_pending',
          u.onboardingSkipped ?? u.onboarding_skipped ? 1 : 0,
          now,
          now
        );
      }

      if (data.automation || data.linkedDevice) {
        const a = data.automation || {};
        const ld = data.linkedDevice || {};
        db.prepare(`
          INSERT INTO automation_settings (
            business_id, user_id, auto_reply_enabled, welcome_message, followup_delay_hours,
            followup_message, confidence_threshold, auto_replies_json, auto_reply_to_all,
            ai_instructions, linked_device_json, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(business_id) DO UPDATE SET
            auto_reply_enabled = excluded.auto_reply_enabled,
            welcome_message = excluded.welcome_message,
            followup_delay_hours = excluded.followup_delay_hours,
            followup_message = excluded.followup_message,
            confidence_threshold = excluded.confidence_threshold,
            auto_replies_json = excluded.auto_replies_json,
            auto_reply_to_all = excluded.auto_reply_to_all,
            ai_instructions = excluded.ai_instructions,
            linked_device_json = excluded.linked_device_json,
            updated_at = excluded.updated_at
        `).run(
          'b101-0001',
          data.user?.id || 'u101-0001',
          a.autoReplyEnabled !== false ? 1 : 0,
          a.welcomeMessage || 'Hello! Thank you for contacting us. How can we help you today?',
          Number(a.followupDelayHours) || 4,
          a.followupMessage || 'Hi! Just following up to see if you have any questions.',
          Number(a.confidenceThreshold) || 0.75,
          JSON.stringify(a.autoReplies || {}),
          a.autoReplyToAll !== false ? 1 : 0,
          a.aiInstructions || '',
          JSON.stringify(ld),
          now
        );
      }

      if (data.whatsapp) {
        const w = data.whatsapp;
        const existingWa = db
          .prepare('SELECT encrypted_access_token FROM whatsapp_connections WHERE business_id = ?')
          .get('b101-0001');

        db.prepare(`
          INSERT INTO whatsapp_connections (
            business_id, id, user_id, status, connection_type, connection_status, provider,
            business_name, phone_number, phone_number_id, waba_id, share_link, custom_greeting,
            encrypted_access_token, webhook_verified, is_sandbox, quality_rating,
            messaging_limit_tier, verified_name, linked_jid, graph_api_version,
            last_connected_at, last_disconnected_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(business_id) DO UPDATE SET
            status = excluded.status,
            connection_type = excluded.connection_type,
            connection_status = excluded.connection_status,
            provider = excluded.provider,
            business_name = excluded.business_name,
            phone_number = excluded.phone_number,
            phone_number_id = excluded.phone_number_id,
            waba_id = excluded.waba_id,
            share_link = excluded.share_link,
            custom_greeting = excluded.custom_greeting,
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
          'b101-0001',
          w.id || 'waconn-b101-0001',
          data.user?.id || 'u101-0001',
          w.status || 'not_connected',
          w.connectionType || w.connection_type || 'none',
          w.connectionStatus || w.connection_status || 'disconnected',
          w.provider || 'meta_cloud_api',
          w.businessName || w.business_name || '',
          w.phoneNumber || w.phone_number || '',
          w.phoneNumberId || w.phone_number_id || '',
          w.wabaId || w.waba_id || '',
          w.shareLink || w.share_link || '',
          w.customGreeting || w.custom_greeting || '',
          existingWa?.encrypted_access_token ?? null,
          w.webhookVerified ? 1 : 0,
          w.isSandbox ? 1 : 0,
          w.qualityRating || 'HIGH',
          w.messagingLimitTier || 'TIER_1K (1,000 conversations/24h)',
          w.verifiedName || '',
          w.linkedJid || null,
          w.graphApiVersion || 'v21.0',
          w.lastConnectedAt || null,
          w.lastDisconnectedAt || null,
          now
        );
      }

      if (Array.isArray(data.conversations)) {
        for (const conv of data.conversations) {
          db.prepare(`
            INSERT INTO conversations (
              id, business_id, user_id, contact_name, phone_number, raw_phone, whatsapp_id,
              status, needs_attention, is_human_assigned, assigned_to, last_message_preview,
              last_message_time, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              contact_name = excluded.contact_name,
              phone_number = excluded.phone_number,
              raw_phone = excluded.raw_phone,
              whatsapp_id = excluded.whatsapp_id,
              status = excluded.status,
              needs_attention = excluded.needs_attention,
              is_human_assigned = excluded.is_human_assigned,
              assigned_to = excluded.assigned_to,
              last_message_preview = excluded.last_message_preview,
              last_message_time = excluded.last_message_time,
              updated_at = excluded.updated_at
          `).run(
            conv.id,
            'b101-0001',
            'u101-0001',
            conv.contactName || 'Customer',
            conv.phoneNumber || '',
            conv.rawPhone || '',
            conv.whatsappId || '',
            conv.status || 'new',
            conv.needsAttention ? 1 : 0,
            conv.isHumanAssigned ? 1 : 0,
            conv.assignedTo || 'AI Assistant',
            conv.lastMessagePreview || '',
            conv.lastMessageTime || '',
            conv.updatedAt || now
          );

          if (Array.isArray(conv.messages)) {
            for (const m of conv.messages) {
              upsertMessageRow(db, conv.id, m, now);
            }
          }
        }
      }

      if (Array.isArray(data.dataDeletionRequests)) {
        for (const r of data.dataDeletionRequests.slice(0, 30)) {
          if (!r?.confirmationCode) continue;
          db.prepare(`
            INSERT INTO data_deletion_requests (
              id, confirmation_code, user_id, identifier, request_type, reason,
              status, source, details, retention_exceptions, requested_at, completed_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(confirmation_code) DO UPDATE SET
              status = excluded.status,
              details = excluded.details,
              retention_exceptions = excluded.retention_exceptions,
              completed_at = excluded.completed_at
          `).run(
            r.id || `del-${r.confirmationCode}`,
            r.confirmationCode,
            r.userId || null,
            r.identifier || '',
            r.requestType || 'customer_conversation_purge',
            r.reason || '',
            r.status || 'completed',
            r.source || 'web_form',
            r.details || '',
            r.retentionExceptions || '',
            r.requestedAt || now,
            r.completedAt || null
          );
        }
      }
    });
  } catch (err) {
    console.warn('[SQLite] saveFullDb transaction warning:', err.message);
  }

  return true;
}

// Re-export WhatsApp Device Connection, Onboarding & Credential Encryption operations
export {
  connectWhatsAppAccount,
  disconnectWhatsAppAccount,
  getWhatsAppDeviceStatus,
  connectMetaOnboarding,
  connectLinkedDeviceOnboarding,
  linkWhatsAppSharing,
  skipOnboarding,
  disconnectWhatsAppConnection,
  getOnboardingState,
  switchWhatsAppConnectionMode,
  encryptCredential,
  decryptCredential
};

export const sqlConnectWhatsAppAccount = connectWhatsAppAccount;
export const sqlDisconnectWhatsAppAccount = disconnectWhatsAppAccount;
export const sqlGetWhatsAppDeviceStatus = getWhatsAppDeviceStatus;
export const sqlConnectMetaOnboarding = connectMetaOnboarding;
export const sqlConnectLinkedDeviceOnboarding = connectLinkedDeviceOnboarding;
export const sqlLinkWhatsAppSharing = linkWhatsAppSharing;
export const sqlSkipOnboarding = skipOnboarding;
export const sqlDisconnectWhatsAppConnection = disconnectWhatsAppConnection;
export const sqlGetOnboardingState = getOnboardingState;
export const sqlSwitchWhatsAppConnectionMode = switchWhatsAppConnectionMode;
export const sqlEncryptCredential = encryptCredential;
export const sqlDecryptCredential = decryptCredential;
