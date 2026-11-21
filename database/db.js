/**
 * FlowPilot AI - Firebase Cloud Firestore Database Module
 * Uses Google Firebase Admin SDK with Cloud Firestore for persistent serverless cloud storage.
 * Works seamlessly across local Node.js and Vercel Serverless / Fluid Compute.
 */
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  getMarketingCustomers,
  getMarketingCampaigns,
  getMarketingTemplates,
  getMarketingOverviewStats,
  addMarketingCustomer,
  updateMarketingCustomer,
  deleteMarketingCustomer,
  importMarketingCustomers,
  optOutCustomer,
  createMarketingCampaign,
  updateMarketingCampaign,
  deleteMarketingCampaign,
  recordMarketingMessageStatus,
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
  decryptCredential,
  DEFAULT_SEED_CUSTOMERS,
  DEFAULT_SEED_CAMPAIGNS,
  DEFAULT_MARKETING_TEMPLATES
} from './marketingDb.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const INITIAL_JSON_FILE = path.join(__dirname, 'data.json');

// Possible service account file locations
const SERVICE_ACCOUNT_PATHS = [
  path.join(ROOT_DIR, 'firebase-service-account.json'),
  path.join(__dirname, 'firebase-service-account.json'),
  process.env.FIREBASE_SERVICE_ACCOUNT_PATH
].filter(Boolean);

let firestoreInstance = null;
let isInitialized = false;
let isSeeded = false;

// In-memory memory cache for ultra-fast reads & consistency
let memoryCache = null;
let memoryCacheTime = 0;
const CACHE_TTL_MS = 2000; // 2 seconds

/**
 * Returns the resolved Firebase Service Account credential object if available
 */
export function getFirebaseCredential() {
  // 1. Full JSON string or base64 from environment variable
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    try {
      const trimmed = process.env.FIREBASE_SERVICE_ACCOUNT.trim();
      if (trimmed.startsWith('{')) {
        return JSON.parse(trimmed);
      }
      const decoded = Buffer.from(trimmed, 'base64').toString('utf8');
      return JSON.parse(decoded);
    } catch (err) {
      console.warn('[Firebase] Could not parse FIREBASE_SERVICE_ACCOUNT environment variable:', err.message);
    }
  }

  // 2. Individual environment variables
  if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
    return {
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
    };
  }

  // 3. Local service account JSON file
  for (const p of SERVICE_ACCOUNT_PATHS) {
    if (fs.existsSync(p)) {
      try {
        const raw = fs.readFileSync(p, 'utf8');
        return JSON.parse(raw);
      } catch (err) {
        console.warn(`[Firebase] Could not read service account from ${p}:`, err.message);
      }
    }
  }

  return null;
}

/**
 * Returns true if Firebase credentials are configured
 */
export function isFirebaseConfigured() {
  return !!getFirebaseCredential();
}

/**
 * Initializes and returns the Cloud Firestore database instance
 */
export function getFirestoreDb() {
  if (firestoreInstance) return firestoreInstance;

  try {
    const cred = getFirebaseCredential();
    if (!cred) {
      console.warn('[Firebase] No Firebase credentials found. Operating in local JSON mirror mode.');
      return null;
    }

    if (getApps().length === 0) {
      initializeApp({
        credential: cert(cred)
      });
    }

    firestoreInstance = getFirestore();
    isInitialized = true;
    return firestoreInstance;
  } catch (err) {
    console.error('[Firebase] Failed to initialize Firestore:', err);
    return null;
  }
}

// Alias for getFirestoreDb
export const getDatabase = getFirestoreDb;

/**
 * Reads the fallback JSON file from disk
 */
function readFallbackJson() {
  try {
    if (fs.existsSync(INITIAL_JSON_FILE)) {
      const raw = fs.readFileSync(INITIAL_JSON_FILE, 'utf8');
      return JSON.parse(raw);
    }
  } catch (e) {}
  return {
    business: { id: 'b101-0001', name: '', description: '', industry: '', supportEmail: '', supportEmailVerified: false, supportPhone: '', address: '', timezone: 'UTC', businessHours: '', currency: 'USD' },
    user: { id: 'u101-0001', email: 'owner@yourbusiness.com', fullName: 'Business Owner', role: 'owner', isEmailVerified: false, emailVerifiedAt: null, onboardingCompleted: true, onboarding_completed: true, onboardingStatus: 'meta_connected', onboarding_status: 'meta_connected' },
    whatsapp: { status: 'connected', provider: 'meta_cloud_api', phoneNumber: '+1 555-640-4830', phoneNumberId: '1397511970116821', wabaId: '28339641399044322', webhookVerified: true, isSandbox: false, lastConnectedAt: new Date().toISOString(), graphApiVersion: 'v21.0' },
    automation: { autoReplyEnabled: true, welcomeMessage: 'Hello! Thank you for contacting us. How can we help you today?', followupDelayHours: 4, followupMessage: 'Hi! Just following up to see if you have any questions.', confidenceThreshold: 0.75 },
    knowledgeBase: [],
    conversations: [],
    team: [],
    dataDeletionRequests: [],
    marketingCustomers: [],
    marketingCampaigns: [],
    marketingTemplates: []
  };
}

/**
 * Seeds initial records into Firebase Firestore if empty
 */
