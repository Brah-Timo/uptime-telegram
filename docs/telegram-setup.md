# Telegram Bot Setup Guide

Setting up Telegram notifications takes about **2 minutes**.

---

## Step 1: Create a Bot

1. Open Telegram on your phone or desktop
2. Search for **@BotFather** (the official bot creator)
3. Start a conversation: tap **Start** or send `/start`
4. Send: `/newbot`
5. Choose a display name: `MyApp Uptime Bot`
6. Choose a username (must end with `bot`): `myapp_uptime_bot`
7. BotFather will reply with your **Bot Token**, looking like:
   ```
   7123456789:AABBccddEEFFggHHiiJJkkLLmmNNoo11223344
   ```
8. **Copy this token** — treat it like a password

---

## Step 2: Get Your Chat ID

The Chat ID tells the bot where to send messages.

### For personal alerts (just you):
1. Open a chat with your new bot
2. Send any message (e.g., `/start` or `hello`)
3. Open this URL in your browser (replace `YOUR_TOKEN`):
   ```
   https://api.telegram.org/botYOUR_TOKEN/getUpdates
   ```
4. Look for the `"id"` field inside `"chat"`:
   ```json
   { "chat": { "id": 123456789, "type": "private" } }
   ```
5. `123456789` is your **Chat ID**

### For group alerts:
1. Add your bot to the group (tap group name → Add Members → search for your bot)
2. Send a message in the group
3. Get updates as above — look for `"type": "group"` and copy the (negative) id
4. Group Chat IDs are negative, e.g.: `-987654321`

### For channel alerts:
1. Add your bot as an administrator to the channel
2. Channel IDs look like: `@mychannel` or `-100123456789`

---

## Step 3: Configure

```bash
# .env file
TELEGRAM_BOT_TOKEN=7123456789:AABBccddEEFFggHHiiJJkkLLmmNNoo11223344
TELEGRAM_CHAT_ID=123456789
```

```typescript
uptimeTelegram.configure({
  telegram: {
    token:  process.env.TELEGRAM_BOT_TOKEN!,
    chatId: process.env.TELEGRAM_CHAT_ID!,
  },
});
```

---

## Step 4: Test

```bash
# Quick test via curl
curl -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
  -H "Content-Type: application/json" \
  -d '{"chat_id": "YOUR_CHAT_ID", "text": "✅ uptime-telegram configured successfully!"}'
```

You should receive the test message on Telegram immediately.

---

## Silent Mode (no sound)

If you want alerts without notification sounds (useful for secondary alert channels):

```typescript
uptimeTelegram.configure({
  telegram: {
    token:  process.env.TELEGRAM_BOT_TOKEN!,
    chatId: process.env.TELEGRAM_CHAT_ID!,
    silent: true,  // No notification sound
  },
});
```

---

## Troubleshooting

**"Unauthorized" error:**
- Check that your token is correct and complete
- Make sure there are no spaces around the token

**"Chat not found" error:**
- Make sure you've sent at least one message to the bot
- For groups/channels: ensure the bot was added as an admin

**Not receiving messages:**
- Verify chat ID is correct (copy it directly from getUpdates)
- For channels: bot needs "Post Messages" admin permission
- Check that the bot isn't blocked

**Token format:**
- Valid format: `1234567890:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`
- First part: numeric bot ID
- After colon: 35+ alphanumeric characters
