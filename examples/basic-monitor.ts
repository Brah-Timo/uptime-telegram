/**
 * examples/basic-monitor.ts
 *
 * The simplest possible usage of uptime-telegram.
 * Monitor one site — get Telegram alerts when it goes down.
 *
 * Setup:
 *   1. Create .env from .env.example
 *   2. Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID
 *   3. Run: ts-node examples/basic-monitor.ts
 */

import * as dotenv from 'dotenv';
dotenv.config();

import uptimeTelegram from '../src/index';

// ── Configure once ────────────────────────────────────────────────
uptimeTelegram.configure({
  telegram: {
    token:  process.env.TELEGRAM_BOT_TOKEN!,
    chatId: process.env.TELEGRAM_CHAT_ID!,
  },
});

// ── Monitor one site ──────────────────────────────────────────────
uptimeTelegram.monitor('https://myapp.com');

console.log('✅ Monitoring started! You will be notified on Telegram.');
console.log('   Press Ctrl+C to stop.');
