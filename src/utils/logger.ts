/**
 * Logger — Winston-based structured logger
 *
 * Features:
 *  - Colored console output with emojis
 *  - Optional file rotation (daily)
 *  - Configurable log level
 *  - Timestamps in all outputs
 *  - Silent mode for tests
 */

import winston from 'winston';
import path from 'path';

const { combine, timestamp, printf, colorize, errors } = winston.format;

// ─────────────────────────────────────────────────────────────────
// Custom formatter
// ─────────────────────────────────────────────────────────────────

const LEVEL_ICONS: Record<string, string> = {
  error:   '💥',
  warn:    '⚠️ ',
  info:    'ℹ️ ',
  debug:   '🔍',
  verbose: '📝',
};

const consoleFormat = printf(({ level, message, timestamp: ts, ...meta }) => {
  const icon  = LEVEL_ICONS[level] ?? '  ';
  const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `${ts} ${icon} [${level.toUpperCase().padEnd(7)}] ${message}${metaStr}`;
});

// ─────────────────────────────────────────────────────────────────
// Logger factory
// ─────────────────────────────────────────────────────────────────

function createLogger(): winston.Logger {
  const transports: winston.transport[] = [
    new winston.transports.Console({
      silent: process.env.NODE_ENV === 'test' && process.env.LOG_IN_TESTS !== 'true',
      format: combine(
        colorize({ all: true }),
        timestamp({ format: 'HH:mm:ss.SSS' }),
        errors({ stack: true }),
        consoleFormat,
      ),
    }),
  ];

  // Optional file transport
  if (process.env.LOG_TO_FILE === 'true') {
    const filePath = process.env.LOG_FILE_PATH ?? './logs/uptime-telegram.log';
    const dir = path.dirname(filePath);

    // Daily rotate file
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const DailyRotate = require('winston-daily-rotate-file');
      transports.push(
        new DailyRotate({
          dirname:      dir,
          filename:     'uptime-telegram-%DATE%.log',
          datePattern:  'YYYY-MM-DD',
          maxSize:      '20m',
          maxFiles:     '14d',
          zippedArchive: true,
          format: combine(
            timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
            errors({ stack: true }),
            winston.format.json(),
          ),
        }),
      );
    } catch {
      transports.push(
        new winston.transports.File({
          filename: filePath,
          format:   combine(
            timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
            errors({ stack: true }),
            winston.format.json(),
          ),
        }),
      );
    }
  }

  return winston.createLogger({
    level:      process.env.LOG_LEVEL ?? 'info',
    transports,
    exitOnError: false,
  });
}

export const logger = createLogger();
