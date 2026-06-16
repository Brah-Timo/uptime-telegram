/**
 * schema.ts — Joi validation schemas for all config structures
 */

import Joi from 'joi';

// ─────────────────────────────────────────────────────────────────
// TELEGRAM SCHEMA
// ─────────────────────────────────────────────────────────────────

export const telegramSchema = Joi.object({
  token: Joi.string()
    .required()
    .pattern(/^\d+:[A-Za-z0-9_-]{35,}$/)
    .messages({
      'string.pattern.base': 'telegram.token must be a valid Telegram Bot token (format: 123456:ABC...)',
      'any.required':        'telegram.token is required — get it from @BotFather',
    }),

  chatId: Joi.alternatives()
    .try(Joi.string(), Joi.number())
    .required()
    .messages({
      'any.required': 'telegram.chatId is required — use your numeric Telegram chat/user ID',
    }),

  downTemplate:     Joi.string().optional(),
  recoveryTemplate: Joi.string().optional(),
  silent:           Joi.boolean().default(false),
}).required();

// ─────────────────────────────────────────────────────────────────
// SMS SCHEMA
// ─────────────────────────────────────────────────────────────────

export const smsSchema = Joi.object({
  accountSid: Joi.string()
    .required()
    .pattern(/^AC[a-f0-9]{32}$/)
    .messages({
      'string.pattern.base': 'sms.accountSid must be a valid Twilio Account SID (starts with AC)',
    }),

  authToken: Joi.string().required().min(32),

  from: Joi.string()
    .required()
    .pattern(/^\+[1-9]\d{7,14}$/)
    .messages({
      'string.pattern.base': 'sms.from must be a valid E.164 phone number (e.g., +15551234567)',
    }),

  to: Joi.alternatives()
    .try(
      Joi.string().pattern(/^\+[1-9]\d{7,14}$/),
      Joi.array().items(Joi.string().pattern(/^\+[1-9]\d{7,14}$/)).min(1),
    )
    .required()
    .messages({
      'alternatives.match': 'sms.to must be a valid phone number or array of phone numbers',
    }),

  template: Joi.string()
    .max(160)
    .optional()
    .messages({
      'string.max': 'sms.template must be 160 characters or less',
    }),
});

// ─────────────────────────────────────────────────────────────────
// STORAGE SCHEMA
// ─────────────────────────────────────────────────────────────────

export const storageSchema = Joi.object({
  backend: Joi.string()
    .valid('memory', 'file', 'redis')
    .default('memory'),

  filePath: Joi.string().optional(),
  redisUrl: Joi.string().uri().optional(),
  redisPrefix: Joi.string().optional(),
}).default({ backend: 'memory' });

// ─────────────────────────────────────────────────────────────────
// LOGGING SCHEMA
// ─────────────────────────────────────────────────────────────────

export const loggingSchema = Joi.object({
  level: Joi.string()
    .valid('error', 'warn', 'info', 'debug', 'verbose')
    .default('info'),

  toFile:   Joi.boolean().default(false),
  filePath: Joi.string().optional(),
  maxSize:  Joi.string().optional(),
  maxFiles: Joi.number().integer().min(1).optional(),
  silent:   Joi.boolean().default(false),
}).default({ level: 'info' });

// ─────────────────────────────────────────────────────────────────
// DASHBOARD SCHEMA
// ─────────────────────────────────────────────────────────────────

export const dashboardSchema = Joi.object({
  enabled:  Joi.boolean().default(false),
  port:     Joi.number().integer().min(1024).max(65535).default(3001),
  host:     Joi.string().default('0.0.0.0'),
  username: Joi.string().optional(),
  password: Joi.string().min(8).optional(),
  cors:     Joi.array().items(Joi.string()).optional(),
}).default({ enabled: false });

// ─────────────────────────────────────────────────────────────────
// GLOBAL CONFIG SCHEMA
// ─────────────────────────────────────────────────────────────────

export const globalConfigSchema = Joi.object({
  telegram:           telegramSchema,
  sms:                Joi.alternatives().try(Joi.boolean().valid(false), smsSchema).default(false),
  ttsApiKey:          Joi.string().optional(),
  callRepeat:         Joi.number().integer().min(1).max(10).default(3),
  callRepeatInterval: Joi.number().min(10_000).default(60_000),
  storage:            storageSchema,
  logging:            loggingSchema,
  dashboard:          dashboardSchema,
});

// ─────────────────────────────────────────────────────────────────
// MONITOR OPTIONS SCHEMA
// ─────────────────────────────────────────────────────────────────

const INTERVAL_REGEX = /^\d+(ms|s|m|h)$/;

export const monitorOptionsSchema = Joi.object({
  url: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .required()
    .messages({
      'string.uri':     'url must be a valid HTTP/HTTPS URL',
      'any.required':   'url is required',
    }),

  check: Joi.alternatives()
    .try(
      Joi.string().pattern(INTERVAL_REGEX).messages({
        'string.pattern.base': 'check interval must be like "10s", "1m", "5m", "1h"',
      }),
      Joi.number().min(10_000).messages({
        'number.min': 'check interval must be at least 10000ms (10 seconds)',
      }),
    )
    .default('60s'),

  call:    Joi.boolean().default(false),
  sms:     Joi.alternatives().try(Joi.boolean(), smsSchema).default(false),
  timeout: Joi.number().min(1_000).max(30_000).default(10_000),

  failureThreshold: Joi.number()
    .integer()
    .min(1)
    .max(20)
    .default(2)
    .messages({
      'number.min': 'failureThreshold must be at least 1',
      'number.max': 'failureThreshold seems too high (max 20)',
    }),

  recoveryThreshold: Joi.number().integer().min(1).max(10).default(1),

  expectedStatus: Joi.array()
    .items(Joi.number().integer().min(100).max(599))
    .min(1)
    .default([200, 201, 204, 301, 302, 307, 308]),

  expectedContent: Joi.string().allow(null, '').default(null),

  followRedirects: Joi.boolean().default(true),

  headers: Joi.object()
    .pattern(Joi.string(), Joi.string())
    .default({}),

  method: Joi.string().valid('GET', 'HEAD', 'POST').default('GET'),

  auth: Joi.object({
    username: Joi.string().required(),
    password: Joi.string().required(),
  }).optional(),

  body: Joi.string().optional(),
});
