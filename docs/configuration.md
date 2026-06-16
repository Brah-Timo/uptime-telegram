# Configuration Reference

## Global Config (`uptimeTelegram.configure(config)`)

| Option | Type | Required | Default | Description |
|--------|------|----------|---------|-------------|
| `telegram.token` | `string` | ✅ Yes | — | Bot token from @BotFather |
| `telegram.chatId` | `string \| number` | ✅ Yes | — | Telegram Chat/Group/Channel ID |
| `telegram.silent` | `boolean` | No | `false` | No notification sound |
| `telegram.downTemplate` | `string` | No | — | Custom down message template |
| `telegram.recoveryTemplate` | `string` | No | — | Custom recovery message template |
| `sms.accountSid` | `string` | Conditional | — | Twilio Account SID |
| `sms.authToken` | `string` | Conditional | — | Twilio Auth Token |
| `sms.from` | `string` | Conditional | — | Twilio phone number (+E.164) |
| `sms.to` | `string \| string[]` | Conditional | — | Recipient phone number(s) |
| `ttsApiKey` | `string` | No | — | Google Cloud TTS API key (for voice alerts) |
| `callRepeat` | `number` | No | `3` | Times to repeat voice alert |
| `callRepeatInterval` | `number` | No | `60000` | ms between voice alert repeats |
| `storage.backend` | `'memory' \| 'file' \| 'redis'` | No | `'memory'` | Storage backend |
| `storage.filePath` | `string` | No | `'./uptime-state.json'` | File path (file backend) |
| `storage.redisUrl` | `string` | No | `'redis://localhost:6379'` | Redis URL (redis backend) |
| `logging.level` | `'error' \| 'warn' \| 'info' \| 'debug'` | No | `'info'` | Log verbosity |
| `logging.toFile` | `boolean` | No | `false` | Write logs to file |
| `dashboard.enabled` | `boolean` | No | `false` | Enable web dashboard |
| `dashboard.port` | `number` | No | `3001` | Dashboard port |
| `dashboard.username` | `string` | No | — | Dashboard basic auth username |
| `dashboard.password` | `string` | No | — | Dashboard basic auth password |

---

## Per-Monitor Options (`uptimeTelegram.monitor(url, options)`)

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `check` | `string \| number` | `'60s'` | Check interval: `'10s'`, `'1m'`, or ms |
| `call` | `boolean` | `false` | Enable Telegram voice alert |
| `sms` | `boolean` | `false` | Enable SMS alert |
| `timeout` | `number` | `10000` | HTTP timeout in ms (1000–30000) |
| `failureThreshold` | `number` | `2` | Consecutive failures before alert |
| `recoveryThreshold` | `number` | `1` | Consecutive successes before recovery |
| `expectedStatus` | `number[]` | `[200,201,204,301,302,307,308]` | Valid HTTP status codes |
| `expectedContent` | `string` | `null` | String that must exist in response body |
| `followRedirects` | `boolean` | `true` | Follow HTTP redirects |
| `headers` | `Record<string, string>` | `{}` | Custom request headers |
| `method` | `'GET' \| 'HEAD' \| 'POST'` | `'GET'` | HTTP method |
| `auth.username` | `string` | — | HTTP Basic Auth username |
| `auth.password` | `string` | — | HTTP Basic Auth password |
| `body` | `string` | — | Request body (for POST) |

---

## Environment Variables

All configuration can be provided via environment variables:

```bash
# Telegram (required)
TELEGRAM_BOT_TOKEN=...
TELEGRAM_CHAT_ID=...

# SMS (optional)
TWILIO_ACCOUNT_SID=...
TWILIO_AUTH_TOKEN=...
TWILIO_FROM_NUMBER=+15551234567
ALERT_SMS_TO=+966501234567

# Voice (optional)
GOOGLE_TTS_API_KEY=...
CALL_REPEAT_TIMES=3
CALL_REPEAT_INTERVAL=60000

# Storage
STORAGE_BACKEND=file
STORAGE_FILE_PATH=./uptime-state.json
REDIS_URL=redis://localhost:6379

# Defaults
DEFAULT_CHECK_INTERVAL=60s
DEFAULT_TIMEOUT=10000
DEFAULT_FAILURE_THRESHOLD=2
DEFAULT_RECOVERY_THRESHOLD=1

# Logging
LOG_LEVEL=info
LOG_TO_FILE=false

# Dashboard
DASHBOARD_ENABLED=false
DASHBOARD_PORT=3001
DASHBOARD_USERNAME=admin
DASHBOARD_PASSWORD=securepass
```

---

## Check Interval Formats

| Format | Value |
|--------|-------|
| `'10s'` | 10 seconds (minimum) |
| `'30s'` | 30 seconds |
| `'1m'` | 1 minute |
| `'5m'` | 5 minutes |
| `'15m'` | 15 minutes |
| `'1h'` | 1 hour |
| `30000` | 30 seconds (milliseconds) |
