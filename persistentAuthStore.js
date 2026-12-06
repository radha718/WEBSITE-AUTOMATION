import fs from 'fs';
import path from 'path';
import { Mutex } from 'async-mutex';
import { proto, initAuthCreds, BufferJSON } from '@whiskeysockets/baileys';
import { getSqliteDb } from './database/db.js';
import { encryptCredential, decryptCredential } from './database/whatsappDb.js';

// In-memory mutexes for file/key concurrency
const fileLocks = new Map();
const getLock = (key) => {
  let mutex = fileLocks.get(key);
  if (!mutex) {
    mutex = new Mutex();
    fileLocks.set(key, mutex);
  }
  return mutex;
};

// Global memory cache of active session keys to minimize disk and database I/O
const sessionKeyCache = new Map();

/**
 * Returns a writable directory path for the given session.
 * If the configured or local path is read-only (such as /var/task on serverless),
 * falls back gracefully to /tmp or returns null for purely in-memory storage.
 * NEVER throws an unhandled ENOENT or EROFS exception.
 */
export function getSafeAuthDir(sessionId = 'default') {
  const cleanId = String(sessionId).replace(/[^a-zA-Z0-9_-]/g, '_');
  
  // 1. Configured custom path or local directory relative to process.cwd()
  const basePath = process.env.WA_AUTH_DIR || path.join(process.cwd(), 'database', 'baileys_auth');
  const targetDir = path.join(basePath, cleanId);

  try {
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    // Verify write permissions
    const testPath = path.join(targetDir, '.perm_test');
    fs.writeFileSync(testPath, 'ok');
    fs.unlinkSync(testPath);
    return targetDir;
  } catch (err) {
    console.warn(`[Persistent Auth] Primary auth path ${targetDir} is not writable (${err.code || err.message}). Falling back to /tmp.`);
  }

  // 2. Safe fallback to /tmp
  try {
    const tmpDir = path.join('/tmp', 'flowpilot_wa_auth', cleanId);
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }
    return tmpDir;
  } catch (tmpErr) {
    console.warn('[Persistent Auth] /tmp auth path unavailable. Operating in in-memory mode.', tmpErr.message);
    return null;
  }
}

/**
 * Loads credentials for a given session from local storage or SQLite3
 */
async function loadCredentials(sessionId, authDir) {
  const cleanId = String(sessionId).replace(/[^a-zA-Z0-9_-]/g, '_');

  // 1. Check local persistent disk storage first
  if (authDir) {
    const credsPath = path.join(authDir, 'creds.json');
    try {
      if (fs.existsSync(credsPath)) {
        const raw = fs.readFileSync(credsPath, 'utf8');
        const parsed = JSON.parse(raw, BufferJSON.reviver);
        if (parsed && typeof parsed === 'object') {
          return parsed;
        }
      }
    } catch (e) {
      console.warn(`[Persistent Auth] Error reading local creds for ${cleanId}:`, e.message);
    }
  }

  // 2. Fall back to SQLite3 whatsapp_sessions table
  try {
    const db = getSqliteDb();
    if (db) {
      const row = db
        .prepare('SELECT creds_encrypted FROM whatsapp_sessions WHERE session_id = ?')
        .get(cleanId);
      if (row?.creds_encrypted) {
        const decrypted = decryptCredential(row.creds_encrypted);
        if (decrypted) {
          const parsed = JSON.parse(decrypted, BufferJSON.reviver);
          // If local directory is writable, populate local disk cache
          if (authDir && parsed) {
            try {
              fs.writeFileSync(path.join(authDir, 'creds.json'), JSON.stringify(parsed, BufferJSON.replacer));
            } catch (writeErr) {}
          }
          console.log(`[Persistent Auth] Restored session ${cleanId} credentials from SQLite.`);
          return parsed;
        }
      }
    }
  } catch (err) {
    console.warn(`[Persistent Auth] SQLite credential restore warning for ${cleanId}:`, err.message);
  }

  // 3. Fresh session credentials
  return initAuthCreds();
}

/**
 * Saves credentials to local storage and syncs encrypted credentials to SQLite3
 */
async function saveCredentials(sessionId, creds, authDir) {
  const cleanId = String(sessionId).replace(/[^a-zA-Z0-9_-]/g, '_');

  // 1. Write to local storage
  if (authDir) {
    try {
      const credsPath = path.join(authDir, 'creds.json');
      fs.writeFileSync(credsPath, JSON.stringify(creds, BufferJSON.replacer));
    } catch (e) {
      console.warn(`[Persistent Auth] Local creds write warning for ${cleanId}:`, e.message);
    }
  }

  // 2. Persist encrypted credentials to SQLite3
  try {
    const db = getSqliteDb();
    if (db) {
      const serialized = JSON.stringify(creds, BufferJSON.replacer);
      const encrypted = encryptCredential(serialized);
      const isRegistered = !!(creds.registered || creds.me);
      const connectedPhone = creds.me?.id ? creds.me.id.split(':')[0] : null;
      const connectedName = creds.me?.name || null;
      const now = new Date().toISOString();

      db.prepare(`
        INSERT INTO whatsapp_sessions (
          session_id, creds_encrypted, is_registered, connected_phone, connected_name, status, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(session_id) DO UPDATE SET
          creds_encrypted = excluded.creds_encrypted,
          is_registered = excluded.is_registered,
          connected_phone = excluded.connected_phone,
          connected_name = excluded.connected_name,
          status = excluded.status,
          updated_at = excluded.updated_at
      `).run(
        cleanId,
        encrypted,
        isRegistered ? 1 : 0,
        connectedPhone,
        connectedName,
        isRegistered ? 'connected' : 'authenticating',
        now
      );
    }
  } catch (err) {
    // Database error should never crash the active Baileys socket
    console.warn(`[Persistent Auth] SQLite sync notice for ${cleanId}:`, err.message);
  }
}