export async function seedInitialDataIfEmpty(db = getFirestoreDb()) {
  if (!db || isSeeded) return;

  try {
    const bizSnap = await db.collection('businesses').doc('b101-0001').get();
    if (bizSnap.exists) {
      isSeeded = true;
      return;
    }

    console.log('[Firebase] Initializing and seeding Firestore collections from initial JSON mirror...');
    const seedData = readFallbackJson();
    const now = new Date().toISOString();

    const batch = db.batch();

    // 1. User
    const userDoc = seedData.user || {
      id: 'u101-0001',
      email: 'owner@yourbusiness.com',
      fullName: 'Business Owner',
      role: 'owner',
      isEmailVerified: false,
      emailVerifiedAt: null
    };
    batch.set(db.collection('users').doc(userDoc.id || 'u101-0001'), {
      id: userDoc.id || 'u101-0001',
      email: userDoc.email || 'owner@yourbusiness.com',
      fullName: userDoc.fullName || 'Business Owner',
      role: userDoc.role || 'owner',
      isEmailVerified: Boolean(userDoc.isEmailVerified),
      emailVerifiedAt: userDoc.emailVerifiedAt || null,
      onboarding_completed: Boolean(userDoc.onboarding_completed ?? userDoc.onboardingCompleted ?? true),
      onboardingCompleted: Boolean(userDoc.onboardingCompleted ?? userDoc.onboarding_completed ?? true),
      onboarding_status: userDoc.onboarding_status || userDoc.onboardingStatus || 'meta_connected',
      onboardingStatus: userDoc.onboardingStatus || userDoc.onboarding_status || 'meta_connected',
      createdAt: now,
      updatedAt: now
    }, { merge: true });

    // 2. Business
    const bizDoc = seedData.business || { id: 'b101-0001' };
    batch.set(db.collection('businesses').doc(bizDoc.id || 'b101-0001'), {
      id: bizDoc.id || 'b101-0001',
      userId: userDoc.id || 'u101-0001',
      name: bizDoc.name || '',
      description: bizDoc.description || '',
      industry: bizDoc.industry || '',
      supportEmail: bizDoc.supportEmail || '',
      supportEmailVerified: Boolean(bizDoc.supportEmailVerified),
      supportPhone: bizDoc.supportPhone || '',
      address: bizDoc.address || '',
      timezone: bizDoc.timezone || 'UTC',
      businessHours: bizDoc.businessHours || '',
      currency: bizDoc.currency || 'USD',
      createdAt: now,
      updatedAt: now
    }, { merge: true });

    // 3. Automation
    const autoDoc = seedData.automation || {};
    batch.set(db.collection('automation_settings').doc(bizDoc.id || 'b101-0001'), {
      businessId: bizDoc.id || 'b101-0001',
      userId: userDoc.id || 'u101-0001',
      autoReplyEnabled: autoDoc.autoReplyEnabled !== false,
      welcomeMessage: autoDoc.welcomeMessage || 'Hello! Thank you for contacting us. How can we help you today?',
      followupDelayHours: autoDoc.followupDelayHours || 4,
      followupMessage: autoDoc.followupMessage || 'Hi! Just following up to see if you have any questions.',
      confidenceThreshold: autoDoc.confidenceThreshold || 0.75,
      updatedAt: now
    }, { merge: true });

    // 4. WhatsApp
    const waDoc = seedData.whatsapp || {};
    batch.set(db.collection('whatsapp_connections').doc(bizDoc.id || 'b101-0001'), {
      businessId: bizDoc.id || 'b101-0001',
      userId: userDoc.id || 'u101-0001',
      status: waDoc.status || 'connected',
      provider: waDoc.provider || 'meta_cloud_api',
      phoneNumber: waDoc.phoneNumber || '+1 555-640-4830',
      phoneNumberId: waDoc.phoneNumberId || '1397511970116821',
      wabaId: waDoc.wabaId || '28339641399044322',
      webhookVerified: Boolean(waDoc.webhookVerified),
      isSandbox: Boolean(waDoc.isSandbox),
      lastConnectedAt: waDoc.lastConnectedAt || now,
      graphApiVersion: waDoc.graphApiVersion || 'v21.0',
      updatedAt: now
    }, { merge: true });

    // 5. Knowledge base items
    if (Array.isArray(seedData.knowledgeBase)) {
      for (const item of seedData.knowledgeBase) {
        batch.set(db.collection('knowledge_base_items').doc(item.id), {
          id: item.id,
          businessId: bizDoc.id || 'b101-0001',
          userId: userDoc.id || 'u101-0001',
          category: item.category,
          categoryLabel: item.categoryLabel || item.category,
          title: item.title,
          content: item.content,
          createdAt: item.updatedAt || now,
          updatedAt: item.updatedAt || now
        }, { merge: true });
      }
    }

    // 6. Conversations & messages
    if (Array.isArray(seedData.conversations)) {
      for (const conv of seedData.conversations) {
        batch.set(db.collection('conversations').doc(conv.id), {
          ...conv,
          businessId: bizDoc.id || 'b101-0001',
          userId: userDoc.id || 'u101-0001',
          updatedAt: conv.updatedAt || now
        }, { merge: true });
      }
    }

    await batch.commit();
    isSeeded = true;
    console.log('[Firebase] Seed records successfully committed to Firestore.');
  } catch (err) {
    console.warn('[Firebase] Seeding warning:', err.message);
  }
}

// ============================================================================
// DATA ACCESS LAYER (POWERED BY FIREBASE CLOUD FIRESTORE)
// ============================================================================

/**
 * Returns full composite data matching the AppData contract
 */
