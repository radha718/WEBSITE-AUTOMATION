// FlowPilot AI - Production Database Snapshot & Backup Utility
import fs from 'node:fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '../database');
const BACKUP_DIR = path.resolve(__dirname, '../database/backups');
const DATA_FILE = path.join(DATA_DIR, 'flowpilot.sqlite');

if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

if (!fs.existsSync(DATA_FILE)) {
  console.error('SQLite database file flowpilot.sqlite not found');
  process.exit(1);
}

const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupPath = path.join(BACKUP_DIR, `flowpilot-snapshot-${timestamp}.sqlite`);

const { DatabaseSync } = await import('node:sqlite');
const sourceDb = new DatabaseSync(DATA_FILE, { readOnly: true });
try {
  sourceDb.exec(`VACUUM INTO '${backupPath.replace(/'/g, "''")}'`);
} finally {
  sourceDb.close();
}
console.log(`✅ FlowPilot AI database backup successfully created: ${backupPath}`);
