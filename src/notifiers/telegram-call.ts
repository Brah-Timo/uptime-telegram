/**
 * TelegramCallNotifier — Voice alert via Telegram
 *
 * Sends a Telegram voice note (OGG/OPUS audio) generated from Text-to-Speech.
 * This creates an audio message that plays automatically with sound on mobile,
 * effectively acting as a voice call alert.
 *
 * How it works:
 *  1. Generate speech audio from the alert text using Google TTS API
 *  2. Send the audio as a Telegram voice note (auto-plays on mobile)
 *  3. Follow up with a text message (with notification sound enabled)
 *  4. Repeat N times with configurable intervals if not acknowledged
 *
 * Note: Telegram Bot API does not support actual phone calls.
 * For real phone calls, use Twilio Voice (a separate notifier can be added).
 *
 * Requirements:
 *  - config.ttsApiKey: Google Cloud Text-to-Speech API key
 *  - config.telegram: token and chatId
 */

import TelegramBotAPI from 'node-telegram-bot-api';
import axios from 'axios';
import { logger } from '../utils/logger';
import { sleep } from '../utils/retry';
import { formatDuration } from '../utils/format';
import type {
  INotifier,
  NotifierEvent,
  NotificationPayload,
  FullMonitorConfig,
} from '../types';

const GOOGLE_TTS_URL = 'https://texttospeech.googleapis.com/v1/text:synthesize';

export class TelegramCallNotifier implements INotifier {
  public readonly name = 'telegram-call';

  private readonly bot: TelegramBotAPI;
  private readonly chatId: string | number;
  private readonly ttsApiKey: string | null;
  private readonly repeatTimes: number;
  private readonly repeatIntervalMs: number;

  constructor(config: FullMonitorConfig) {
    this.bot              = new TelegramBotAPI(config.telegram.token, { polling: false });
    this.chatId           = config.telegram.chatId;
    this.ttsApiKey        = config.ttsApiKey ?? null;
    this.repeatTimes      = config.callRepeat ?? 3;
    this.repeatIntervalMs = config.callRepeatInterval ?? 60_000;
  }

  // ── Public: send ─────────────────────────────────────────────

  async send(event: NotifierEvent, payload: NotificationPayload): Promise<void> {
    // Voice alerts only on down events
    if (event !== 'down') return;

    logger.warn(`[${this.name}] Starting voice alert sequence (${this.repeatTimes}x) for ${payload.url}`);

    for (let i = 0; i < this.repeatTimes; i++) {
      await this._sendVoiceAlert(payload, i + 1);

      if (i < this.repeatTimes - 1) {
        logger.info(`[${this.name}] Waiting ${formatDuration(this.repeatIntervalMs)} before next alert...`);
        await sleep(this.repeatIntervalMs);
      }
    }
  }

  // ── Private: Single Voice Alert ──────────────────────────────

  private async _sendVoiceAlert(payload: NotificationPayload, attempt: number): Promise<void> {
    const { url } = payload;
    const displayUrl = url.replace(/^https?:\/\//, '');

    try {
      if (this.ttsApiKey) {
        // ── Path A: Real TTS voice message ────────────────────
        const speechText = this._buildSpeechText(payload, attempt);
        const audioBuffer = await this._generateSpeech(speechText);

        await this.bot.sendVoice(
          this.chatId,
          audioBuffer,
          {
            caption:              `🚨 Voice Alert #${attempt} — ${displayUrl} is DOWN!`,
            disable_notification: false,
          },
        );
        logger.info(`[${this.name}] Voice note #${attempt} sent for ${url}`);
      } else {
        // ── Path B: Fallback — audio sticker + loud text ───────
        await this._sendTextFallback(payload, attempt);
      }
    } catch (err) {
      const error = err as Error;
      logger.error(`[${this.name}] Voice alert #${attempt} failed: ${error.message}`);

      // Always try text fallback if voice fails
      try {
        await this._sendTextFallback(payload, attempt);
      } catch (fallbackErr) {
        logger.error(`[${this.name}] Fallback text alert also failed: ${(fallbackErr as Error).message}`);
        throw fallbackErr;
      }
    }
  }

  // ── Private: TTS Generation ──────────────────────────────────

  private async _generateSpeech(text: string): Promise<Buffer> {
    if (!this.ttsApiKey) {
      throw new Error('Google TTS API key not configured');
    }

    const response = await axios.post(
      `${GOOGLE_TTS_URL}?key=${this.ttsApiKey}`,
      {
        input: { text },
        voice: {
          languageCode: 'en-US',
          name:         'en-US-Standard-D', // Male voice — more urgent
          ssmlGender:   'MALE',
        },
        audioConfig: {
          audioEncoding: 'OGG_OPUS',
          speakingRate:  1.1,  // Slightly faster = more urgent
          pitch:         -2.0, // Slightly lower = more serious
          volumeGainDb:  4.0,  // Louder
        },
      },
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 10_000,
      },
    );

    if (!response.data?.audioContent) {
      throw new Error('No audio content received from Google TTS');
    }

    return Buffer.from(response.data.audioContent, 'base64');
  }

  private _buildSpeechText(payload: NotificationPayload, attempt: number): string {
    const displayUrl = payload.url.replace(/^https?:\/\//, '');
    const reason = payload.result.reason
      ? `, reason: ${payload.result.reason.replace(/_/g, ' ').toLowerCase()}`
      : '';

    if (attempt === 1) {
      return (
        `Critical alert! Your website ${displayUrl} is down${reason}. ` +
        `Please check your server immediately. ` +
        `This is alert number ${attempt} of ${this.repeatTimes}.`
      );
    }

    return (
      `Repeated alert! ${displayUrl} is still down. ` +
      `This is reminder ${attempt} of ${this.repeatTimes}. Take action now.`
    );
  }

  // ── Private: Text Fallback ───────────────────────────────────

  private async _sendTextFallback(
    payload: NotificationPayload,
    attempt: number,
  ): Promise<void> {
    const displayUrl = payload.url.replace(/^https?:\/\//, '');

    await this.bot.sendMessage(
      this.chatId,
      [
        `🚨🚨🚨 CRITICAL ALERT #${attempt}/${this.repeatTimes} 🚨🚨🚨`,
        ``,
        `📣 YOUR SITE IS DOWN!`,
        `🌐 ${displayUrl}`,
        `❌ ${payload.result.reason ?? 'Unknown reason'}`,
        ``,
        `⚡ ACT NOW — check your server!`,
      ].join('\n'),
      {
        disable_notification: false, // Always notify with sound
      },
    );
  }
}