export async function getFullData(userEmailOrId = null) {
  const db = getFirestoreDb();
  if (!db) {
    const full = readFallbackJson();
    if (userEmailOrId) {
      const norm = userEmailOrId.trim().toLowerCase();
      if (Array.isArray(full.users)) {
        const matched = full.users.find(u => (u.email || '').toLowerCase() === norm || u.id === userEmailOrId);
        if (matched) full.user = matched;
      }
    }
    return full;
  }

  // Check cache for rapid repeated reads within TTL
  const now = Date.now();
  if (memoryCache && (now - memoryCacheTime < CACHE_TTL_MS)) {
    if (userEmailOrId) {
      const match = memoryCache.user && (memoryCache.user.email === userEmailOrId || memoryCache.user.id === userEmailOrId);
      if (match) return memoryCache;
    } else {
      return memoryCache;
    }
  }

  try {
    await seedInitialDataIfEmpty(db);
  } catch (e) {}

  try {
    // 1. Fetch User
    let user = null;
    if (userEmailOrId) {
      const norm = userEmailOrId.trim().toLowerCase();
      const byEmail = await db.collection('users').where('email', '==', norm).limit(1).get();
      if (!byEmail.empty) {
        user = byEmail.docs[0].data();
      } else {
        const byId = await db.collection('users').doc(userEmailOrId).get();
        if (byId.exists) user = byId.data();
      }
    }
    if (!user) {
      const allUsers = await db.collection('users').limit(1).get();
      if (!allUsers.empty) user = allUsers.docs[0].data();
    }

    // 4. Fetch WhatsApp Connection first so user mapping can sync with connection state
    const waSnap = await db.collection('whatsapp_connections').doc('b101-0001').get();
    const wa = waSnap.exists ? waSnap.data() : null;

    const connectionType = wa?.connection_type || wa?.connectionType || (wa?.status === 'connected' ? 'meta_cloud_api' : 'none');
    const connectionStatus = wa?.connection_status || wa?.connectionStatus || (wa?.status === 'connected' ? 'connected' : 'disconnected');

    const mappedUser = user ? {
      id: user.id || 'u101-0001',
      email: user.email || '',
      fullName: user.fullName || user.full_name || '',
      role: user.role || 'owner',
      isEmailVerified: Boolean(user.isEmailVerified || user.is_email_verified),
      emailVerifiedAt: user.emailVerifiedAt || user.email_verified_at || null,
      onboardingCompleted: Boolean(user.onboardingCompleted ?? user.onboarding_completed ?? (connectionStatus === 'connected' || connectionStatus === 'whatsapp_sharing_setup_completed')),
      onboardingStatus: user.onboardingStatus || user.onboarding_status || (
        connectionStatus === 'connected' ? 'meta_connected' :
        connectionStatus === 'whatsapp_sharing_setup_completed' ? 'whatsapp_sharing_setup_completed' :
        connectionStatus === 'disconnected' ? 'disconnected' :
        'onboarding_pending'
      ),
      onboardingSkipped: Boolean(user.onboardingSkipped ?? user.onboarding_skipped)
    } : {
      id: 'u101-0001',
      email: '',
      fullName: '',
      role: 'owner',
      isEmailVerified: false,
      emailVerifiedAt: null,
      onboardingCompleted: false,
      onboardingStatus: 'onboarding_pending',
      onboardingSkipped: false
    };

    // 2. Fetch Business
    const bizSnap = await db.collection('businesses').doc('b101-0001').get();
    const biz = bizSnap.exists ? bizSnap.data() : null;

    const mappedBiz = biz ? {
      id: biz.id || 'b101-0001',
      name: biz.name || '',
      description: biz.description || '',
      industry: biz.industry || '',
      supportEmail: biz.supportEmail || biz.support_email || '',
      supportEmailVerified: Boolean(biz.supportEmailVerified || biz.support_email_verified),
      supportPhone: biz.supportPhone || biz.support_phone || '',
      address: biz.address || '',
      timezone: biz.timezone || 'UTC',
      businessHours: biz.businessHours || biz.business_hours || '',
      currency: biz.currency || 'USD'
    } : {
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

    // 3. Fetch Automation
    const autoSnap = await db.collection('automation_settings').doc('b101-0001').get();
    const auto = autoSnap.exists ? autoSnap.data() : null;
    const mappedAuto = auto ? {
      autoReplyEnabled: auto.autoReplyEnabled !== false,
      welcomeMessage: auto.welcomeMessage || 'Hello! Thank you for contacting us. How can we help you today?',
      followupDelayHours: Number(auto.followupDelayHours) || 4,
      followupMessage: auto.followupMessage || 'Hi! Just following up to see if you have any questions.',
      confidenceThreshold: Number(auto.confidenceThreshold) || 0.75
    } : {
      autoReplyEnabled: true,
      welcomeMessage: 'Hello! Thank you for contacting us. How can we help you today?',
      followupDelayHours: 4,
      followupMessage: 'Hi! Just following up to see if you have any questions.',
      confidenceThreshold: 0.75
    };

    const isLinkMode = connectionType === 'whatsapp_sharing_link';
    const mappedWa = wa ? {
      status: wa.status || (connectionStatus === 'whatsapp_sharing_setup_completed' ? 'connected' : connectionStatus),
      connectionType,
      connectionStatus,
      provider: wa.provider || (isLinkMode ? 'whatsapp_sharing_link' : 'meta_cloud_api'),
      businessName: wa.businessName || wa.business_name || mappedBiz.name || '',
      phoneNumber: wa.phoneNumber || wa.phone_number || '',
      phoneNumberId: wa.phoneNumberId || wa.phone_number_id || '',
      wabaId: wa.wabaId || wa.waba_id || '',
      shareLink: wa.shareLink || wa.share_link || (wa.phoneNumber ? `https://wa.me/${wa.phoneNumber.replace(/\D/g, '')}` : ''),
      customGreeting: wa.customGreeting || wa.custom_greeting || '',
      webhookVerified: Boolean(wa.webhookVerified || wa.webhook_verified),
      isSandbox: Boolean(wa.isSandbox || wa.is_sandbox),
      qualityRating: wa.qualityRating || wa.quality_rating || (isLinkMode ? 'NOT_APPLICABLE (Direct Link)' : 'HIGH'),
      messagingLimitTier: wa.messagingLimitTier || wa.messaging_limit_tier || (isLinkMode ? 'Unlimited Native WhatsApp Sharing' : 'TIER_1K (1,000 conversations/24h)'),
      verifiedName: wa.verifiedName || wa.businessName || mappedBiz.name || 'FlowPilot Business',
      lastConnectedAt: wa.lastConnectedAt || wa.connected_at || wa.last_connected_at,
      graphApiVersion: wa.graphApiVersion || wa.graph_api_version || 'v21.0'
    } : {
      status: 'connected',
      connectionType: 'meta_cloud_api',
      connectionStatus: 'connected',
      provider: 'meta_cloud_api',
      businessName: 'FlowPilot Business',
      phoneNumber: '+1 555-640-4830',
      phoneNumberId: '1397511970116821',
      wabaId: '28339641399044322',
      shareLink: 'https://wa.me/15556404830',
      customGreeting: '',
      webhookVerified: true,
      isSandbox: false,
      qualityRating: 'HIGH',
      messagingLimitTier: 'TIER_1K (1,000 conversations/24h)',
      verifiedName: 'FlowPilot Business',
      lastConnectedAt: new Date().toISOString(),
      graphApiVersion: 'v21.0'
    };

    // 5. Parallel fetch remaining collections
    const [kbSnap, convSnap, teamSnap, delSnap] = await Promise.all([
      db.collection('knowledge_base_items').get(),
      db.collection('conversations').get(),
      db.collection('team_members').get(),
      db.collection('data_deletion_requests').limit(50).get()
    ]);

    const knowledgeBase = kbSnap.docs.map(doc => {
      const k = doc.data();
      return {
        id: k.id || doc.id,
        category: k.category,
        categoryLabel: k.categoryLabel || k.category_label || k.category,
        title: k.title,
        content: k.content,
        updatedAt: k.updatedAt || k.updated_at || new Date().toISOString()
      };
    }).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    const conversations = convSnap.docs.map(doc => {
      const c = doc.data();
      return {
        id: c.id || doc.id,
        contactName: c.contactName || c.contact_name || 'Customer',
        phoneNumber: c.phoneNumber || c.phone_number || '',
        rawPhone: c.rawPhone || c.raw_phone || null,
        whatsappId: c.whatsappId || c.whatsapp_id || null,
        status: c.status || 'new',
        needsAttention: Boolean(c.needsAttention || c.needs_attention),
        isHumanAssigned: Boolean(c.isHumanAssigned || c.is_human_assigned),
        assignedTo: c.assignedTo || c.assigned_to || 'AI Assistant',
        lastMessagePreview: c.lastMessagePreview || c.last_message_preview || '',
        lastMessageTime: c.lastMessageTime || c.last_message_time || '',
        messages: Array.isArray(c.messages) ? c.messages : [],
        updatedAt: c.updatedAt || c.updated_at || new Date().toISOString()
      };
    }).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    const team = teamSnap.docs.map(doc => {
      const t = doc.data();
      return {
        id: t.id || doc.id,
        name: t.name,
        email: t.email,
        role: t.role || 'Agent',
        status: t.status || 'Active'
      };
    });

    const dataDeletionRequests = delSnap.docs.map(doc => {
      const d = doc.data();
      return {
        confirmationCode: d.confirmationCode || d.confirmation_code || doc.id,
        userId: d.userId || d.user_id || null,
        identifier: d.identifier || '',
        requestType: d.requestType || d.request_type || 'customer_conversation_purge',
        reason: d.reason || '',
        status: d.status || 'completed',
        source: d.source || 'web_form',
        details: d.details || '',
        retentionExceptions: d.retentionExceptions || d.retention_exceptions || '',
        requestedAt: d.requestedAt || d.requested_at || new Date().toISOString(),
        completedAt: d.completedAt || d.completed_at || null
      };
    }).sort((a, b) => new Date(b.requestedAt) - new Date(a.requestedAt));

    const [marketingCustomers, marketingCampaigns, marketingTemplates, marketingOverview] = await Promise.all([
    getMarketingCustomers({ businessId: mappedBiz.id }).catch(() => []),
    getMarketingCampaigns({ businessId: mappedBiz.id }).catch(() => []),
    getMarketingTemplates().catch(() => []),
       getMarketingOverviewStats({ businessId: mappedBiz.id, conversations, whatsapp: mappedWa }).catch(() => ({ overview: {}, recentCampaigns: [], recentActivities: [] }))
    ]);

    const fullData = {
      business: mappedBiz,
      user: mappedUser,
      whatsapp: mappedWa,
      automation: mappedAuto,
      knowledgeBase,
      conversations,
      team,
      dataDeletionRequests,
      marketingCustomers,
      marketingCampaigns,
      marketingTemplates,
      marketingOverview
    };

    memoryCache = fullData;
    memoryCacheTime = Date.now();
    return fullData;
  } catch (err) {
    console.warn('[Firebase] Error in getFullData, falling back to JSON:', err.message);
    const full = readFallbackJson();
    if (userEmailOrId) {
      const norm = userEmailOrId.trim().toLowerCase();
      if (Array.isArray(full.users)) {
        const matched = full.users.find(u => (u.email || '').toLowerCase() === norm || u.id === userEmailOrId);
        if (matched) full.user = matched;
      } else if (full.user && (full.user.email || '').toLowerCase() === norm) {
        // already matched
      }
    }
    return full;
  }
}

// Backward-compatible alias
export const sqlGetFullData = getFullData;

/**
 * Saves or updates a user in Firestore with local JSON persistence fallback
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
  const db = getFirestoreDb();
  let userId = null;
  let userData = null;

  if (db) {
    try {
      const snap = await db.collection('users').where('email', '==', normEmail).limit(1).get();
      if (!snap.empty) {
        const existing = snap.docs[0];
        userId = existing.id;
        const old = existing.data();
        userData = {
          ...old,
          fullName: fullName || old.fullName || 'Business Owner',
          role: role || old.role || 'owner',
          isEmailVerified: isEmailVerified !== undefined ? Boolean(isEmailVerified) : old.isEmailVerified,
          emailVerifiedAt: emailVerifiedAt || old.emailVerifiedAt,
          onboardingCompleted: onboardingCompleted !== undefined ? Boolean(onboardingCompleted) : Boolean(old.onboardingCompleted ?? old.onboarding_completed ?? true),
          onboarding_completed: onboardingCompleted !== undefined ? Boolean(onboardingCompleted) : Boolean(old.onboarding_completed ?? old.onboardingCompleted ?? true),
          onboardingStatus: onboardingStatus || old.onboardingStatus || old.onboarding_status || 'meta_connected',
          onboarding_status: onboardingStatus || old.onboarding_status || old.onboardingStatus || 'meta_connected',
          onboardingSkipped: onboardingSkipped !== undefined ? Boolean(onboardingSkipped) : Boolean(old.onboardingSkipped ?? old.onboarding_skipped),
          onboarding_skipped: onboardingSkipped !== undefined ? Boolean(onboardingSkipped) : Boolean(old.onboarding_skipped ?? old.onboardingSkipped),
          updatedAt: now
        };
        await db.collection('users').doc(userId).set(userData, { merge: true });
      } else {
        userId = 'u-' + Date.now();
        const isCompleted = onboardingCompleted !== undefined ? Boolean(onboardingCompleted) : false;
        const status = onboardingStatus || (isCompleted ? 'meta_connected' : 'onboarding_pending');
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
          onboardingSkipped: Boolean(onboardingSkipped),
          onboarding_skipped: Boolean(onboardingSkipped),
          createdAt: now,
          updatedAt: now
        };
        await db.collection('users').doc(userId).set(userData);
      }
    } catch (err) {
      console.warn('[Firebase] upsertUser fallback to JSON storage:', err.message);
    }
  }

  // Resilient local persistence
  const current = readFallbackJson();
  if (!Array.isArray(current.users)) {
    current.users = current.user ? [current.user] : [];
  }
  let localExisting = current.users.find(u => (u.email || '').toLowerCase() === normEmail);

  if (!userData) {
    if (localExisting) {
      userId = localExisting.id || ('u-' + Date.now());
      userData = {
        ...localExisting,
        fullName: fullName || localExisting.fullName || 'Business Owner',
        role: role || localExisting.role || 'owner',
        isEmailVerified: isEmailVerified !== undefined ? Boolean(isEmailVerified) : localExisting.isEmailVerified,
        emailVerifiedAt: emailVerifiedAt || localExisting.emailVerifiedAt,
        onboardingCompleted: onboardingCompleted !== undefined ? Boolean(onboardingCompleted) : Boolean(localExisting.onboardingCompleted ?? localExisting.onboarding_completed ?? true),
        onboarding_completed: onboardingCompleted !== undefined ? Boolean(onboardingCompleted) : Boolean(localExisting.onboarding_completed ?? localExisting.onboardingCompleted ?? true),
        onboardingStatus: onboardingStatus || localExisting.onboardingStatus || localExisting.onboarding_status || 'meta_connected',
        onboarding_status: onboardingStatus || localExisting.onboarding_status || localExisting.onboardingStatus || 'meta_connected',
        onboardingSkipped: onboardingSkipped !== undefined ? Boolean(onboardingSkipped) : Boolean(localExisting.onboardingSkipped ?? localExisting.onboarding_skipped),
        onboarding_skipped: onboardingSkipped !== undefined ? Boolean(onboardingSkipped) : Boolean(localExisting.onboarding_skipped ?? localExisting.onboardingSkipped),
        updatedAt: now
      };
    } else {
      userId = 'u-' + Date.now();
      const isCompleted = onboardingCompleted !== undefined ? Boolean(onboardingCompleted) : false;
      const status = onboardingStatus || (isCompleted ? 'meta_connected' : 'onboarding_pending');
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
        onboardingSkipped: Boolean(onboardingSkipped),
        onboarding_skipped: Boolean(onboardingSkipped),
        createdAt: now,
        updatedAt: now
      };
    }
  }

  const userIdx = current.users.findIndex(u => (u.email || '').toLowerCase() === normEmail || u.id === userId);
  if (userIdx !== -1) {
    current.users[userIdx] = userData;
  } else {
    current.users.push(userData);
  }
  current.user = userData;

  try {
    fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(current, null, 2), 'utf-8');
  } catch (e) {}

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
 * Updates business profile settings in Firestore
 */
export async function updateBusinessSettings(payload) {
  const db = getFirestoreDb();
  const now = new Date().toISOString();
  const clean = {};

  if (payload.name !== undefined) clean.name = payload.name.trim();
  if (payload.description !== undefined) clean.description = payload.description.trim();
  if (payload.industry !== undefined) clean.industry = payload.industry.trim();
  if (payload.supportEmail !== undefined) clean.supportEmail = payload.supportEmail.trim();
  if (payload.supportPhone !== undefined) clean.supportPhone = payload.supportPhone.trim();
  if (payload.address !== undefined) clean.address = payload.address.trim();
  if (payload.timezone !== undefined) clean.timezone = payload.timezone.trim();
  if (payload.businessHours !== undefined) clean.businessHours = payload.businessHours.trim();
  clean.updatedAt = now;

  if (db) {
    try {
      await db.collection('businesses').doc('b101-0001').set(clean, { merge: true });
      memoryCache = null;
      const snap = await db.collection('businesses').doc('b101-0001').get();
      if (snap.exists) {
        const updated = snap.data();
        const current = readFallbackJson();
        current.business = { ...(current.business || {}), ...updated };
        try { fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(current, null, 2), 'utf-8'); } catch (e) {}
        return updated;
      }
    } catch (e) {
      console.warn('[Firebase] updateBusinessSettings fallback:', e.message);
    }
  }

  const current = readFallbackJson();
  current.business = { ...(current.business || {}), ...clean };
  try {
    fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(current, null, 2), 'utf-8');
  } catch (e) {}

  memoryCache = null;
  return current.business;
}

