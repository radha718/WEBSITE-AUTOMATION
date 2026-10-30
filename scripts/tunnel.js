// FlowPilot AI - Secure HTTPS Tunnel Helper for Meta Webhooks
import { spawn } from 'child_process';

console.log('🚀 Starting secure HTTPS tunnel for Meta WhatsApp Webhook on port 3000...\n');

const tunnel = spawn('ssh', [
  '-o', 'StrictHostKeyChecking=no',
  '-o', 'ServerAliveInterval=60',
  '-R', '80:localhost:3000',
  'nokey@localhost.run'
]);

tunnel.stdout.on('data', (data) => {
  const text = data.toString();
  const match = text.match(/https:\/\/[a-zA-Z0-9.-]+\.lhr\.life/);
  if (match) {
    const httpsUrl = match[0];
    console.log('===============================================================');
    console.log('✅ PUBLIC HTTPS TUNNEL ACTIVE');
    console.log('===============================================================');
    console.log(`🌐 Base URL:        ${httpsUrl}`);
    console.log(`🔗 Webhook URL:     ${httpsUrl}/webhook/whatsapp`);
    console.log(`🔑 Verify Token:    flowpilot_webhook_verify_token_2026`);
    console.log('===============================================================');
    console.log('\nEnter this exact Webhook URL and Verify Token in Meta for Developers:');
    console.log(`Callback URL:   ${httpsUrl}/webhook/whatsapp`);
    console.log(`Verify token:   flowpilot_webhook_verify_token_2026`);
    console.log('===============================================================\n');
  }
});

tunnel.stderr.on('data', (data) => {
  const text = data.toString();
  const match = text.match(/https:\/\/[a-zA-Z0-9.-]+\.lhr\.life/);
  if (match) {
    const httpsUrl = match[0];
    console.log('===============================================================');
    console.log('✅ PUBLIC HTTPS TUNNEL ACTIVE');
    console.log('===============================================================');
    console.log(`🌐 Base URL:        ${httpsUrl}`);
    console.log(`🔗 Webhook URL:     ${httpsUrl}/webhook/whatsapp`);
    console.log(`🔑 Verify Token:    flowpilot_webhook_verify_token_2026`);
    console.log('===============================================================');
  }
});

tunnel.on('close', (code) => {
  console.log(`Tunnel process exited with code ${code}`);
});

process.on('SIGINT', () => {
  tunnel.kill();
  process.exit();
});
