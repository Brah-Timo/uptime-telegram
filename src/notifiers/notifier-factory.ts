/**
 * NotifierFactory — Creates the notifier pipeline
 *
 * Inspects the merged config and instantiates the correct set of notifiers.
 * Returns an array of INotifier objects — the monitor sends to all of them.
 *
 * Notifier creation rules:
 *  1. TelegramBotNotifier   — always created if telegram.token is present
 *  2. TelegramCallNotifier  — created only if call: true (and telegram.token present)
 *  3. SMSNotifier           — created only if sms is an object with credentials,
 *                             OR if sms: true AND global sms config present
 */

import { TelegramBotNotifier } from './telegram-bot';
import { TelegramCallNotifier } from './telegram-call';
import { SMSNotifier } from './sms-notifier';
import { logger } from '../utils/logger';
import type { INotifier, FullMonitorConfig, SMSConfig } from '../types';

export class NotifierFactory {
  /**
   * Create and return an array of configured notifiers.
   * Order matters: Telegram first (fastest), SMS last (fallback).
   */
  static create(config: FullMonitorConfig): INotifier[] {
    const notifiers: INotifier[] = [];

    // ── 1. Telegram Bot (primary — always enabled if token exists) ──
    if (config.telegram?.token) {
      try {
        notifiers.push(new TelegramBotNotifier(config));
        logger.debug('✅ Notifier: Telegram Bot enabled');
      } catch (err) {
        logger.error(`Failed to create TelegramBotNotifier: ${(err as Error).message}`);
      }
    } else {
      logger.warn('⚠️  telegram.token not set — Telegram Bot notifier disabled');
    }

    // ── 2. Telegram Call (voice alert — opt-in) ──────────────────
    if (config.call === true && config.telegram?.token) {
      try {
        notifiers.push(new TelegramCallNotifier(config));
        const hasKey = config.ttsApiKey ? '(with TTS)' : '(text fallback)';
        logger.debug(`✅ Notifier: Telegram Voice Alert enabled ${hasKey}`);
      } catch (err) {
        logger.error(`Failed to create TelegramCallNotifier: ${(err as Error).message}`);
      }
    }

    // ── 3. SMS via Twilio (fallback — opt-in) ───────────────────
    const smsConfig = config.sms;
    const hasSmsObject = typeof smsConfig === 'object' && smsConfig !== null;

    if (hasSmsObject && (smsConfig as SMSConfig).accountSid) {
      try {
        notifiers.push(new SMSNotifier(config));
        logger.debug('✅ Notifier: SMS (Twilio) enabled');
      } catch (err) {
        logger.error(`Failed to create SMSNotifier: ${(err as Error).message}`);
      }
    } else if (smsConfig === true) {
      logger.warn(
        '⚠️  sms: true set but no sms credentials provided. ' +
        'Pass sms: { accountSid, authToken, from, to } to enable SMS.',
      );
    }

    // ── Summary ─────────────────────────────────────────────────
    if (notifiers.length === 0) {
      logger.warn(
        '⚠️  No notifiers configured! Monitoring is running silently. ' +
        'Set telegram.token to receive alerts.',
      );
    } else {
      logger.info(
        `Notifiers ready: [${notifiers.map((n) => n.name).join(', ')}]`,
      );
    }

    return notifiers;
  }

  /**
   * Validate that the minimum notification config is present.
   * Throws if nothing is configured.
   */
  static validateNotificationConfig(config: FullMonitorConfig): void {
    const hasTelegram = Boolean(config.telegram?.token && config.telegram?.chatId);
    const hasSMS = typeof config.sms === 'object' && Boolean((config.sms as SMSConfig).accountSid);

    if (!hasTelegram && !hasSMS) {
      throw new Error(
        '[uptime-telegram] At least one notification channel must be configured. ' +
        'Set telegram: { token, chatId } to receive alerts.',
      );
    }
  }
}
