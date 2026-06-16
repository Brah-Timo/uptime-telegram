/**
 * examples/multi-site.ts
 *
 * Monitor multiple sites with different priority levels.
 * Shows how to combine voice alerts, SMS, and event listeners.
 */

import * as dotenv from 'dotenv';
dotenv.config();

import uptimeTelegram from '../src/index';

uptimeTelegram.configure({
  telegram: {
    token:  process.env.TELEGRAM_BOT_TOKEN!,
    chatId: process.env.TELEGRAM_CHAT_ID!,
  },
  sms: process.env.TWILIO_ACCOUNT_SID ? {
    accountSid: process.env.TWILIO_ACCOUNT_SID,
    authToken:  process.env.TWILIO_AUTH_TOKEN!,
    from:       process.env.TWILIO_FROM_NUMBER!,
    to:         process.env.ALERT_SMS_TO!,
  } : undefined,
  storage: { backend: 'file', filePath: './uptime-state.json' },
  logging: { level: 'info' },
});

// ── Priority 1: Main app — ultra-sensitive ────────────────────────
const mainMonitor = uptimeTelegram.monitor('https://myapp.com', {
  call:             true,   // voice alert on down
  sms:              true,   // SMS fallback
  check:            '10s',  // check every 10 seconds
  failureThreshold: 1,      // alert on FIRST failure (no tolerance)
  timeout:          5_000,
});

// ── Priority 2: API endpoint ───────────────────────────────────────
const apiMonitor = uptimeTelegram.monitor('https://api.myapp.com/health', {
  call:             false,
  check:            '30s',
  failureThreshold: 2,
  expectedContent:  '"status":"ok"',
  expectedStatus:   [200],
});

// ── Priority 3: Marketing site ────────────────────────────────────
uptimeTelegram.monitor('https://landing.myapp.com', {
  check:            '5m',   // less critical — check less often
  failureThreshold: 3,
});

// ── Priority 4: Admin panel ───────────────────────────────────────
uptimeTelegram.monitor('https://admin.myapp.com', {
  check:   '2m',
  // Basic auth protected
  auth: {
    username: process.env.ADMIN_USER ?? 'admin',
    password: process.env.ADMIN_PASS ?? 'secret',
  },
  headers: {
    'X-Monitor-Source': 'uptime-telegram',
  },
});

// ── Event listeners ───────────────────────────────────────────────

mainMonitor.on('down', ({ url, result }) => {
  console.error(`🔴 CRITICAL: Main app DOWN at ${new Date().toISOString()}`);
  console.error(`   URL: ${url}`);
  console.error(`   Reason: ${result.reason}`);
});

mainMonitor.on('up', ({ url, downtimeDuration }) => {
  const secs = downtimeDuration ? Math.round(downtimeDuration / 1000) : 0;
  console.log(`🟢 Main app RECOVERED after ${secs}s downtime`);
});

apiMonitor.on('down', ({ result }) => {
  console.warn(`⚠️  API endpoint down: ${result.reason}`);
});

// ── Periodic status report ────────────────────────────────────────
setInterval(() => {
  const status = uptimeTelegram.status();
  console.log('\n📊 Status Report:');
  Object.entries(status).forEach(([url, s]) => {
    const icon = s.state === 'up' ? '🟢' : s.state === 'down' ? '🔴' : '⚪';
    console.log(`  ${icon} ${url.replace('https://', '')} — ${s.uptime}% uptime — ${s.avgLatency}ms avg`);
  });
  console.log();
}, 5 * 60 * 1000); // every 5 minutes

// ── Graceful shutdown ─────────────────────────────────────────────
process.on('SIGINT', () => {
  console.log('\n⏹ Shutting down all monitors...');
  uptimeTelegram.stopAll();
  process.exit(0);
});

console.log('🚀 Monitoring 4 sites. Alerts will be sent via Telegram.');
