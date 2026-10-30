// FlowPilot AI - Production Database Snapshot & Backup Utility
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '../database');
const BACKUP_DIR = path.resolve(__dirname, '../database/backups');
const DATA_FILE = path.join(DATA_DIR, 'data.json');

if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

if (!fs.existsSync(DATA_FILE)) {
  console.error('Database source file data.json not found');
  process.exit(1);
}

const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupPath = path.join(BACKUP_DIR, `data-snapshot-${timestamp}.json`);

fs.copyFileSync(DATA_FILE, backupPath);
console.log(`✅ FlowPilot AI database backup successfully created: ${backupPath}`);