/**
 * Clears credentials and auth keys for a given session from disk and SQLite3
 */
export async function clearSessionAuth(sessionId = 'default') {
  const cleanId = String(sessionId).replace(/[^a-zA-Z0-9_-]/g, '_');
  
  // 1. Clear memory cache
  sessionKeyCache.delete(cleanId);

  // 2. Delete local files
  const authDir = getSafeAuthDir(cleanId);
  if (authDir) {
    try {
      if (fs.existsSync(authDir)) {
        fs.rmSync(authDir, { recursive: true, force: true });
      }
    } catch (e) {
      console.warn(`[Persistent Auth] Error clearing local auth dir for ${cleanId}:`, e.message);
    }
  }

  // 3. Clear from SQLite3
  try {
    const db = getSqliteDb();
    if (db) {
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO whatsapp_sessions (
          session_id, creds_encrypted, is_registered, is_connected, is_qr_ready, status, updated_at
        ) VALUES (?, NULL, 0, 0, 0, 'logged_out', ?)
        ON CONFLICT(session_id) DO UPDATE SET
          creds_encrypted = NULL,
          is_registered = 0,
          is_connected = 0,
          is_qr_ready = 0,
          status = 'logged_out',
          updated_at = excluded.updated_at
      `).run(cleanId, now);
    }
  } catch (e) {
    console.warn(`[Persistent Auth] SQLite clear warning for ${cleanId}:`, e.message);
  }
}

/**
 * Checks whether an authenticated session exists for sessionId
 */
export async function hasSavedSession(sessionId = 'default') {
  const cleanId = String(sessionId).replace(/[^a-zA-Z0-9_-]/g, '_');
  const authDir = getSafeAuthDir(cleanId);
  
  if (authDir) {
    const credsPath = path.join(authDir, 'creds.json');
    if (fs.existsSync(credsPath)) {
      try {
        const raw = fs.readFileSync(credsPath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed.registered || parsed.me) return true;
      } catch (e) {}
    }
  }

  try {
    const db = getSqliteDb();
    if (db) {
      const row = db
        .prepare('SELECT is_registered, creds_encrypted FROM whatsapp_sessions WHERE session_id = ?')
        .get(cleanId);
      if (row && (row.is_registered || row.creds_encrypted)) return true;
    }
  } catch (e) {}

  return false;
}

/**
 * Multi-device persistent auth state hook compatible with @whiskeysockets/baileys
 */
export async function usePersistentAuthState(sessionId = 'default') {
  const cleanId = String(sessionId).replace(/[^a-zA-Z0-9_-]/g, '_');
  const authDir = getSafeAuthDir(cleanId);

  let keyCache = sessionKeyCache.get(cleanId);
  if (!keyCache) {
    keyCache = new Map();
    sessionKeyCache.set(cleanId, keyCache);
  }

  const fixFileName = (file) => file?.replace(/\//g, '__')?.replace(/:/g, '-');

  // Read key data from memory -> disk
  const readData = async (file) => {
    const keyName = fixFileName(file);
    if (keyCache.has(keyName)) {
      return keyCache.get(keyName);
    }

    if (!authDir) return null;

    const filePath = path.join(authDir, keyName);
    const mutex = getLock(filePath);
    return await mutex.acquire().then(async (release) => {
      try {
        if (!fs.existsSync(filePath)) return null;
        const data = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(data, BufferJSON.reviver);
        keyCache.set(keyName, parsed);
        return parsed;
      } catch (e) {
        return null;
      } finally {
        release();
      }
    });
  };

  // Write key data to memory -> disk
  const writeData = async (data, file) => {
    const keyName = fixFileName(file);
    keyCache.set(keyName, data);

    if (!authDir) return;

    const filePath = path.join(authDir, keyName);
    const mutex = getLock(filePath);
    return await mutex.acquire().then(async (release) => {
      try {
        fs.writeFileSync(filePath, JSON.stringify(data, BufferJSON.replacer));
      } catch (e) {
        // Safe write error suppression for read-only environments
      } finally {
        release();
      }
    });
  };

  // Remove key data
  const removeData = async (file) => {
    const keyName = fixFileName(file);
    keyCache.delete(keyName);

    if (!authDir) return;

    const filePath = path.join(authDir, keyName);
    const mutex = getLock(filePath);
    return await mutex.acquire().then(async (release) => {
      try {
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      } catch (e) {
      } finally {
        release();
      }
    });
  };

  const creds = await loadCredentials(cleanId, authDir);

  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const data = {};
          await Promise.all(
            ids.map(async (id) => {
              let value = await readData(`${type}-${id}.json`);
              if (type === 'app-state-sync-key' && value) {
                value = proto.Message.AppStateSyncKeyData.fromObject(value);
              }
              data[id] = value;
            })
          );
          return data;
        },
        set: async (data) => {
          const tasks = [];
          for (const category in data) {
            for (const id in data[category]) {
              const value = data[category][id];
              const file = `${category}-${id}.json`;
              tasks.push(value ? writeData(value, file) : removeData(file));
            }
          }
          await Promise.all(tasks);
        }
      }
    },
    saveCreds: async () => {
      return saveCredentials(cleanId, creds, authDir);
    },
    clearAuth: async () => {
      return clearSessionAuth(cleanId);
    }
  };
}
