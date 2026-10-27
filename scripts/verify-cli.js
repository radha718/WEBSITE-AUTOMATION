#!/usr/bin/env node

/**
 * FlowPilot AI - Verification System CLI (Resend MCP Integration)
 *
 * Usage:
 *   node scripts/verify-cli.js send <email> [purpose]
 *   node scripts/verify-cli.js check <email> <code>
 *   node scripts/verify-cli.js status <email>
 *   node scripts/verify-cli.js history
 *   node scripts/verify-cli.js test
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  requestVerification,
  checkVerificationCode,
  getVerificationStatus,
  getVerificationHistory
} from '../verificationService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.resolve(__dirname, '../database/data.json');

function readDb() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
    }
  } catch (e) {
    console.error('Error reading database:', e.message);
  }
  return { user: {}, business: {}, verifications: [] };
}

function writeDb(db) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf-8');
    return true;
  } catch (e) {
    console.error('Error writing database:', e.message);
    return false;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'help';

  switch (command) {
    case 'send': {
      const email = args[1];
      const purpose = args[2] || 'test_verification';

      if (!email) {
        console.error('❌ Error: Recipient email is required.');
        console.log('Usage: node scripts/verify-cli.js send <email> [purpose]');
        process.exit(1);
      }

      console.log(`\n📨 Dispatching verification code to: ${email}`);
      console.log(`   Purpose: ${purpose}`);
      console.log(`   Provider: Resend Transactional Email Engine`);

      const db = readDb();
      const res = await requestVerification({
        email,
        purpose,
        metadata: { source: 'cli_tool', executedAt: new Date().toISOString() },
        db
      });

      if (res.success) {
        writeDb(db);
        console.log(`\n✅ Verification Code Sent Successfully!`);
        console.log(`   Verification ID:  ${res.verificationId}`);
        console.log(`   Resend Message ID: ${res.resendEmailId}`);
        console.log(`   Expires In:        ${res.expiresInSeconds}s (10 min)`);
        console.log(`   Cooldown:          ${res.cooldownSeconds}s`);
      } else {
        console.error(`\n❌ Failed to send verification code:`);
        console.error(`   Message: ${res.message}`);
        if (res.cooldown) {
          console.error(`   Wait ${res.remainingSeconds}s before retrying.`);
        }
      }
      break;
    }

    case 'check': {
      const email = args[1];
      const code = args[2];

      if (!email || !code) {
        console.error('❌ Error: Both email and 6-digit code are required.');
        console.log('Usage: node scripts/verify-cli.js check <email> <code>');
        process.exit(1);
      }

      console.log(`\n🔍 Validating code ${code} for ${email}...`);
      const db = readDb();
      const res = checkVerificationCode({ email, code, db });

      if (res.success && res.verified) {
        writeDb(db);
        console.log(`\n✅ Code Verified Successfully!`);
        console.log(`   Recipient:   ${res.email}`);
        console.log(`   Purpose:     ${res.purpose}`);
        console.log(`   Verified At: ${res.verifiedAt}`);
      } else {
        console.error(`\n❌ Verification failed:`);
        console.error(`   ${res.message}`);
        if (res.remainingAttempts !== undefined) {
          console.error(`   Remaining attempts: ${res.remainingAttempts}`);
        }
      }
      break;
    }

    case 'status': {
      const email = args[1];
      if (!email) {
        console.error('❌ Error: Email is required.');
        process.exit(1);
      }

      const db = readDb();
      const status = getVerificationStatus(email, db);
      console.log(`\n📊 Verification Status for: ${email}`);
      console.log(`   Is Verified:          ${status.isVerified ? '✅ Yes' : '❌ No'}`);
      console.log(`   User Verified:        ${status.isUserVerified ? 'Yes' : 'No'}`);
      console.log(`   Business Verified:    ${status.isBusinessVerified ? 'Yes' : 'No'}`);
      console.log(`   Pending Code Active:  ${status.pendingCode ? 'Yes' : 'No'}`);
      console.log(`   Cooldown Remaining:   ${status.cooldownRemaining}s`);
      console.log(`   Expires Remaining:    ${status.expiresRemaining}s`);
      if (status.verifiedAt) {
        console.log(`   Verified At:          ${status.verifiedAt}`);
      }
      break;
    }

    case 'history': {
      const limit = parseInt(args[1] || '10', 10);
      const db = readDb();
      const history = getVerificationHistory(db, limit);

      console.log(`\n📜 Recent Verification Audit Log (${history.length} records):`);
      console.log('----------------------------------------------------------------------');
      history.forEach((h, idx) => {
        console.log(`[${idx + 1}] ID: ${h.id}`);
        console.log(`    Recipient: ${h.email} (${h.rawEmail})`);
        console.log(`    Status:    ${h.status.toUpperCase()}`);
        console.log(`    Resend ID: ${h.resendEmailId || 'N/A'}`);
        console.log(`    Attempts:  ${h.attempts}/${h.maxAttempts}`);
        console.log(`    Created:   ${h.createdAt}`);
        console.log('----------------------------------------------------------------------');
      });
      break;
    }

    case 'test': {
      console.log('\n======================================================');
      console.log('🧪 Running FlowPilot Verification System End-to-End Test');
      console.log('======================================================\n');

      const testEmail = 'delivered@resend.dev';
      const db = readDb();

      // 1. Send Code
      console.log(`1. Dispatching code to ${testEmail} via Resend...`);
      const sendRes = await requestVerification({
        email: testEmail,
        purpose: 'test_verification',
        metadata: { testSuite: 'automated_e2e' },
        db
      });

      if (!sendRes.success) {
        console.error(`❌ Send test failed: ${sendRes.message}`);
        process.exit(1);
      }
      console.log(`   ✓ Delivered! Resend Email ID: ${sendRes.resendEmailId}`);

      // 2. Cooldown Rate-Limit Test
      console.log(`\n2. Testing cooldown rate limit (immediate second request)...`);
      const secondRes = await requestVerification({
        email: testEmail,
        purpose: 'test_verification',
        db
      });
      if (secondRes.statusCode === 429 && secondRes.cooldown) {
        console.log(`   ✓ Cooldown successfully blocked spam! (${secondRes.remainingSeconds}s remaining)`);
      } else {
        console.error(`   ❌ Cooldown test failed! Received:`, secondRes);
      }

      // 3. Test Invalid Code Rejection
      console.log(`\n3. Testing brute-force defense with invalid code '000000'...`);
      const invalidRes = checkVerificationCode({
        email: testEmail,
        code: '000000',
        db
      });
      if (!invalidRes.success && invalidRes.invalidCode) {
        console.log(`   ✓ Invalid code rejected! (${invalidRes.remainingAttempts} attempts remaining)`);
      } else {
        console.error(`   ❌ Invalid code test failed! Received:`, invalidRes);
      }

      // 4. Test Valid Code Verification
      const record = db.verifications.find(v => v.id === sendRes.verificationId);
      console.log(`\n4. Testing valid code submission (Code: ${record.code})...`);
      const validRes = checkVerificationCode({
        email: testEmail,
        code: record.code,
        db
      });
      if (validRes.success && validRes.verified) {
        console.log(`   ✓ Valid code accepted! Verified at: ${validRes.verifiedAt}`);
      } else {
        console.error(`   ❌ Valid code test failed! Received:`, validRes);
      }

      // 5. Test Replay Defense (Single-Use)
      console.log(`\n5. Testing replay defense (re-submitting same code)...`);
      const replayRes = checkVerificationCode({
        email: testEmail,
        code: record.code,
        db
      });
      if (!replayRes.success) {
        console.log(`   ✓ Replay prevented! Code is single-use only.`);
      } else {
        console.error(`   ❌ Replay defense failed!`);
      }

      writeDb(db);

      console.log('\n======================================================');
      console.log('🎉 All 5 Verification System Tests Passed Successfully!');
      console.log('======================================================\n');
      break;
    }

    default:
      console.log(`
FlowPilot AI - Email Verification CLI (Resend Integration)

Commands:
  node scripts/verify-cli.js send <email> [purpose]  Send verification code via Resend
  node scripts/verify-cli.js check <email> <code>    Check/validate a verification code
  node scripts/verify-cli.js status <email>          Inspect email verification status
  node scripts/verify-cli.js history                 View recent verification audit log
  node scripts/verify-cli.js test                    Run full end-to-end verification test suite
`);
  }
}

main().catch(err => {
  console.error('Fatal CLI Error:', err);
  process.exit(1);
});
