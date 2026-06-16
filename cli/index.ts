#!/usr/bin/env node
/**
 * uptime-telegram CLI
 *
 * Usage:
 *   uptime-telegram start --url myapp.com --token BOT_TOKEN --chat-id CHAT_ID
 *   uptime-telegram status
 *   uptime-telegram add https://api.myapp.com
 *   uptime-telegram remove https://api.myapp.com
 *   uptime-telegram dashboard --port 3001
 *
 * Environment variables (alternative to flags):
 *   TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID
 */

import * as dotenv from 'dotenv';
dotenv.config();

import { program } from 'commander';
import chalk from 'chalk';
import { startCommand }   from './commands/start';
import { statusCommand }  from './commands/status';
import { addCommand }     from './commands/add';
import { removeCommand }  from './commands/remove';

// ─────────────────────────────────────────────────────────────────
// Version & Description
// ─────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-var-requires
const pkg = require('../package.json') as { version: string; description: string };

// ─────────────────────────────────────────────────────────────────
// Global Program Config
// ─────────────────────────────────────────────────────────────────

program
  .name('uptime-telegram')
  .description(
    chalk.cyan('🔔 uptime-telegram') + ' — ' +
    'Real-time uptime monitoring with Telegram voice alerts\n' +
    chalk.dim('Your site goes down → Telegram wakes you up. Instantly.'),
  )
  .version(pkg.version, '-v, --version', 'Show version number')
  .helpOption('-h, --help', 'Show help')
  .addHelpText('afterAll', `
${chalk.dim('Examples:')}
  ${chalk.cyan('$ uptime-telegram start')} ${chalk.yellow('--url myapp.com --token 123:ABC --chat-id 9876')}
  ${chalk.cyan('$ uptime-telegram start')} ${chalk.yellow('--url myapp.com --call --check 10s')}  ${chalk.dim('(uses .env)')}
  ${chalk.cyan('$ uptime-telegram status')}
  ${chalk.cyan('$ uptime-telegram add')} ${chalk.yellow('https://api.myapp.com')}
  ${chalk.cyan('$ uptime-telegram dashboard')} ${chalk.yellow('--port 3001')}

${chalk.dim('Environment variables:')}
  TELEGRAM_BOT_TOKEN   Bot token from @BotFather
  TELEGRAM_CHAT_ID     Your Telegram chat ID
  TWILIO_ACCOUNT_SID   Twilio Account SID (for SMS)
  TWILIO_AUTH_TOKEN    Twilio Auth Token
  TWILIO_FROM_NUMBER   Twilio phone number
  ALERT_SMS_TO         Recipient phone number

${chalk.dim('Documentation:')} ${chalk.underline('https://uptime-telegram.dev/docs')}
  `);

// ─────────────────────────────────────────────────────────────────
// Subcommands
// ─────────────────────────────────────────────────────────────────

startCommand(program);
statusCommand(program);
addCommand(program);
removeCommand(program);

// ─────────────────────────────────────────────────────────────────
// Parse & Execute
// ─────────────────────────────────────────────────────────────────

// Show help if no command given
if (process.argv.length < 3) {
  program.help();
}

program.parse(process.argv);
