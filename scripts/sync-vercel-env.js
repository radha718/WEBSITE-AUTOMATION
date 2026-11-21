// Sync local .env variables to Vercel project
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, '../.env');

if (!fs.existsSync(envPath)) {
  console.error('.env file not found');
  process.exit(1);
}

const rawEnv = fs.readFileSync(envPath, 'utf-8');
const lines = rawEnv.split('\n');

const varsToSync = [
  'META_ACCESS_TOKEN',
  'META_PHONE_NUMBER_ID',
  'META_WABA_ID',
  'META_APP_SECRET',
  'META_VERIFY_TOKEN',
  'META_API_VERSION',
  'OPENROUTER_API_KEY',
  'OPENROUTER_MODEL',
  'OPENROUTER_BASE_URL',
  'FIREBASE_SERVICE_ACCOUNT',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_CLIENT_EMAIL'
];

const envMap = {};
for (const line of lines) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const eqIdx = trimmed.indexOf('=');
  if (eqIdx === -1) continue;
  const key = trimmed.substring(0, eqIdx).trim();
  const val = trimmed.substring(eqIdx + 1).trim();
  if (varsToSync.includes(key) && val) {
    envMap[key] = val;
  }
}

console.log(`Syncing ${Object.keys(envMap).length} variables to Vercel...`);

for (const [key, value] of Object.entries(envMap)) {
  console.log(`- Syncing ${key}...`);
  try {
    // Remove if exists
    try {
      execSync(`vercel env rm ${key} production -y`, { stdio: 'pipe' });
      execSync(`vercel env rm ${key} preview -y`, { stdio: 'pipe' });
    } catch (e) {
      // Ignore if not exists
    }

    // Add to production and preview
    execSync(`printf "%s" "${value.replace(/"/g, '\\"')}" | vercel env add ${key} production,preview`, {
      stdio: 'pipe',
      shell: '/bin/bash'
    });
    console.log(`  ✓ ${key} synced successfully.`);
  } catch (err) {
    console.error(`  ✗ Failed to sync ${key}:`, err.message);
  }
}

console.log('\nAll environment variables synced to Vercel successfully!');
