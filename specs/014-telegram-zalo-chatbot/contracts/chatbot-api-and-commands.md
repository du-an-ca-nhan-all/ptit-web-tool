# Interface Contracts: Chatbot APIs, Webhooks & Command Grammar

**Feature**: `014-telegram-zalo-chatbot`  
**Date**: 2026-12-30

---

## 1. User Authenticated API (`/api/chatbot/my-config`)

Requires standard authenticated user session (`auth_token` cookie or `Authorization: Bearer <jwt>`).

### `GET /api/chatbot/my-config`
Returns the current user's API key status (never raw key), active linked channels, and public bot info (Telegram & Zalo links/enabled status).

**Response `200`**:
```json
{
  "success": true,
  "apiKey": {
    "id": 12,
    "keyPrefix": "ptit_cb_9f1a...3c8e",
    "status": "ACTIVE",
    "createdAt": "2026-12-30T10:00:00.000Z",
    "lastUsedAt": "2026-12-30T10:05:00.000Z"
  },
  "channels": [
    {
      "id": 5,
      "platform": "TELEGRAM",
      "externalUserId": "123456789",
      "externalDisplayName": "@nguyenvana",
      "linkedAt": "2026-12-30T10:05:00.000Z",
      "lastInteractionAt": "2026-12-30T10:12:00.000Z"
    }
  ],
  "bots": {
    "telegram": {
      "enabled": true,
      "configured": true,
      "botUsername": "PTIT_EduSync_Bot",
      "botName": "PTIT EduSync Official Bot",
      "botUrl": "https://t.me/PTIT_EduSync_Bot"
    },
    "zalo": {
      "enabled": true,
      "configured": true,
      "botName": "Bot PTIT EduSync",
      "botUrl": "https://zalo.me/..."
    },
    "maintenanceMode": false
  },
  "isAdmin": false
}
```

### `POST /api/chatbot/my-config`
Performs user API key & channel lifecycle actions.

| `action` | Payload | Behavior |
| -------- | ------- | -------- |
| `GENERATE_KEY` | `{}` | Creates first key or rotates existing key (atomically revokes prior active key + deactivates all channels bound to it). Returns `rawApiKey` **once** plus updated summary. |
| `REVOKE_KEY` | `{}` | Revokes active key and deactivates all active channel links for the user. |
| `UNLINK_CHANNEL` | `{ platform: "TELEGRAM" \| "ZALO" }` | Deactivates only the specified platform link for the user without affecting the other channel or the API key. |

---

## 2. Admin Configuration API (`/api/chatbot/admin-config`)

Requires authenticated user with `checkIsAdmin(role) === true` (returns `403` otherwise).

### `GET /api/chatbot/admin-config`
Returns chatbot global config (masked tokens + toggle flags + webhook status), shared System Telegram Bot summary, and usage metrics (`activeApiKeysCount`, `linkedTelegramCount`, `linkedZaloCount`).

### `POST /api/chatbot/admin-config`
| `action` | Payload | Behavior |
| -------- | ------- | -------- |
| `SAVE_SETTINGS` | `{ telegramEnabled?, zaloEnabled?, maintenanceMode?, maintenanceMessage?, gradeRefreshCooldownMinutes?, zaloBotUrl?, zaloApiBaseUrl? }` | Updates general chatbot toggles, maintenance mode, and cooldown. |
| `SAVE_ZALO_BOT` | `{ zaloBotToken, zaloBotUrl?, zaloApiBaseUrl? }` | Verifies token via Zalo Bot `getMe`, saves token & bot metadata to `chatbot_config`. |
| `REGISTER_TELEGRAM_WEBHOOK` | `{ webhookUrl }` | Ensures webhook secret exists (auto-generates if missing), calls Telegram `setWebhook` with `secret_token` + `setMyCommands`, persists URL & timestamp. |
| `DELETE_TELEGRAM_WEBHOOK` | `{}` | Calls Telegram `deleteWebhook` and clears stored webhook URL. |
| `CHECK_TELEGRAM_WEBHOOK` | `{}` | Calls Telegram `getWebhookInfo` and returns live status. |
| `REGISTER_ZALO_WEBHOOK` | `{ webhookUrl }` | Ensures webhook secret exists, calls Zalo Bot `setWebhook` with `secret_token`, persists URL & timestamp. |
| `DELETE_ZALO_WEBHOOK` | `{}` | Calls Zalo Bot `deleteWebhook` and clears stored webhook URL. |
| `CHECK_ZALO_WEBHOOK` | `{}` | Calls Zalo Bot `getWebhookInfo` (or `getMe` fallback) and returns status. |

