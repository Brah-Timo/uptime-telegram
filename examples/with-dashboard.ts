/**
 * examples/with-dashboard.ts
 *
 * Monitor multiple sites + open a live web dashboard.
 * Dashboard accessible at http://localhost:3001
 */

import * as dotenv from 'dotenv';
dotenv.config();

import uptimeTelegram from '../src/index';

uptimeTelegram.configure({
  telegram: {
    token:  process.env.TELEGRAM_BOT_TOKEN!,
    chatId: process.env.TELEGRAM_CHAT_ID!,
  },
  storage: { backend: 'file', filePath: './uptime-state.json' },
  dashboard: {
    enabled:  true,
    port:     3001,
    host:     '0.0.0.0',
    username: process.env.DASHBOARD_USERNAME ?? 'admin',
    password: process.env.DASHBOARD_PASSWORD ?? 'securepass123',
  },
  logging: { level: 'info' },
});

// Add some monitors
uptimeTelegram.monitor('https://myapp.com',         { check: '30s', call: true  });
uptimeTelegram.monitor('https://api.myapp.com',     { check: '30s'              });
uptimeTelegram.monitor('https://status.myapp.com',  { check: '1m'               });

console.log('🚀 Monitoring started!');
console.log('📊 Dashboard: http://localhost:3001');
console.log('   Login: admin / securepass123');

process.on('SIGINT', () => {
  uptimeTelegram.stopAll();
  process.exit(0);
});
