/**
 * CLI: remove — Stop monitoring a specific URL
 *
 * Usage:
 *   uptime-telegram remove https://api.myapp.com
 *   uptime-telegram remove --all
 */

import { Command } from 'commander';
import chalk from 'chalk';

export function removeCommand(program: Command): void {
  program
    .command('remove [url]')
    .description('Stop monitoring a URL (or all URLs with --all)')
    .option('--all', 'Stop all monitors', false)
    .action((url: string | undefined, opts) => {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const uptimeTelegram = require('../../src/index').default;

      // ── Stop all ──────────────────────────────────────────
      if (opts.all) {
        const count = uptimeTelegram.monitorCount as number;
        if (count === 0) {
          console.log(chalk.yellow('No monitors are running.'));
          return;
        }

        uptimeTelegram.stopAll();
        console.log();
        console.log(chalk.green('✓') + ` Stopped ${count} monitor(s).`);
        console.log();
        return;
      }

      // ── Stop specific URL ─────────────────────────────────
      if (!url) {
        console.error(chalk.red('✗ URL is required.'));
        console.error(chalk.dim('  Usage: uptime-telegram remove <url>'));
        console.error(chalk.dim('         uptime-telegram remove --all'));
        process.exit(1);
      }

      const normalizedUrl = url.startsWith('http') ? url : `https://${url}`;
      const urls = uptimeTelegram.urls as string[];

      if (!urls.includes(normalizedUrl)) {
        console.error(chalk.red(`✗ No monitor found for: ${normalizedUrl}`));
        if (urls.length > 0) {
          console.log(chalk.dim('  Currently monitored:'));
          urls.forEach((u) => console.log(chalk.dim(`    • ${u}`)));
        }
        process.exit(1);
      }

      uptimeTelegram.stop(normalizedUrl);

      console.log();
      console.log(chalk.green('✓') + ` Stopped monitoring: ${chalk.cyan(normalizedUrl)}`);
      const remaining = uptimeTelegram.monitorCount as number;
      console.log(chalk.dim(`  ${remaining} monitor(s) still running`));
      console.log();
    });
}