export const sqlUpdateBusinessSettings = updateBusinessSettings;

/**
 * Knowledge Base Firestore CRUD operations
 */
export async function getKnowledgeBase(category = null, search = null) {
  const db = getFirestoreDb();
  let items = [];

  if (db) {
    try {
      let query = db.collection('knowledge_base_items');
      const snap = await query.get();

      items = snap.docs.map(doc => {
        const d = doc.data();
        return {
          id: d.id || doc.id,
          category: d.category,
          categoryLabel: d.categoryLabel || d.category_label || d.category,
          title: d.title || '',
          content: d.content || '',
          updatedAt: d.updatedAt || d.updated_at || new Date().toISOString()
        };
      });
    } catch (err) {
      console.warn('[Firebase] getKnowledgeBase error, falling back to local storage:', err.message);
      const full = readFallbackJson();
      items = full.knowledgeBase || [];
    }
  } else {
    const full = readFallbackJson();
    items = full.knowledgeBase || [];
  }

  if (category && category !== 'all') {
    const targetCat = category === 'faqs' ? 'faq' : category;
    items = items.filter(k => k.category === category || k.category === targetCat);
  }

  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    items = items.filter(k =>
      (k.title && k.title.toLowerCase().includes(q)) ||
      (k.content && k.content.toLowerCase().includes(q))
    );
  }

  items.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  return items;
}

