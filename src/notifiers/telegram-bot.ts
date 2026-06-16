/**
 * TelegramBotNotifier — Telegram message notification
 *
 * Sends rich formatted MarkdownV2 messages to a Telegram chat/group/channel.
 *
 * Down alert includes:
 *   - Status icon + bold header
 *   - URL, failure reason, HTTP status code
 *   - Latency at time of failure
 *   - Timestamp (with timezone)
 *   - Inline keyboard: Open Site | View Incident
 *
 * Recovery alert includes:
 *   - Downtime duration
 *   - Recovery latency
 *   - Timestamp
 */

import TelegramBotAPI from 'node-telegram-bot-api';
import { escapeTelegramMarkdown, formatDuration, formatDate } from '../utils/format';
import { logger } from '../utils/logger';
import type {
  INotifier,
  NotifierEvent,
  NotificationPayload,
  FullMonitorConfig,
} from '../types';

export class TelegramBotNotifier implements INotifier {
  public readonly name = 'telegram-bot';

  private readonly bot: TelegramBotAPI;
  private readonly chatId: string | number;
  private readonly silent: boolean;

  constructor(config: FullMonitorConfig) {
    const { token, chatId, silent = false } = config.telegram;

    this.bot    = new TelegramBotAPI(token, { polling: false });
    this.chatId = chatId;
    this.silent = silent;
  }

  // ── Public: send ─────────────────────────────────────────────

  async send(event: NotifierEvent, payload: NotificationPayload): Promise<void> {
    if (event === 'check') return; // Telegram bot doesn't notify on every check

    const text    = this._buildMessage(event, payload);
    const options = this._buildOptions(event, payload);

    try {
      await this.bot.sendMessage(this.chatId, text, options);
      logger.info(`[${this.name}] ${event} alert sent for ${payload.url}`);
    } catch (err) {
      const error = err as Error;
      logger.error(`[${this.name}] Failed to send ${event} alert: ${error.message}`);
      throw error;
    }
  }

  // ── Private: Message Builder ─────────────────────────────────

  private _buildMessage(event: NotifierEvent, payload: NotificationPayload): string {
    const { url, result, stateChange } = payload;
    const displayUrl = url.replace(/^https?:\/\//, '');
    const time = formatDate(new Date(), 'UTC', 'en-US');

    if (event === 'down') {
      const reason = result.reason ?? 'Unknown';
      const statusCode = result.statusCode ? `${result.statusCode}` : 'N/A';

      return [
        `🔴 *SITE IS DOWN\\!*`,
        ``,
        `🌐 *Site:* \`${escapeTelegramMarkdown(displayUrl)}\``,
        `❌ *Reason:* ${escapeTelegramMarkdown(reason)}`,
        `📊 *HTTP Status:* ${escapeTelegramMarkdown(statusCode)}`,
        `⚡ *Latency:* ${escapeTelegramMarkdown(result.latency + 'ms')}`,
        `🕐 *Time:* ${escapeTelegramMarkdown(time)}`,
        ``,
        `⚠️ _Take action immediately\\!_`,
      ].join('\n');
    }

    if (event === 'recovery') {
      const downtime = stateChange?.downtimeDuration
        ? formatDuration(stateChange.downtimeDuration)
        : 'unknown';

      return [
        `🟢 *SITE IS BACK ONLINE\\!*`,
        ``,
        `🌐 *Site:* \`${escapeTelegramMarkdown(displayUrl)}\``,
        `⏱️ *Downtime:* ${escapeTelegramMarkdown(downtime)}`,
        `⚡ *Latency:* ${escapeTelegramMarkdown(result.latency + 'ms')}`,
        `🕐 *Time:* ${escapeTelegramMarkdown(time)}`,
        ``,
        `✅ _All systems operational_`,
      ].join('\n');
    }

    return `📊 uptime\\-telegram: ${escapeTelegramMarkdown(event)} for ${escapeTelegramMarkdown(displayUrl)}`;
  }

  // ── Private: Message Options ─────────────────────────────────

  private _buildOptions(
    event: NotifierEvent,
    payload: NotificationPayload,
  ): TelegramBotAPI.SendMessageOptions {
    const opts: TelegramBotAPI.SendMessageOptions = {
      parse_mode:                'MarkdownV2',
      disable_web_page_preview:  true,
      disable_notification:      this.silent,
    };

    // Add inline keyboard for down alerts
    if (event === 'down') {
      opts.reply_markup = {
        inline_keyboard: [[
          {
            text: '🔗 Open Site',
            url:  payload.url,
          },
          {
            text:          '📊 Incident Info',
            callback_data: `incident_${payload.incident?.id ?? Date.now()}`,
          },
        ]],
      };
    }

    return opts;
  }
}
