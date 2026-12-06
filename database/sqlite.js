/**
 * FlowPilot AI - Native Node.js SQLite3 Connection & Schema Manager
 * Uses Node.js built-in `node:sqlite` (DatabaseSync) backed by database/flowpilot.sqlite.
 */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PRIMARY_SQLITE_PATH = process.env.SQLITE_DB_PATH
  ? path.resolve(process.env.SQLITE_DB_PATH)
  : (process.env.VERCEL
      ? path.join('/tmp', 'flowpilot.sqlite')
      : path.join(__dirname, 'flowpilot.sqlite'));

export let SQLITE_DB_PATH = PRIMARY_SQLITE_PATH;

let sqliteInstance = null;
let schemaInitialized = false;

function resolveWritableDbPath() {
  const candidates = [
    PRIMARY_SQLITE_PATH,
    path.join('/tmp', 'flowpilot.sqlite')
  ];

  for (const candidate of candidates) {
    try {
      const dir = path.dirname(candidate);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const probe = path.join(dir, `.sqlite_write_test_${process.pid}`);
      fs.writeFileSync(probe, 'ok');
      fs.unlinkSync(probe);
      return candidate;
    } catch {
      // Try next candidate
    }
  }
  return ':memory:';
}

function initializeSchema(db) {
  if (schemaInitialized) return;

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'owner',
      is_email_verified INTEGER NOT NULL DEFAULT 0,
      email_verified_at TEXT,
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      onboarding_status TEXT NOT NULL DEFAULT 'onboarding_pending',
      onboarding_skipped INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS businesses (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      name TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      industry TEXT NOT NULL DEFAULT '',
      support_email TEXT NOT NULL DEFAULT '',
      support_email_verified INTEGER NOT NULL DEFAULT 0,
      support_phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      timezone TEXT NOT NULL DEFAULT 'UTC',
      business_hours TEXT NOT NULL DEFAULT '',
      currency TEXT NOT NULL DEFAULT 'USD',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS automation_settings (
      business_id TEXT PRIMARY KEY,
      user_id TEXT,
      auto_reply_enabled INTEGER NOT NULL DEFAULT 1,
      welcome_message TEXT NOT NULL DEFAULT 'Hello! Thank you for contacting us. How can we help you today?',
      followup_delay_hours REAL NOT NULL DEFAULT 4,
      followup_message TEXT NOT NULL DEFAULT 'Hi! Just following up to see if you have any questions.',
      confidence_threshold REAL NOT NULL DEFAULT 0.75,
      auto_replies_json TEXT NOT NULL DEFAULT '{}',
      auto_reply_to_all INTEGER NOT NULL DEFAULT 1,
      ai_instructions TEXT NOT NULL DEFAULT '',
      linked_device_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS whatsapp_connections (
      business_id TEXT PRIMARY KEY,
      id TEXT,
      user_id TEXT,
      status TEXT NOT NULL DEFAULT 'not_connected',
      connection_type TEXT NOT NULL DEFAULT 'none',
      connection_status TEXT NOT NULL DEFAULT 'disconnected',
      provider TEXT NOT NULL DEFAULT 'meta_cloud_api',
      business_name TEXT NOT NULL DEFAULT '',
      phone_number TEXT NOT NULL DEFAULT '',
      phone_number_id TEXT NOT NULL DEFAULT '',
      waba_id TEXT NOT NULL DEFAULT '',
      meta_business_id TEXT NOT NULL DEFAULT '',
      share_link TEXT NOT NULL DEFAULT '',
      custom_greeting TEXT NOT NULL DEFAULT '',
      encrypted_access_token TEXT,
      webhook_verified INTEGER NOT NULL DEFAULT 0,
      is_sandbox INTEGER NOT NULL DEFAULT 0,
      quality_rating TEXT NOT NULL DEFAULT 'HIGH',
      messaging_limit_tier TEXT NOT NULL DEFAULT 'TIER_1K (1,000 conversations/24h)',
      verified_name TEXT NOT NULL DEFAULT '',
      linked_jid TEXT,
      graph_api_version TEXT NOT NULL DEFAULT 'v21.0',
      last_connected_at TEXT,
      last_disconnected_at TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS knowledge_base_items (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL DEFAULT 'b101-0001',
      user_id TEXT,
      category TEXT NOT NULL,
      category_label TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL DEFAULT 'b101-0001',
      user_id TEXT,
      contact_name TEXT NOT NULL DEFAULT 'Customer',
      phone_number TEXT NOT NULL DEFAULT '',
      raw_phone TEXT NOT NULL DEFAULT '',
      whatsapp_id TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      needs_attention INTEGER NOT NULL DEFAULT 0,
      is_human_assigned INTEGER NOT NULL DEFAULT 0,
      assigned_to TEXT NOT NULL DEFAULT 'AI Assistant',
      last_message_preview TEXT NOT NULL DEFAULT '',
      last_message_time TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      sender TEXT NOT NULL,
      text TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      delivery_status TEXT NOT NULL DEFAULT 'delivered',
      grounded_in TEXT,
      ai_source TEXT,
      ai_confidence REAL,
      ai_model TEXT,
      upstream_model TEXT,
      reasoning_details_json TEXT,
      raw_wamid TEXT,
      source TEXT,
      correlation_id TEXT,
      error_code TEXT,
      error_recommendation TEXT,
      extra_json TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS team_members (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL DEFAULT 'b101-0001',
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Agent',
      status TEXT NOT NULL DEFAULT 'Active',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS data_deletion_requests (
      id TEXT,
      confirmation_code TEXT PRIMARY KEY,
      user_id TEXT,
      identifier TEXT NOT NULL DEFAULT '',
      request_type TEXT NOT NULL DEFAULT 'customer_conversation_purge',
      reason TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'completed',
      source TEXT NOT NULL DEFAULT 'web_form',
      details TEXT NOT NULL DEFAULT '',
      retention_exceptions TEXT NOT NULL DEFAULT '',
      requested_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS whatsapp_sessions (
      session_id TEXT PRIMARY KEY,
      creds_encrypted TEXT,
      is_registered INTEGER NOT NULL DEFAULT 0,
      connected_phone TEXT,
      connected_name TEXT,
      status TEXT NOT NULL DEFAULT 'idle',
      raw_status TEXT,
      status_message TEXT,
      is_connected INTEGER NOT NULL DEFAULT 0,
      is_qr_ready INTEGER NOT NULL DEFAULT 0,
      qr_data_url TEXT,
      qr_base64 TEXT,
      qr_expires_in_seconds INTEGER NOT NULL DEFAULT 0,
      qr_expires_at INTEGER,
      pairing_code TEXT,
      last_error TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_kb_business ON knowledge_base_items(business_id);
    CREATE INDEX IF NOT EXISTS idx_conv_business ON conversations(business_id);
    CREATE INDEX IF NOT EXISTS idx_msg_conv ON messages(conversation_id);
  `);

  schemaInitialized = true;
}

/**
 * Returns the initialized native SQLite3 DatabaseSync instance
 */
export function getSqliteDb() {
  if (sqliteInstance) return sqliteInstance;

  SQLITE_DB_PATH = resolveWritableDbPath();
  sqliteInstance = new DatabaseSync(SQLITE_DB_PATH);
  initializeSchema(sqliteInstance);
  return sqliteInstance;
}

export const getDatabase = getSqliteDb;

/**
 * Runs a callback inside an atomic SQLite transaction
 */
export function withTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback error
    }
    throw err;
  }
}