export const sqlGetKnowledgeBase = getKnowledgeBase;

export async function createKnowledgeItem(item) {
  const db = getFirestoreDb();
  const now = new Date().toISOString();
  const id = item.id || ('kb-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6));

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

  if (db) {
    try {
      await db.collection('knowledge_base_items').doc(id).set(docData);
    } catch (e) {
      console.warn('[Firebase] createKnowledgeItem fallback:', e.message);
    }
  }

  const current = readFallbackJson();
  if (!current.knowledgeBase) current.knowledgeBase = [];
  current.knowledgeBase.unshift(docData);
  try {
    fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(current, null, 2), 'utf-8');
  } catch (e) {}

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
  const db = getFirestoreDb();
  const now = new Date().toISOString();

  const clean = { updatedAt: now };
  if (payload.title !== undefined) clean.title = payload.title.trim();
  if (payload.content !== undefined) clean.content = payload.content.trim();
  if (payload.category !== undefined) clean.category = payload.category;
  if (payload.categoryLabel !== undefined) clean.categoryLabel = payload.categoryLabel;

  if (db) {
    try {
      const ref = db.collection('knowledge_base_items').doc(id);
      await ref.set(clean, { merge: true });
    } catch (e) {
      console.warn('[Firebase] updateKnowledgeItem fallback:', e.message);
    }
  }

  const current = readFallbackJson();
  let found = null;
  if (current.knowledgeBase) {
    const idx = current.knowledgeBase.findIndex(k => k.id === id);
    if (idx !== -1) {
      current.knowledgeBase[idx] = { ...current.knowledgeBase[idx], ...clean };
      found = current.knowledgeBase[idx];
      try {
        fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(current, null, 2), 'utf-8');
      } catch (e) {}
    }
  }

  memoryCache = null;
  return found || { id, ...clean };
}

export const sqlUpdateKnowledgeItem = updateKnowledgeItem;

