/**
 * CLI: status — Display current status of all monitors
 *
 * Usage:
 *   uptime-telegram status
 *   uptime-telegram status --json
 *   uptime-telegram status --url myapp.com
 */

import { Command } from 'commander';
import chalk from 'chalk';
import { formatDuration } from '../../src/utils/format';

export function statusCommand(program: Command): void {
  program
    .command('status')
    .description('Show current status of all monitored sites')
    .option('--json', 'Output as JSON', false)
    .option('-u, --url <url>', 'Show status for a specific URL only')
    .action(async (opts) => {
      // Dynamic import to avoid circular deps
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const uptimeTelegram = require('../../src/index').default;
      const allStatus = uptimeTelegram.status() as Record<string, {
        url: string;
        state: string;
        uptime: string;
        avgLatency: number;
        totalChecks: number;
        incidents: Array<{ duration: number | null; endedAt: Date | null }>;
        lastCheck: { latency: number; statusCode: number | null; checkedAt: string } | null;
        startedAt: Date | null;
        isRunning: boolean;
      }>;

      // ── JSON output ───────────────────────────────────────
      if (opts.json) {
        const output = opts.url
          ? allStatus[opts.url] ?? null
          : allStatus;
        process.stdout.write(JSON.stringify(output, null, 2) + '\n');
        return;
      }

      // ── Human-readable output ──────────────────────────────
      const entries = Object.entries(allStatus).filter(
        ([url]) => !opts.url || url === opts.url,
      );

      if (entries.length === 0) {
        console.log();
        console.log(chalk.yellow('  No monitors running.'));
        console.log(chalk.dim('  Start monitoring with: uptime-telegram start --url myapp.com'));
        console.log();
        return;
      }

      console.log();
      console.log(chalk.cyan.bold('  uptime-telegram — Monitor Status'));
      console.log(chalk.dim('  ─────────────────────────────────────────────────────'));

      entries.forEach(([url, mon]) => {
        const isDown    = mon.state === 'down';
        const isUnknown = mon.state === 'unknown';

        const stateIcon  = isDown ? chalk.red('●') : isUnknown ? chalk.gray('●') : chalk.green('●');
        const stateText  = isDown
          ? chalk.red.bold('DOWN')
          : isUnknown
            ? chalk.gray('UNKNOWN')
            : chalk.green.bold('UP');

        const uptime   = parseFloat(mon.uptime);
        const uptimeColor = uptime >= 99.9
          ? chalk.green
          : uptime >= 95
            ? chalk.yellow
            : chalk.red;

        const totalDowntime = mon.incidents.reduce(
          (sum, i) => sum + (i.duration ?? 0),
          0,
        );

        const openIncidents = mon.incidents.filter((i) => !i.endedAt).length;

        console.log();
        console.log(`  ${stateIcon}  ${chalk.white.bold(url)} ${stateText}`);
        console.log(chalk.dim('     ──────────────────────────────────────────'));
        console.log(`  ${chalk.dim('Uptime:')}       ${uptimeColor(mon.uptime + '%')}`);
        console.log(`  ${chalk.dim('Latency:')}      ${chalk.yellow(mon.avgLatency + 'ms')} avg`);
        console.log(`  ${chalk.dim('Checks:')}       ${chalk.white(mon.totalChecks.toString())}`);
        console.log(`  ${chalk.dim('Incidents:')}    ${chalk.white(mon.incidents.length.toString())} total, ${
          openIncidents > 0
            ? chalk.red(openIncidents + ' open')
            : chalk.green('0 open')
        }`);

        if (totalDowntime > 0) {
          console.log(`  ${chalk.dim('Downtime:')}     ${chalk.red(formatDuration(totalDowntime))}`);
        }

        if (mon.lastCheck) {
          const lastCheckTime = new Date(mon.lastCheck.checkedAt).toLocaleTimeString();
          console.log(`  ${chalk.dim('Last check:')}   ${chalk.dim(lastCheckTime)} — ${chalk.yellow(mon.lastCheck.latency + 'ms')}`);
        }

        if (mon.startedAt) {
          console.log(`  ${chalk.dim('Running since:')} ${chalk.dim(new Date(mon.startedAt).toLocaleString())}`);
        }
      });

      console.log();
      console.log(chalk.dim(`  ${entries.length} monitor(s) shown · ${new Date().toLocaleTimeString()}`));
      console.log();
    });
}
