# Changelog

All notable changes to `uptime-telegram` will be documented in this file.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
Versioning follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Planned
- [ ] Webhook notifications (Slack, Discord, PagerDuty)
- [ ] SSL certificate expiry monitoring
- [ ] Multi-region checks (check from multiple geographic locations)
- [ ] Weekly uptime PDF reports via email
- [ ] Prometheus metrics endpoint
- [ ] Docker image

---

## [1.0.0] — 2026-06-01 🎉

### Added

**Core Monitoring Engine:**
- `Monitor` class — per-site monitoring unit with EventEmitter3 interface
- `Checker` — HTTP/HTTPS health check engine with DNS pre-check
- `Scheduler` — smart interval scheduler with overlap prevention
- `StateManager` — state machine for up/down/recovering transitions

**Smart False-Alarm Prevention:**
- `failureThreshold` — N consecutive failures required before alert (default: 2)
- `recoveryThreshold` — N successes required before declaring recovery (default: 1)

**Notification Channels:**
- `TelegramBotNotifier` — rich MarkdownV2 messages with inline keyboard
- `TelegramCallNotifier` — Telegram voice note (TTS) alerts with configurable repeat
- `SMSNotifier` — SMS via Twilio with multi-recipient support

**Check Capabilities:**
- HTTP/HTTPS status code validation
- Response body content checking
- Custom request headers
- HTTP Basic Authentication
- HTTP POST method support
- DNS pre-check (detects DNS failures separately from HTTP failures)
- Configurable timeout (up to 30 seconds)
- Rolling latency tracking (avg, median, p95, jitter)
- Automatic retry with exponential backoff on transient network errors

**Storage Backends:**
- `MemoryStore` — zero-config in-process storage (default)
- `FileStore` — JSON file persistence with atomic writes and debounced flush
- `RedisStore` — Redis backend for distributed deployments (peer dependency: ioredis)

**Web Dashboard:**
- Express.js server with real-time status page
- REST API: `/api/status`, `/api/incidents`, `/api/summary`
- Security: Helmet, CORS, rate limiting, optional Basic Auth
- Auto-refreshes every 30 seconds

**CLI:**
- `uptime-telegram start` — start monitoring with all options as flags
- `uptime-telegram status` — show current status (table or `--json`)
- `uptime-telegram add <url>` — add a site to an existing instance
- `uptime-telegram remove <url>` — stop monitoring a specific site

**Developer Experience:**
- Full TypeScript with complete type definitions
- Joi-based config validation with descriptive error messages
- 75%+ test coverage (unit + integration)
- Comprehensive JSDoc comments
- `.env.example` with all options documented
- Examples: basic, multi-site, with-dashboard, express-integration

**Security:**
- Zero credentials stored — all via environment variables
- Token format validation on startup
- HTTPS-only Telegram API communication
- Configurable request timeout to prevent hanging connections

---

## Migration Guide

This is the initial release — no migration needed.

---

## Support

- **Issues:** https://github.com/Brah-Timo/uptime-telegram/issues
- **Docs:** https://uptime-telegram.dev/docs
- **npm:** https://www.npmjs.com/package/uptime-telegram