export async function deleteKnowledgeItem(id) {
  const db = getFirestoreDb();
  if (db) {
    try {
      const ref = db.collection('knowledge_base_items').doc(id);
      await ref.delete();
    } catch (e) {
      console.warn('[Firebase] deleteKnowledgeItem fallback:', e.message);
    }
  }

  const current = readFallbackJson();
  if (current.knowledgeBase) {
    current.knowledgeBase = current.knowledgeBase.filter(k => k.id !== id);
    try {
      fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(current, null, 2), 'utf-8');
    } catch (e) {}
  }

  memoryCache = null;
  return true;
}

export const sqlDeleteKnowledgeItem = deleteKnowledgeItem;

export async function bulkCreateKnowledgeItems(items) {
  const db = getFirestoreDb();
  const created = [];
  const now = new Date().toISOString();

  for (const item of items) {
    const id = item.id || ('kb-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6));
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
    created.push(docData);
  }

  if (db && items.length > 0) {
    try {
      const batch = db.batch();
      for (const docData of created) {
        batch.set(db.collection('knowledge_base_items').doc(docData.id), docData);
      }
      await batch.commit();
    } catch (e) {
      console.warn('[Firebase] bulkCreateKnowledgeItems fallback:', e.message);
    }
  }

  const current = readFallbackJson();
  if (!current.knowledgeBase) current.knowledgeBase = [];
  current.knowledgeBase.unshift(...created);
  try {
    fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(current, null, 2), 'utf-8');
  } catch (e) {}

  memoryCache = null;
  return created;
}

export const sqlBulkCreateKnowledgeItems = bulkCreateKnowledgeItems;

/**
 * Automation settings update in Firestore
 */
export async function updateAutomation(payload) {
  const db = getFirestoreDb();
  const now = new Date().toISOString();

  const clean = {
    businessId: 'b101-0001',
    updatedAt: now
  };
  if (payload.autoReplyEnabled !== undefined) clean.autoReplyEnabled = Boolean(payload.autoReplyEnabled);
  if (payload.welcomeMessage !== undefined) clean.welcomeMessage = payload.welcomeMessage.trim();
  if (payload.followupDelayHours !== undefined) clean.followupDelayHours = Number(payload.followupDelayHours);
  if (payload.followupMessage !== undefined) clean.followupMessage = payload.followupMessage.trim();
  if (payload.confidenceThreshold !== undefined) clean.confidenceThreshold = Number(payload.confidenceThreshold);

  if (db) {
    try {
      await db.collection('automation_settings').doc('b101-0001').set(clean, { merge: true });
      memoryCache = null;
      const snap = await db.collection('automation_settings').doc('b101-0001').get();
      if (snap.exists) {
        const updated = snap.data();
        const current = readFallbackJson();
        current.automation = { ...(current.automation || {}), ...updated };
        try { fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(current, null, 2), 'utf-8'); } catch (e) {}
        return updated;
      }
    } catch (e) {
      console.warn('[Firebase] updateAutomation fallback:', e.message);
    }
  }

  const current = readFallbackJson();
  current.automation = { ...(current.automation || {}), ...clean };
  try {
    fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(current, null, 2), 'utf-8');
  } catch (e) {}

  memoryCache = null;
  return current.automation;
}

export const sqlUpdateAutomation = updateAutomation;

/**
 * WhatsApp connection update in Firestore
 */
export async function updateWhatsAppConnection(payload) {
  const db = getFirestoreDb();
  const now = new Date().toISOString();

  const clean = {
    businessId: 'b101-0001',
    status: payload.status || 'connected',
    provider: payload.provider || 'meta_cloud_api',
    phoneNumber: payload.phoneNumber || '',
    phoneNumberId: payload.phoneNumberId || '',
    wabaId: payload.wabaId || '',
    webhookVerified: Boolean(payload.webhookVerified),
    isSandbox: Boolean(payload.isSandbox),
    lastConnectedAt: payload.lastConnectedAt || now,
    graphApiVersion: payload.graphApiVersion || 'v21.0',
    updatedAt: now
  };

  if (db) {
    try {
      await db.collection('whatsapp_connections').doc('b101-0001').set(clean, { merge: true });
      memoryCache = null;
      const snap = await db.collection('whatsapp_connections').doc('b101-0001').get();
      if (snap.exists) {
        const updated = snap.data();
        const current = readFallbackJson();
        current.whatsapp = { ...(current.whatsapp || {}), ...updated };
        try { fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(current, null, 2), 'utf-8'); } catch (e) {}
        return updated;
      }
    } catch (e) {
      console.warn('[Firebase] updateWhatsAppConnection fallback:', e.message);
    }
  }

  const current = readFallbackJson();
  current.whatsapp = { ...(current.whatsapp || {}), ...clean };
  try {
    fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(current, null, 2), 'utf-8');
  } catch (e) {}

  memoryCache = null;
  return current.whatsapp;
}

export const sqlUpdateWhatsAppConnection = updateWhatsAppConnection;

/**
 * Team member insert in Firestore
 */
export async function addTeamMember(member) {
  const db = getFirestoreDb();
  const id = member.id || ('tm-' + Date.now());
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

  if (db) {
    try {
      await db.collection('team_members').doc(id).set(clean);
      memoryCache = null;
    } catch (e) {
      console.warn('[Firebase] addTeamMember fallback:', e.message);
    }
  }

  const current = readFallbackJson();
  if (!current.team) current.team = [];
  current.team.push(clean);
  try {
    fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(current, null, 2), 'utf-8');
  } catch (e) {}

  memoryCache = null;
  return clean;
}

export const sqlAddTeamMember = addTeamMember;

/**
 * Conversation & Message Firestore Operations
 */
export async function upsertConversation(conv) {
  const db = getFirestoreDb();
  const id = conv.id || ('conv-' + Date.now());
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

  if (Array.isArray(conv.messages)) {
    clean.messages = conv.messages;
  }

  if (db) {
    try {
      await db.collection('conversations').doc(id).set(clean, { merge: true });
      memoryCache = null;
    } catch (e) {
      console.warn('[Firebase] upsertConversation fallback:', e.message);
    }
  }

  const current = readFallbackJson();
  if (!current.conversations) current.conversations = [];
  const idx = current.conversations.findIndex(c => c.id === id);
  if (idx !== -1) {
    current.conversations[idx] = { ...current.conversations[idx], ...clean };
  } else {
    current.conversations.unshift(clean);
  }
  try {
    fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(current, null, 2), 'utf-8');
  } catch (e) {}

  memoryCache = null;
  return id;
}

export const sqlUpsertConversation = upsertConversation;

