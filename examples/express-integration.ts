/**
 * examples/express-integration.ts
 *
 * Embed uptime-telegram into an existing Express.js application.
 * Monitoring runs in the background alongside your app.
 */

import * as dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import uptimeTelegram from '../src/index';

// ── Configure uptime-telegram ─────────────────────────────────────
uptimeTelegram.configure({
  telegram: {
    token:  process.env.TELEGRAM_BOT_TOKEN!,
    chatId: process.env.TELEGRAM_CHAT_ID!,
  },
});

// Start monitoring your own endpoints
uptimeTelegram.monitor('https://myapp.com/health', {
  check:           '30s',
  expectedContent: '"status":"ok"',
});

// ── Express app ────────────────────────────────────────────────────
const app = express();
app.use(express.json());

// Your existing routes...
app.get('/', (_req, res) => {
  res.json({ message: 'My App is running!' });
});

// Add a status endpoint that returns uptime-telegram data
app.get('/internal/uptime-status', (_req, res) => {
  const status = uptimeTelegram.status();
  res.json({
    monitorCount: uptimeTelegram.monitorCount,
    urls:         uptimeTelegram.urls,
    monitors:     status,
  });
});

// Add an endpoint to manually add/remove monitors
app.post('/internal/monitor', (req, res) => {
  const { url, check = '60s' } = req.body as { url: string; check?: string };
  if (!url) return res.status(400).json({ error: 'url is required' });

  const monitor = uptimeTelegram.monitor(url, { check });
  monitor.on('down', ({ url: u }) => console.log(`Monitor added via API: ${u} is down`));

  return res.json({ success: true, url, monitorCount: uptimeTelegram.monitorCount });
});

app.delete('/internal/monitor', (req, res) => {
  const { url } = req.query as { url: string };
  if (!url) return res.status(400).json({ error: 'url is required' });

  uptimeTelegram.stop(url);
  return res.json({ success: true, url, monitorCount: uptimeTelegram.monitorCount });
});

// ── Start server ──────────────────────────────────────────────────
const PORT = parseInt(process.env.PORT ?? '3000', 10);
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📊 Uptime status: http://localhost:${PORT}/internal/uptime-status`);
});

// ── Graceful shutdown ─────────────────────────────────────────────
process.on('SIGTERM', () => {
  console.log('Graceful shutdown...');
  uptimeTelegram.stopAll();
  process.exit(0);
});