---

## 3. Public Platform Webhooks (Exempt from JWT Middleware, Secret-Verified)

Both routes are registered under `/api/chatbot/webhook` in `src/middleware.ts` (`PUBLIC_API_PREFIXES`) and verify platform secret headers with `crypto.timingSafeEqual`.

### `POST /api/chatbot/webhook/telegram`
- **Header**: `X-Telegram-Bot-Api-Secret-Token` (must match `chatbot_config.telegramWebhookSecret`; returns `401` if missing/mismatched).
- **Body**: Telegram Bot API `Update` (`message` or `callback_query`).
- **Response**: `200 { ok: true }` quickly after handling & replying via Telegram Bot API (`sendMessage` + `answerCallbackQuery`).

### `POST /api/chatbot/webhook/zalo`
- **Header**: `X-Bot-Api-Secret-Token` (must match `chatbot_config.zaloWebhookSecret`; returns `401` if missing/mismatched).
- **Body**: Zalo Bot Platform webhook event (`event_name`, `message.chat.id`, `message.chat.chat_type`, `message.from.id`, `message.from.display_name`, `message.text`).
- **Response**: `200 { ok: true }` after handling & replying via Zalo Bot Platform `sendMessage`.

---

## 4. Canonical Chatbot Command & Menu Contract (Telegram & Zalo Bot)

All commands are case-insensitive and work identically across Telegram (inline keyboard buttons + slash/text commands) and Zalo Bot (slash/text commands + quick number menu).

| Intent | Slash / Text Triggers | Telegram Callback Data | Role | Scope |
| ------ | --------------------- | ---------------------- | ---- | ----- |
| Start / Main Menu | `/start`, `/menu`, `menu`, `0` | `cb:menu` | All | Private 1-1 |
| Help | `/help`, `tro giup`, `trợ giúp`, `hướng dẫn` | `cb:help` | All | Private 1-1 |
| Link with API Key | `/link <api_key>`, `link <api_key>`, raw `ptit_cb_...` | — | Unlinked/All | Private 1-1 (Group triggers leak warning) |
| Unlink Channel | `/unlink`, `huy lien ket`, `hủy liên kết` | `cb:unlink` / `cb:unlink_confirm` | Linked | Private 1-1 |
| My Profile | `/info`, `/profile`, `thong tin`, `thông tin cá nhân`, `1` | `cb:profile` | Linked | Private 1-1 |
| My Grades Overview (QLDTTX default) | `/diem`, `/grades`, `xem diem`, `xem điểm`, `2` | `cb:grades:qldttx` | Linked | Private 1-1 |
| My Grades (S-Link) | `/diem_slink`, `/slink` | `cb:grades:slink` | Linked | Private 1-1 |
| My Semester Grades | `/diem <index>` (e.g. `/diem 1`) | `cb:sem:qldttx:<idx>` / `cb:sem:slink:<idx>` | Linked | Private 1-1 |
| Live Refresh Grades | `/refresh`, `/capnhat`, `cap nhat diem` | `cb:refresh:qldttx` / `cb:refresh:slink` | Linked | Private 1-1 (cooldown enforced) |
| Admin Lookup Student Profile | `/sv <maSV>` | `cb:admin_sv:<maSV>` | **Admin only** | Private 1-1 |
| Admin Lookup Student Grades | `/diemsv <maSV> [semesterIdx]` | `cb:admin_grades:<maSV>:<idx>` | **Admin only** | Private 1-1 |