export async function addMessageToConversation(conversationId, msg) {
  const db = getFirestoreDb();
  const now = new Date().toISOString();
  const id = msg.id || ('msg-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6));

  const newMsg = {
    id,
    sender: msg.sender,
    text: msg.text,
    timestamp: msg.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    deliveryStatus: msg.deliveryStatus || 'delivered',
    groundedIn: msg.groundedIn || null,
    createdAt: now
  };

  if (db) {
    try {
      const convRef = db.collection('conversations').doc(conversationId);
      const snap = await convRef.get();
      if (snap.exists) {
        const convData = snap.data();
        const messages = Array.isArray(convData.messages) ? convData.messages : [];
        messages.push(newMsg);
        await convRef.set({
          messages,
          lastMessagePreview: msg.text.slice(0, 100),
          lastMessageTime: newMsg.timestamp,
          updatedAt: now
        }, { merge: true });
      } else {
        await convRef.set({
          id: conversationId,
          businessId: 'b101-0001',
          messages: [newMsg],
          lastMessagePreview: msg.text.slice(0, 100),
          lastMessageTime: newMsg.timestamp,
          updatedAt: now
        });
      }
      memoryCache = null;
    } catch (e) {
      console.warn('[Firebase] addMessageToConversation fallback:', e.message);
    }
  }

  const current = readFallbackJson();
  if (current.conversations) {
    const conv = current.conversations.find(c => c.id === conversationId);
    if (conv) {
      if (!Array.isArray(conv.messages)) conv.messages = [];
      conv.messages.push(newMsg);
      conv.lastMessagePreview = msg.text.slice(0, 100);
      conv.lastMessageTime = newMsg.timestamp;
      conv.updatedAt = now;
      try {
        fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(current, null, 2), 'utf-8');
      } catch (e) {}
    }
  }

  memoryCache = null;
  return newMsg;
}

export const sqlAddMessageToConversation = addMessageToConversation;

export async function updateConversationHandover(id, isHumanAssigned, assignedTo) {
  const db = getFirestoreDb();
  const now = new Date().toISOString();
  if (db) {
    try {
      await db.collection('conversations').doc(id).set({
        isHumanAssigned: Boolean(isHumanAssigned),
        assignedTo,
        updatedAt: now
      }, { merge: true });
      memoryCache = null;
    } catch (e) {
      console.warn('[Firebase] updateConversationHandover fallback:', e.message);
    }
  }
}

export const sqlUpdateConversationHandover = updateConversationHandover;

export async function updateConversationStatus(id, status) {
  const db = getFirestoreDb();
  const now = new Date().toISOString();
  if (db) {
    try {
      await db.collection('conversations').doc(id).set({
        status,
        updatedAt: now
      }, { merge: true });
      memoryCache = null;
    } catch (e) {
      console.warn('[Firebase] updateConversationStatus fallback:', e.message);
    }
  }
}

export const sqlUpdateConversationStatus = updateConversationStatus;

export async function purgeMatchingConversations(identifier) {
  const db = getFirestoreDb();
  let count = 0;

  if (db) {
    try {
      const cleanId = identifier.replace(/\s+/g, '');
      const snap = await db.collection('conversations').get();
      const batch = db.batch();

      for (const doc of snap.docs) {
        const d = doc.data();
        const phone = (d.phoneNumber || '').replace(/\s+/g, '');
        const raw = (d.rawPhone || '').replace(/\s+/g, '');
        const wa = (d.whatsappId || '').replace(/\s+/g, '');
        if (phone.includes(cleanId) || raw.includes(cleanId) || wa.includes(cleanId)) {
          batch.delete(doc.ref);
          count++;
        }
      }

      if (count > 0) {
        await batch.commit();
        memoryCache = null;
      }
    } catch (e) {
      console.warn('[Firebase] purgeMatchingConversations fallback:', e.message);
    }
  }

  const current = readFallbackJson();
  if (current.conversations) {
    const cleanId = identifier.replace(/\s+/g, '');
    const beforeLen = current.conversations.length;
    current.conversations = current.conversations.filter(c => {
      const phone = (c.phoneNumber || '').replace(/\s+/g, '');
      const raw = (c.rawPhone || '').replace(/\s+/g, '');
      const wa = (c.whatsappId || '').replace(/\s+/g, '');
      return !(phone.includes(cleanId) || raw.includes(cleanId) || wa.includes(cleanId));
    });
    const purged = beforeLen - current.conversations.length;
    if (count === 0) count = purged;
    try {
      fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(current, null, 2), 'utf-8');
    } catch (e) {}
  }

  memoryCache = null;
  return count;
}

export const sqlPurgeMatchingConversations = purgeMatchingConversations;

export async function wipeAccountData() {
  const db = getFirestoreDb();
  let convCount = 0;
  let kbCount = 0;

  if (db) {
    try {
      const [convSnap, kbSnap, teamSnap] = await Promise.all([
        db.collection('conversations').get(),
        db.collection('knowledge_base_items').get(),
        db.collection('team_members').get()
      ]);

      convCount = convSnap.docs.length;
      kbCount = kbSnap.docs.length;

      const batch = db.batch();
      for (const doc of convSnap.docs) batch.delete(doc.ref);
      for (const doc of kbSnap.docs) batch.delete(doc.ref);
      for (const doc of teamSnap.docs) batch.delete(doc.ref);

      batch.set(db.collection('automation_settings').doc('b101-0001'), { autoReplyEnabled: false }, { merge: true });
      batch.set(db.collection('whatsapp_connections').doc('b101-0001'), {
        status: 'not_connected',
        phoneNumber: '',
        phoneNumberId: '',
        wabaId: '',
        webhookVerified: false,
        isSandbox: false,
        lastConnectedAt: null
      }, { merge: true });

      await batch.commit();
    } catch (e) {
      console.warn('[Firebase] wipeAccountData fallback:', e.message);
    }
  }

  const current = readFallbackJson();
  if (current.conversations) {
    if (convCount === 0) convCount = current.conversations.length;
    current.conversations = [];
  }
  if (current.knowledgeBase) {
    if (kbCount === 0) kbCount = current.knowledgeBase.length;
    current.knowledgeBase = [];
  }
  if (current.team) current.team = [];
  if (current.automation) current.automation.autoReplyEnabled = false;
  if (current.whatsapp) {
    current.whatsapp.status = 'not_connected';
    current.whatsapp.phoneNumber = '';
    current.whatsapp.phoneNumberId = '';
    current.whatsapp.wabaId = '';
    current.whatsapp.webhookVerified = false;
    current.whatsapp.isSandbox = false;
    current.whatsapp.lastConnectedAt = null;
  }
  try {
    fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(current, null, 2), 'utf-8');
  } catch (e) {}

  memoryCache = null;
  return { convCount, kbCount };
}

