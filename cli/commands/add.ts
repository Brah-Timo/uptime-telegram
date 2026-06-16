/**
 * CLI: add — Add a new site to monitoring (when a process is already running)
 *
 * Usage:
 *   uptime-telegram add https://api.myapp.com
 *   uptime-telegram add https://api.myapp.com --check 30s --call
 *
 * Note: This adds a monitor to the current singleton instance.
 * Useful when called programmatically or from a running process.
 */

import { Command } from 'commander';
import chalk from 'chalk';
import { isValidUrl } from '../../src/config/validator';

export function addCommand(program: Command): void {
  program
    .command('add <url>')
    .description('Add a URL to the monitoring list')
    .option('--check <interval>', 'Check interval (default: 60s)', '60s')
    .option('--call', 'Enable voice call alerts', false)
    .option('--sms', 'Enable SMS alerts', false)
    .option('--timeout <ms>', 'Request timeout in ms', '10000')
    .option(
      '--failure-threshold <n>',
      'Failures before alert',
      '2',
    )
    .option('--content <string>', 'Required response body content')
    .option('--header <header>', 'Custom header in format "Name: Value" (repeatable)', collectHeaders, {})
    .action((url: string, opts) => {
      // ── Validate URL ────────────────────────────────────────
      if (!isValidUrl(url)) {
        console.error(chalk.red(`✗ Invalid URL: "${url}"`));
        console.error(chalk.dim('  Expected: myapp.com or https://myapp.com'));
        process.exit(1);
      }

      // ── Check if uptime-telegram is initialized ─────────────
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const uptimeTelegram = require('../../src/index').default;

      if (uptimeTelegram.monitorCount === 0) {
        console.error(chalk.yellow('⚠  No monitors running yet.'));
        console.error(chalk.dim('   Use `uptime-telegram start` to configure and start monitoring.'));
        process.exit(1);
      }

      const normalizedUrl = url.startsWith('http') ? url : `https://${url}`;

      try {
        uptimeTelegram.monitor(normalizedUrl, {
          check:             opts.check,
          call:              opts.call,
          sms:               opts.sms,
          timeout:           parseInt(opts.timeout, 10),
          failureThreshold:  parseInt(opts.failureThreshold, 10),
          expectedContent:   opts.content,
          headers:           opts.header as Record<string, string>,
        });

        console.log();
        console.log(chalk.green('✓') + ` Now monitoring: ${chalk.cyan(normalizedUrl)}`);
        console.log(chalk.dim(`  Interval: ${opts.check}`));
        if (opts.call)    console.log(chalk.dim('  Voice alerts: enabled'));
        if (opts.sms)     console.log(chalk.dim('  SMS alerts: enabled'));
        console.log();
        console.log(chalk.dim(`  Total monitors: ${uptimeTelegram.monitorCount}`));
        console.log();
      } catch (err) {
        console.error(chalk.red(`✗ Failed to add monitor: ${(err as Error).message}`));
        process.exit(1);
      }
    });
}

function collectHeaders(
  value: string,
  previous: Record<string, string>,
): Record<string, string> {
  const separatorIdx = value.indexOf(':');
  if (separatorIdx < 0) {
    console.error(chalk.yellow(`⚠  Invalid header format: "${value}". Expected "Name: Value"`));
    return previous;
  }
  const name = value.slice(0, separatorIdx).trim();
  const val  = value.slice(separatorIdx + 1).trim();
  return { ...previous, [name]: val };
}
