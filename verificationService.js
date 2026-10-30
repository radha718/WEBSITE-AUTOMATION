import crypto from 'crypto';
import { Resend } from 'resend';

// Load environment variables from .env if present
try {
  process.loadEnvFile?.();
} catch (e) {
  // Ignore if .env is missing or already loaded
}

// Resend API configuration
const DEFAULT_FROM = process.env.RESEND_FROM_EMAIL || 'FlowPilot AI <onboarding@resend.dev>';
const CODE_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const COOLDOWN_MS = 60 * 1000;          // 60 seconds rate-limit between sends
const MAX_ATTEMPTS = 5;                 // Max wrong attempts before burning code

function getResendClient() {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  return new Resend(key);
}

/**
 * Generates a cryptographically secure 6-digit numeric verification code
 */
export function generateVerificationCode() {
  return crypto.randomInt(100000, 999999).toString();
}

/**
 * Normalizes email address for consistent lookup
 */
export function normalizeEmail(email) {
  if (!email || typeof email !== 'string') return '';
  return email.trim().toLowerCase();
}

/**
 * Builds compliant, modern, responsive HTML email template for verification codes
 */
export function buildVerificationEmailHtml({ code, email, purpose = 'account_verification', businessName = 'FlowPilot AI' }) {
  const purposeDescriptions = {
    account_verification: 'complete your account verification and activate your FlowPilot AI workspace',
    signup: 'complete your FlowPilot AI account registration',
    signin: 'sign in to your FlowPilot AI account',
    business_email: 'verify this official business support email address for your WhatsApp automation profile',
    team_invite: 'accept your team invitation to join the FlowPilot AI workspace',
    test_verification: 'test the FlowPilot AI email verification system via Resend'
  };

  const actionText = purposeDescriptions[purpose] || 'verify your email address';
  const formattedCode = `${code.slice(0, 3)} ${code.slice(3)}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>Verification Code: ${code}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; color: #1e293b;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f1f5f9; padding: 40px 16px;">
    <tr>
      <td align="center">
        <!-- Main Container -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 540px; background-color: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">

          <!-- Header Bar -->
          <tr>
            <td style="background-color: #0f172a; padding: 28px 36px; text-align: left;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td>
                    <span style="display: inline-block; font-size: 20px; font-weight: 700; color: #ffffff; letter-spacing: -0.5px;">
                      FlowPilot<span style="color: #38bdf8;">.AI</span>
                    </span>
                    <span style="display: block; font-size: 12px; color: #94a3b8; margin-top: 4px;">
                      WhatsApp Business Automation Platform
                    </span>
                  </td>
                  <td align="right">
                    <span style="display: inline-block; padding: 4px 10px; font-size: 11px; font-weight: 600; color: #38bdf8; background-color: rgba(56, 189, 248, 0.15); border-radius: 9999px;">
                      Security Verification
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Content Body -->
          <tr>
            <td style="padding: 36px 36px 24px 36px;">
              <h1 style="margin: 0 0 12px 0; font-size: 22px; font-weight: 700; color: #0f172a; line-height: 1.3;">
                Your Verification Code
              </h1>
              <p style="margin: 0 0 24px 0; font-size: 14px; line-height: 1.6; color: #475569;">
                Please use the one-time verification code below to ${actionText}:
              </p>

              <!-- Code Box -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 24px 0;">
                <tr>
                  <td align="center" style="background-color: #f8fafc; border: 2px dashed #0284c7; border-radius: 12px; padding: 24px;">
                    <div style="font-family: 'SF Mono', Monaco, Menlo, Consolas, monospace; font-size: 36px; font-weight: 700; color: #0284c7; letter-spacing: 8px; margin: 0 0 8px 0; line-height: 1;">
                      ${code}
                    </div>
                    <span style="display: inline-block; font-size: 12px; font-weight: 500; color: #64748b;">
                      Valid for <strong>10 minutes</strong> &bull; Single-use only
                    </span>
                  </td>
                </tr>
              </table>

              <!-- Notice Box -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 24px 0; background-color: #f0f9ff; border-left: 4px solid #0284c7; border-radius: 4px;">
                <tr>
                  <td style="padding: 12px 16px;">
                    <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #0369a1;">
                      <strong>Security Tip:</strong> Never share this code with anyone. FlowPilot AI staff will never ask for your verification code.
                    </p>
                  </td>
                </tr>
              </table>

              <p style="margin: 0; font-size: 13px; line-height: 1.6; color: #64748b;">
                If you did not request this verification code, you can safely ignore this email. Someone may have entered your email address by mistake.
              </p>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding: 0 36px;">
              <div style="height: 1px; background-color: #e2e8f0;"></div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 24px 36px 32px 36px; text-align: left;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="font-size: 11px; line-height: 1.5; color: #94a3b8;">
                    This transactional notification was delivered securely via <strong>Resend</strong> for <strong>${email}</strong>.<br />
                    &copy; ${new Date().getFullYear()} FlowPilot AI. All rights reserved.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Builds plain text alternative for verification emails
 */
export function buildVerificationEmailText({ code, email, purpose = 'account_verification' }) {
  return `FlowPilot AI - Verification Code

Your 6-digit verification code is: ${code}

This code will expire in 10 minutes.

Use this code to complete your verification for ${email}.
If you did not request this code, you can safely disregard this message.

Security reminder: FlowPilot AI staff will never ask you for your verification code.

Powered by Resend Transactional Email Engine.
© ${new Date().getFullYear()} FlowPilot AI`;
}

/**
 * Sends a verification email using Resend
 */
export async function sendVerificationEmail({ email, code, purpose = 'account_verification', metadata = {} }) {
  const normEmail = normalizeEmail(email);
  if (!normEmail || !normEmail.includes('@')) {
    throw new Error('A valid recipient email address is required.');
  }

  const html = buildVerificationEmailHtml({ code, email: normEmail, purpose });
  const text = buildVerificationEmailText({ code, email: normEmail, purpose });
  const idempotencyKey = `flowpilot-verify-${normEmail}-${Date.now()}`;

  const resendClient = getResendClient();
  if (!resendClient) {
    console.warn('[Resend] RESEND_API_KEY is not set. Skipping email dispatch.');
    return {
      success: false,
      error: 'RESEND_API_KEY is not configured. Set RESEND_API_KEY in your .env file.',
      statusCode: 500,
      name: 'ConfigurationError'
    };
  }

  const { data, error } = await resendClient.emails.send(
    {
      from: DEFAULT_FROM,
      to: [normEmail],
      subject: `FlowPilot AI Verification Code: ${code}`,
      html,
      text,
      headers: {
        'X-Entity-Ref-ID': `verify-${Date.now()}`
      },
      tags: [
        { name: 'category', value: 'email_verification' },
        { name: 'purpose', value: purpose }
      ]
    },
    { idempotencyKey }
  );

  if (error) {
    console.error('[Resend Error] Failed to send verification email:', error);
    return {
      success: false,
      error: error.message || 'Resend delivery failed',
      statusCode: error.statusCode || 500,
      name: error.name || 'ResendError'
    };
  }

  return {
    success: true,
    resendEmailId: data?.id,
    email: normEmail
  };
}

/**
 * Initiates a new verification request for an email address
 * Enforces cooldown, invalidates prior codes, and saves to database
 */
export async function requestVerification({ email, purpose = 'account_verification', metadata = {}, db }) {
  const normEmail = normalizeEmail(email);
  if (!normEmail || !normEmail.includes('@')) {
    return { success: false, statusCode: 400, message: 'Please provide a valid email address.' };
  }

  if (!db.verifications) {
    db.verifications = [];
  }

  const now = Date.now();

  // Find recent active verification for cooldown check
  const recentPending = db.verifications
    .filter(v => v.email === normEmail && v.status === 'pending')
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

  if (recentPending) {
    const elapsedMs = now - new Date(recentPending.createdAt).getTime();
    if (elapsedMs < COOLDOWN_MS) {
      const remainingSec = Math.ceil((COOLDOWN_MS - elapsedMs) / 1000);
      return {
        success: false,
        statusCode: 429,
        cooldown: true,
        remainingSeconds: remainingSec,
        message: `Please wait ${remainingSec} second${remainingSec === 1 ? '' : 's'} before requesting a new code.`
      };
    }

    // Invalidate earlier pending codes
    db.verifications.forEach(v => {
      if (v.email === normEmail && v.status === 'pending') {
        v.status = 'superseded';
      }
    });
  }

  // Generate new code
  const code = generateVerificationCode();
  const expiresAt = new Date(now + CODE_EXPIRY_MS).toISOString();
  const createdAt = new Date(now).toISOString();
  const verificationId = 'ver-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex');

  // Send email via Resend
  const sendResult = await sendVerificationEmail({ email: normEmail, code, purpose, metadata });

  if (!sendResult.success) {
    // If running in development/trial mode and Resend restricts recipients to account owner
    const isTestingRestriction = sendResult.error && (
      sendResult.error.includes('You can only send testing emails') ||
      sendResult.error.includes('testing emails to your own email address')
    );

    if (isTestingRestriction) {
      console.log(`[Resend Sandbox Mode] Verification code for ${normEmail}: ${code}`);
      const newRecord = {
        id: verificationId,
        email: normEmail,
        code,
        purpose,
        status: 'pending',
        attempts: 0,
        maxAttempts: MAX_ATTEMPTS,
        resendEmailId: 'test-sandbox-' + Date.now(),
        expiresAt,
        createdAt,
        metadata
      };
      db.verifications.unshift(newRecord);
      if (db.verifications.length > 100) {
        db.verifications = db.verifications.slice(0, 100);
      }
      return {
        success: true,
        statusCode: 200,
        verificationId,
        email: normEmail,
        purpose,
        expiresInSeconds: Math.floor(CODE_EXPIRY_MS / 1000),
        cooldownSeconds: Math.floor(COOLDOWN_MS / 1000),
        resendEmailId: 'test-sandbox-' + Date.now(),
        devCode: code,
        message: `Verification code generated for ${normEmail}. (Sandbox test code: ${code})`
      };
    }

    return {
      success: false,
      statusCode: sendResult.statusCode || 500,
      message: `Failed to deliver verification code: ${sendResult.error}`,
      errorDetail: sendResult.error
    };
  }

  const newRecord = {
    id: verificationId,
    email: normEmail,
    code, // stored securely in memory/db for matching
    purpose,
    status: 'pending',
    attempts: 0,
    maxAttempts: MAX_ATTEMPTS,
    resendEmailId: sendResult.resendEmailId,
    expiresAt,
    createdAt,
    metadata
  };

  db.verifications.unshift(newRecord);

  // Keep max 100 recent verification audit records
  if (db.verifications.length > 100) {
    db.verifications = db.verifications.slice(0, 100);
  }

  return {
    success: true,
    statusCode: 200,
    verificationId,
    email: normEmail,
    purpose,
    expiresInSeconds: Math.floor(CODE_EXPIRY_MS / 1000),
    cooldownSeconds: Math.floor(COOLDOWN_MS / 1000),
    resendEmailId: sendResult.resendEmailId,
    message: `Verification code sent to ${normEmail}`
  };
}

/**
 * Validates a submitted verification code
 */
export function checkVerificationCode({ email, code, purpose, db }) {
  const normEmail = normalizeEmail(email);
  const cleanCode = (code || '').toString().trim().replace(/\s+/g, '');

  if (!normEmail || !cleanCode) {
    return {
      success: false,
      statusCode: 400,
      message: 'Email and 6-digit verification code are required.'
    };
  }

  if (!db.verifications) {
    return {
      success: false,
      statusCode: 404,
      message: 'No pending verification found. Please request a new code.'
    };
  }

  const now = Date.now();

  // Find most recent pending verification for this email
  const activeVerif = db.verifications
    .filter(v => v.email === normEmail && v.status === 'pending')
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

  if (!activeVerif) {
    return {
      success: false,
      statusCode: 404,
      message: 'No active verification code found for this email. Please request a new code.'
    };
  }

  // Check expiration
  if (new Date(activeVerif.expiresAt).getTime() < now) {
    activeVerif.status = 'expired';
    return {
      success: false,
      statusCode: 400,
      codeExpired: true,
      message: 'Verification code has expired. Please request a new code.'
    };
  }

  // Check attempt limit
  if (activeVerif.attempts >= activeVerif.maxAttempts) {
    activeVerif.status = 'max_attempts_exceeded';
    return {
      success: false,
      statusCode: 429,
      attemptsExceeded: true,
      message: 'Maximum verification attempts exceeded. Please request a new code.'
    };
  }

  // Check code match
  if (activeVerif.code !== cleanCode) {
    activeVerif.attempts += 1;
    const remaining = activeVerif.maxAttempts - activeVerif.attempts;

    if (remaining <= 0) {
      activeVerif.status = 'max_attempts_exceeded';
      return {
        success: false,
        statusCode: 429,
        attemptsExceeded: true,
        message: 'Incorrect code. Maximum attempts exceeded. Please request a new code.'
      };
    }

    return {
      success: false,
      statusCode: 400,
      invalidCode: true,
      remainingAttempts: remaining,
      message: `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
    };
  }

  // Code is valid! Mark as verified
  activeVerif.status = 'verified';
  activeVerif.verifiedAt = new Date().toISOString();

  // Update user verification status if applicable
  if (db.user && normalizeEmail(db.user.email) === normEmail) {
    db.user.isEmailVerified = true;
    db.user.emailVerifiedAt = activeVerif.verifiedAt;
  }

  // Update business support email verification if applicable
  if (db.business && normalizeEmail(db.business.supportEmail) === normEmail) {
    db.business.supportEmailVerified = true;
  }

  return {
    success: true,
    statusCode: 200,
    verified: true,
    email: normEmail,
    purpose: activeVerif.purpose,
    verifiedAt: activeVerif.verifiedAt,
    resendEmailId: activeVerif.resendEmailId,
    message: 'Email address verified successfully!'
  };
}

