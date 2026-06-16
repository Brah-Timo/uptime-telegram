/**
 * CLI: start — Begin monitoring one or more sites
 *
 * Usage:
 *   uptime-telegram start --url myapp.com --token BOT_TOKEN --chat-id 123456
 *   uptime-telegram start --url myapp.com --call --sms --check 10s
 *
 * Reads from .env if flags are not provided.
 */

import { Command } from 'commander';
import chalk from 'chalk';
import { isValidUrl, isValidTelegramToken } from '../../src/config/validator';
import { buildConfigFromEnv, buildMonitorOptionsFromEnv } from '../../src/config/defaults';
import { logger } from '../../src/utils/logger';
import type { CheckResult, Incident } from '../../src/types';

export function startCommand(program: Command): void {
  program
    .command('start')
    .description('Start monitoring a website — keeps running until Ctrl+C')
    .requiredOption(
      '-u, --url <url>',
      'Website URL to monitor (e.g., myapp.com or https://myapp.com)',
    )
    .option(
      '-t, --token <token>',
      'Telegram Bot token (or set TELEGRAM_BOT_TOKEN env var)',
      process.env.TELEGRAM_BOT_TOKEN,
    )
    .option(
      '-c, --chat-id <chatId>',
      'Telegram Chat ID (or set TELEGRAM_CHAT_ID env var)',
      process.env.TELEGRAM_CHAT_ID,
    )
    .option(
      '--check <interval>',
      'Check interval: 10s | 30s | 1m | 5m (default: 60s)',
      '60s',
    )
    .option(
      '--call',
      'Enable Telegram voice alert on down (requires --tts-key or falls back to text)',
      false,
    )
    .option('--sms', 'Enable SMS fallback via Twilio (reads from .env)', false)
    .option('--timeout <ms>', 'HTTP request timeout in ms (default: 10000)', '10000')
    .option(
      '--failure-threshold <n>',
      'Consecutive failures before alert (default: 2)',
      '2',
    )
    .option(
      '--content <string>',
      'String that must exist in response body',
    )
    .option(
      '--tts-key <key>',
      'Google TTS API key for voice alerts (or set GOOGLE_TTS_API_KEY env var)',
      process.env.GOOGLE_TTS_API_KEY,
    )
    .option(
      '--dashboard',
      'Start web dashboard alongside monitoring',
      false,
    )
    .option(
      '--dashboard-port <port>',
      'Dashboard port (default: 3001)',
      '3001',
    )
    .action(async (opts) => {
      console.log();
      console.log(chalk.cyan.bold('  🔔 uptime-telegram'));
      console.log(chalk.dim('  ─────────────────────────────────────────'));

      // ── Validate URL ──────────────────────────────────────
      if (!isValidUrl(opts.url)) {
        console.error(chalk.red(`  ✗ Invalid URL: "${opts.url}"`));
        console.error(chalk.dim('    Expected format: myapp.com or https://myapp.com'));
        process.exit(1);
      }

      // ── Validate Telegram token ───────────────────────────
      const token  = opts.token;
      const chatId = opts.chatId;

      if (!token) {
        console.error(chalk.red('  ✗ Telegram Bot token is required'));
        console.error(chalk.dim('    Use --token YOUR_TOKEN or set TELEGRAM_BOT_TOKEN in .env'));
        process.exit(1);
      }

      if (!isValidTelegramToken(token)) {
        console.error(chalk.red('  ✗ Invalid Telegram token format'));
        console.error(chalk.dim('    Tokens look like: 7123456789:AABBccddEEFF...'));
        process.exit(1);
      }

      if (!chatId) {
        console.error(chalk.red('  ✗ Telegram Chat ID is required'));
        console.error(chalk.dim('    Use --chat-id YOUR_ID or set TELEGRAM_CHAT_ID in .env'));
        process.exit(1);
      }

      // ── Build config from env + flags ─────────────────────
      const envConfig = buildConfigFromEnv();
      const envMonitor = buildMonitorOptionsFromEnv();

      // ── Dynamic import of main module ─────────────────────
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const uptimeTelegram = require('../../src/index').default;

      uptimeTelegram.configure({
        ...envConfig,
        telegram: {
          token,
          chatId,
        },
        ...(opts.ttsKey ? { ttsApiKey: opts.ttsKey } : {}),
        ...(opts.dashboard ? {
          dashboard: {
            enabled: true,
            port:    parseInt(opts.dashboardPort, 10),
          },
        } : {}),
      });

      console.log(chalk.green('  ✓') + ` Telegram configured (Chat ID: ${chatId})`);

      if (opts.call) {
        console.log(
          chalk.green('  ✓') +
          ` Voice alerts: ${opts.ttsKey ? chalk.cyan('TTS enabled') : chalk.yellow('text fallback')}`,
        );
      }

      if (opts.sms) {
        console.log(chalk.green('  ✓') + ' SMS (Twilio) enabled');
      }

      // ── Start monitoring ──────────────────────────────────
      const normalizedUrl = opts.url.startsWith('http') ? opts.url : `https://${opts.url}`;

      console.log();
      console.log(
        chalk.white('  Monitoring:') + chalk.cyan(` ${normalizedUrl}`),
      );
      console.log(
        chalk.white('  Interval:  ') + chalk.cyan(` every ${opts.check}`),
      );
      console.log(
        chalk.white('  Threshold: ') + chalk.cyan(` alert after ${opts.failureThreshold} failures`),
      );
      console.log();
      console.log(chalk.dim('  Press Ctrl+C to stop'));
      console.log(chalk.dim('  ─────────────────────────────────────────'));
      console.log();

      const monitor = uptimeTelegram.monitor(normalizedUrl, {
        check:            opts.check,
        call:             opts.call,
        sms:              opts.sms,
        timeout:          parseInt(opts.timeout, 10),
        failureThreshold: parseInt(opts.failureThreshold, 10),
        ...(opts.content ? { expectedContent: opts.content } : {}),
        ...envMonitor,
      });

      // ── Live output ───────────────────────────────────────
      monitor.on('check', ({ result }: { url: string; result: CheckResult; stateChange: import('../../src/types').StateChange | null }) => {
        const icon     = result.state === 'up' ? chalk.green('✓') : chalk.red('✗');
        const latency  = chalk.yellow(`${result.latency}ms`);
        const status   = result.statusCode ? chalk.dim(`[${result.statusCode}]`) : '';
        const time     = new Date().toLocaleTimeString();
        const reason   = result.reason ? chalk.red(` — ${result.reason}`) : '';
        console.log(`  ${icon} ${chalk.dim(time)} ${latency} ${status}${reason}`);
      });

      monitor.on('down', ({ url, result }: { url: string; result: CheckResult; incident: Incident }) => {
        console.log();
        console.log(chalk.bgRed.white.bold('  🔴 SITE IS DOWN  '));
        console.log(`  URL: ${chalk.red(url)}`);
        console.log(`  Reason: ${chalk.red(result.reason ?? 'Unknown')}`);
        console.log(`  HTTP: ${result.statusCode ?? 'N/A'}`);
        console.log(`  Telegram alert sent! ✓`);
        console.log();
      });

      monitor.on('up', ({ url, downtimeDuration }: { url: string; result: CheckResult; downtimeDuration: number | null }) => {
        const duration = downtimeDuration
          ? ` (was down ${Math.round(downtimeDuration / 1000)}s)`
          : '';
        console.log();
        console.log(chalk.bgGreen.white.bold('  🟢 SITE RECOVERED  '));
        console.log(`  URL: ${chalk.green(url)}${chalk.dim(duration)}`);
        console.log(`  Telegram recovery alert sent! ✓`);
        console.log();
      });

      // ── Graceful shutdown ─────────────────────────────────
      const shutdown = () => {
        console.log();
        console.log(chalk.yellow('  ⏹ Stopping monitor...'));
        monitor.stop();
        console.log(chalk.dim('  Goodbye!'));
        console.log();
        process.exit(0);
      };

      process.on('SIGINT',  shutdown);
      process.on('SIGTERM', shutdown);

      // Keep process alive
      await new Promise<void>(() => { /* runs until SIGINT */ });
    });
}
