/**
 * SMSNotifier — SMS alerts via Twilio
 *
 * Sends SMS text messages using the Twilio REST API.
 * Acts as a reliable fallback channel when Telegram might be unavailable.
 *
 * Features:
 *  - Down alerts with reason and status code
 *  - Recovery alerts with downtime duration
 *  - Multi-recipient support (to: string | string[])
 *  - SMS character limit enforcement (160 chars standard, 1600 with concatenation)
 *  - Custom message templates
 */

import Twilio from 'twilio';
import { formatDuration } from '../utils/format';
import { logger } from '../utils/logger';
import type {
  INotifier,
  NotifierEvent,
  NotificationPayload,
  FullMonitorConfig,
  SMSConfig,
} from '../types';

const SMS_MAX_LENGTH = 160;

export class SMSNotifier implements INotifier {
  public readonly name = 'sms';

  private readonly client: Twilio.Twilio;
  private readonly from: string;
  private readonly recipients: string[];
  private readonly template?: string;

  constructor(config: FullMonitorConfig) {
    const smsConfig = config.sms as SMSConfig;

    if (!smsConfig || typeof smsConfig !== 'object') {
      throw new Error('[SMSNotifier] sms config object is required');
    }

    this.client     = Twilio(smsConfig.accountSid, smsConfig.authToken);
    this.from       = smsConfig.from;
    this.recipients = Array.isArray(smsConfig.to)
      ? smsConfig.to
      : [smsConfig.to];
    this.template   = smsConfig.template;
  }

  // ── Public: send ─────────────────────────────────────────────

  async send(event: NotifierEvent, payload: NotificationPayload): Promise<void> {
    if (event === 'check') return;

    const body = this._buildSMS(event, payload);

    // Send to all recipients in parallel
    const results = await Promise.allSettled(
      this.recipients.map((to) => this._sendToRecipient(to, body)),
    );

    const failed = results.filter((r) => r.status === 'rejected');
    if (failed.length > 0) {
      failed.forEach((r) => {
        if (r.status === 'rejected') {
          logger.error(`[${this.name}] Failed: ${(r.reason as Error).message}`);
        }
      });
    }

    const sent = results.filter((r) => r.status === 'fulfilled').length;
    logger.info(`[${this.name}] ${event} SMS sent to ${sent}/${this.recipients.length} recipients`);
  }

  // ── Private: SMS Builder ─────────────────────────────────────

  private _buildSMS(event: NotifierEvent, payload: NotificationPayload): string {
    const { url, result, stateChange } = payload;
    const displayUrl = url.replace(/^https?:\/\//, '');
    const time = new Date().toISOString();

    if (this.template) {
      return this.template
        .replace('{url}', displayUrl)
        .replace('{event}', event.toUpperCase())
        .replace('{reason}', result.reason ?? 'unknown')
        .replace('{status}', result.statusCode?.toString() ?? 'N/A')
        .replace('{time}', time)
        .slice(0, SMS_MAX_LENGTH);
    }

    if (event === 'down') {
      const reason = result.reason ?? 'UNKNOWN';
      const code   = result.statusCode ? ` [${result.statusCode}]` : '';
      const text   = `ALERT: ${displayUrl} is DOWN${code} - ${reason} - ${time}`;
      return text.slice(0, SMS_MAX_LENGTH);
    }

    if (event === 'recovery') {
      const downtime = stateChange?.downtimeDuration
        ? formatDuration(stateChange.downtimeDuration)
        : '?';
      const text = `RECOVERED: ${displayUrl} is back online (was down ${downtime}) - ${time}`;
      return text.slice(0, SMS_MAX_LENGTH);
    }

    return `uptime-telegram: ${event.toUpperCase()} for ${displayUrl} at ${time}`.slice(0, SMS_MAX_LENGTH);
  }

  // ── Private: Send to single recipient ────────────────────────

  private async _sendToRecipient(to: string, body: string): Promise<void> {
    try {
      const message = await this.client.messages.create({
        body,
        from: this.from,
        to,
      });

      logger.debug(`[${this.name}] SMS sent to ${to}, SID: ${message.sid}`);
    } catch (err) {
      const error = err as Error;
      logger.error(`[${this.name}] Failed to send to ${to}: ${error.message}`);
      throw error;
    }
  }
}