export const sqlWipeAccountData = wipeAccountData;

/**
 * Data Deletion Request Firestore Operations
 */
export async function insertDeletionRequest(req) {
  const db = getFirestoreDb();
  const code = req.confirmationCode;
  const id = req.id || ('del-' + (code || Date.now()));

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

  if (db) {
    try {
      await db.collection('data_deletion_requests').doc(code).set(clean);
      memoryCache = null;
    } catch (e) {
      console.warn('[Firebase] insertDeletionRequest fallback:', e.message);
    }
  }

  const current = readFallbackJson();
  if (!Array.isArray(current.dataDeletionRequests)) current.dataDeletionRequests = [];
  current.dataDeletionRequests.unshift(clean);
  try {
    fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(current, null, 2), 'utf-8');
  } catch (e) {}

  memoryCache = null;
}

export const sqlInsertDeletionRequest = insertDeletionRequest;

export async function getDeletionRequest(code) {
  const db = getFirestoreDb();
  if (db) {
    try {
      const doc = await db.collection('data_deletion_requests').doc(code).get();
      if (doc.exists) {
        const d = doc.data();
        return {
          confirmation_code: d.confirmationCode,
          confirmationCode: d.confirmationCode,
          user_id: d.userId,
          identifier: d.identifier,
          request_type: d.requestType,
          reason: d.reason,
          status: d.status,
          source: d.source,
          details: d.details,
          retention_exceptions: d.retentionExceptions,
          requested_at: d.requestedAt,
          completed_at: d.completedAt
        };
      }
    } catch (e) {
      console.warn('[Firebase] getDeletionRequest fallback:', e.message);
    }
  }

  const current = readFallbackJson();
  if (Array.isArray(current.dataDeletionRequests)) {
    const found = current.dataDeletionRequests.find(r => r.confirmationCode === code || r.confirmation_code === code);
    if (found) {
      return {
        confirmation_code: found.confirmationCode || found.confirmation_code,
        confirmationCode: found.confirmationCode || found.confirmation_code,
        user_id: found.userId || found.user_id,
        identifier: found.identifier,
        request_type: found.requestType || found.request_type,
        reason: found.reason,
        status: found.status,
        source: found.source,
        details: found.details,
        retention_exceptions: found.retentionExceptions || found.retention_exceptions,
        requested_at: found.requestedAt || found.requested_at,
        completed_at: found.completedAt || found.completed_at
      };
    }
  }

  return null;
}

export const sqlGetDeletionRequest = getDeletionRequest;

/**
 * Synchronizes and exports current state to database/data.json mirror
 */
export async function syncExportToJson(providedData = null) {
  try {
    const data = providedData || (await getFullData());
    if (data) {
      fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(data, null, 2), 'utf-8');
    }
  } catch (err) {
    console.warn('[Firebase] Could not export mirror to data.json:', err.message);
  }
}

export const sqlSyncExportToJson = syncExportToJson;

/**
 * Writes updated memory state directly into Firestore collections and disk mirror
 */
export async function saveFullDb(data) {
  if (!data) return false;

  memoryCache = data;
  memoryCacheTime = Date.now();

  const db = getFirestoreDb();
  if (db) {
    try {
      const now = new Date().toISOString();
      const batch = db.batch();

      if (data.business) {
        batch.set(db.collection('businesses').doc('b101-0001'), {
          ...data.business,
          updatedAt: now
        }, { merge: true });
      }
      if (data.user) {
        batch.set(db.collection('users').doc(data.user.id || 'u101-0001'), {
          ...data.user,
          updatedAt: now
        }, { merge: true });
      }
      if (data.automation) {
        batch.set(db.collection('automation_settings').doc('b101-0001'), {
          ...data.automation,
          businessId: 'b101-0001',
          updatedAt: now
        }, { merge: true });
      }
      if (data.whatsapp) {
        batch.set(db.collection('whatsapp_connections').doc('b101-0001'), {
          ...data.whatsapp,
          businessId: 'b101-0001',
          updatedAt: now
        }, { merge: true });
      }
      if (Array.isArray(data.conversations)) {
        for (const conv of data.conversations) {
          batch.set(db.collection('conversations').doc(conv.id), {
            ...conv,
            updatedAt: conv.updatedAt || now
          }, { merge: true });
        }
      }
      if (Array.isArray(data.dataDeletionRequests)) {
        for (const r of data.dataDeletionRequests.slice(0, 30)) {
          batch.set(db.collection('data_deletion_requests').doc(r.confirmationCode), r, { merge: true });
        }
      }

      await batch.commit();
    } catch (err) {
      console.warn('[Firebase] saveFullDb batch sync warning:', err.message);
    }
  }

  // Also write local mirror to data.json
  try {
    fs.writeFileSync(INITIAL_JSON_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (e) {}

  return true;
}

// Re-export WhatsApp Marketing & Growth Database operations
export {
  getMarketingCustomers,
  getMarketingCampaigns,
  getMarketingTemplates,
    getMarketingOverviewStats,
  addMarketingCustomer,
  updateMarketingCustomer,
  deleteMarketingCustomer,
  importMarketingCustomers,
  optOutCustomer,
  createMarketingCampaign,
  updateMarketingCampaign,
    deleteMarketingCampaign,
    recordMarketingMessageStatus,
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
  decryptCredential,
  DEFAULT_SEED_CUSTOMERS,
  DEFAULT_SEED_CAMPAIGNS,
  DEFAULT_MARKETING_TEMPLATES
};

export const sqlGetMarketingCustomers = getMarketingCustomers;
export const sqlAddMarketingCustomer = addMarketingCustomer;
export const sqlUpdateMarketingCustomer = updateMarketingCustomer;
export const sqlDeleteMarketingCustomer = deleteMarketingCustomer;
export const sqlImportMarketingCustomers = importMarketingCustomers;
export const sqlOptOutCustomer = optOutCustomer;
export const sqlGetMarketingCampaigns = getMarketingCampaigns;
export const sqlCreateMarketingCampaign = createMarketingCampaign;
export const sqlUpdateMarketingCampaign = updateMarketingCampaign;
export const sqlDeleteMarketingCampaign = deleteMarketingCampaign;
export const sqlRecordMarketingMessageStatus = recordMarketingMessageStatus;
export const sqlGetMarketingTemplates = getMarketingTemplates;
export const sqlGetMarketingOverviewStats = getMarketingOverviewStats;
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