/**
 * Returns current verification status for an email
 */
export function getVerificationStatus(email, db) {
  const normEmail = normalizeEmail(email);
  if (!normEmail) {
    return { isVerified: false, pendingCode: false };
  }

  const isUserVerified = !!(db.user && normalizeEmail(db.user.email) === normEmail && db.user.isEmailVerified);
  const isBusinessVerified = !!(db.business && normalizeEmail(db.business.supportEmail) === normEmail && db.business.supportEmailVerified);

  const now = Date.now();
  const activeVerif = (db.verifications || [])
    .filter(v => v.email === normEmail && v.status === 'pending')
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

  let pendingCode = false;
  let cooldownRemaining = 0;
  let expiresRemaining = 0;

  if (activeVerif) {
    const elapsed = now - new Date(activeVerif.createdAt).getTime();
    if (elapsed < COOLDOWN_MS) {
      cooldownRemaining = Math.ceil((COOLDOWN_MS - elapsed) / 1000);
    }
    const expiryLeft = new Date(activeVerif.expiresAt).getTime() - now;
    if (expiryLeft > 0) {
      pendingCode = true;
      expiresRemaining = Math.ceil(expiryLeft / 1000);
    }
  }

  return {
    email: normEmail,
    isVerified: isUserVerified || isBusinessVerified,
    isUserVerified,
    isBusinessVerified,
    pendingCode,
    cooldownRemaining,
    expiresRemaining,
    verifiedAt: isUserVerified ? db.user.emailVerifiedAt : null
  };
}

/**
 * Returns sanitized verification audit history
 */
export function getVerificationHistory(db, limit = 20) {
  const list = db.verifications || [];
  return list.slice(0, limit).map(v => {
    // Mask email for display in audit logs: e.g. j***@example.com
    const parts = v.email.split('@');
    const namePart = parts[0];
    const maskedName = namePart.length > 2
      ? namePart[0] + '*'.repeat(namePart.length - 2) + namePart.slice(-1)
      : namePart[0] + '*';
    const maskedEmail = `${maskedName}@${parts[1] || ''}`;

    return {
      id: v.id,
      email: maskedEmail,
      rawEmail: v.email,
      purpose: v.purpose,
      status: v.status,
      attempts: v.attempts,
      maxAttempts: v.maxAttempts,
      resendEmailId: v.resendEmailId,
      createdAt: v.createdAt,
      verifiedAt: v.verifiedAt || null,
      expiresAt: v.expiresAt
    };
  });
}
