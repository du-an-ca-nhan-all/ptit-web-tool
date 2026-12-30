# Data Model: Chatbot Telegram & Zalo Bot (v1)

**Feature**: `014-telegram-zalo-chatbot`  
**Date**: 2026-12-30

## 1. New Prisma Models

### 1.1 `ChatbotApiKey`

Stores personal chatbot API keys owned by system users. Raw key values are never persisted — only the SHA-256 hash and masked display preview are stored.

| Field | Type | Constraints / Default | Description |
| ----- | ---- | --------------------- | ----------- |
| `id` | `Int` | `@id @default(autoincrement())` | Primary key |
| `username` | `String` | FK -> `User.username` (`onDelete: Cascade`), `@@index([username])` | Owner's system username / Mã SV |
| `keyHash` | `String` | `@unique` | SHA-256 hex digest of raw `ptit_cb_...` key |
| `keyPrefix` | `String` | Required | Masked preview (e.g. `ptit_cb_a1b2...9f0e`) for user reference |
| `status` | `String` | `@default("ACTIVE")`, `@@index([status])` | `'ACTIVE' \| 'REVOKED'` |
| `lastUsedAt` | `DateTime?` | Nullable | Last time the key was used to link a channel |
| `revokedAt` | `DateTime?` | Nullable | Timestamp when key was revoked or rotated |
| `createdAt` | `DateTime` | `@default(now())` | Creation timestamp |
| `updatedAt` | `DateTime` | `@updatedAt` | Last update timestamp |

**Relations**:
- `user`: `User @relation(fields: [username], references: [username], onDelete: Cascade)`
- `channelLinks`: `ChatbotChannelLink[]`

**Invariants & State Transitions**:
- `ACTIVE → REVOKED` (one-way; never reactivated).
- At most **1 `ACTIVE` key** per `username` at any time (enforced via PostgreSQL partial unique index `WHERE "status" = 'ACTIVE'` and transactional service logic).
- Creating a new key (rotate/regenerate) or revoking an existing key MUST atomically:
  1. Mark any existing `ACTIVE` key for `username` as `REVOKED` with `revokedAt = now()`.
  2. Mark all `isActive = true` rows in `ChatbotChannelLink` referencing that key (or `username`) as `isActive = false, unlinkedAt = now()`.

---

### 1.2 `ChatbotChannelLink`

Represents a 1-to-1 per-platform binding between a system account and a Telegram or Zalo Bot private chat account.

| Field | Type | Constraints / Default | Description |
| ----- | ---- | --------------------- | ----------- |
| `id` | `Int` | `@id @default(autoincrement())` | Primary key |
| `username` | `String` | FK -> `User.username` (`onDelete: Cascade`), `@@index([username])` | Linked system account username / Mã SV |
| `platform` | `String` | `@@index([platform])` | `'TELEGRAM' \| 'ZALO'` |
| `externalUserId` | `String` | Indexed with `platform` | Platform-specific user ID (`from.id`) |
| `externalChatId` | `String` | Required | Private 1-1 chat ID used for replies |
| `externalDisplayName` | `String?` | Nullable | Telegram `@username` / display name or Zalo display name |
| `apiKeyId` | `Int` | FK -> `ChatbotApiKey.id` (`onDelete: Cascade`), `@@index([apiKeyId])` | Personal API key used to create this link |
| `isActive` | `Boolean` | `@default(true)`, `@@index([isActive])` | Whether this channel link is currently active |
| `linkedAt` | `DateTime` | `@default(now())` | When this link was established |
| `unlinkedAt` | `DateTime?` | Nullable | When this link was revoked/unlinked |
| `lastInteractionAt` | `DateTime?` | Nullable | Most recent chatbot interaction timestamp |
| `createdAt` | `DateTime` | `@default(now())` | Record creation timestamp |
| `updatedAt` | `DateTime` | `@updatedAt` | Record update timestamp |

**Database-Level Partial Unique Indexes (in migration SQL)**:
1. `ChatbotChannelLink_active_user_platform_key`: `UNIQUE ("username", "platform") WHERE "isActive" = true`
   - Guarantees max 1 active Telegram and max 1 active Zalo link per system account (`FR-003`).
2. `ChatbotChannelLink_active_platform_ext_user_key`: `UNIQUE ("platform", "externalUserId") WHERE "isActive" = true`
   - Guarantees a Telegram or Zalo user is linked to at most 1 system account at any time (`FR-003`).

**State Transitions**:
- `isActive: true` → `isActive: false` (via user unlink on that channel, admin/user key revoke, or key rotation).
- Re-linking after unlink creates a new active record (preserving unlink audit history) or cleanly replaces inactive history without violating partial unique indexes.

---

## 2. `GlobalConfig` Extension (`key: "chatbot_config"`)

Stored as JSON in existing `GlobalConfig` table under `GLOBAL_CONFIG_KEYS.CHATBOT_CONFIG = 'chatbot_config'`.

```ts
export interface ChatbotConfigValue {
  // Maintenance & shared runtime rules
  maintenanceMode: boolean;
  maintenanceMessage: string;
  gradeRefreshCooldownMinutes: number; // default: 5 (range 1..60)

  // Telegram chatbot (reuses botToken from GlobalConfig key 'telegram_bot')
  telegramEnabled: boolean;
  telegramWebhookSecret: string | null;
  telegramWebhookUrl: string | null;
  telegramWebhookUpdatedAt: string | null;

  // Zalo Bot Platform (bot-api.zapps.me)
  zaloEnabled: boolean;
  zaloBotToken: string | null;
  zaloBotId: string | null;
  zaloBotName: string | null;
  zaloBotUrl: string | null;
  zaloApiBaseUrl: string; // default: 'https://bot-api.zapps.me'
  zaloWebhookSecret: string | null;
  zaloWebhookUrl: string | null;
  zaloWebhookUpdatedAt: string | null;
  zaloLastTestedAt: string | null;
  zaloLastTestStatus: 'SUCCESS' | 'FAILED' | null;
  zaloLastTestError: string | null;
}
```

## 3. Existing Models Reused (Read-Only / Existing Service Contracts)

- `User` (`id`, `username`, `role`, `isActive`, relation to `Student`, `ExternalAccount`)
  - Add reverse relations `chatbotApiKeys ChatbotApiKey[]` and `chatbotChannelLinks ChatbotChannelLink[]`.
- `Student` (`maSV`, `hoTen`, `gioiTinh`, `ngaySinh`, `maLop`, `trangThai`, `soDienThoai`, `soCMND`, `email1`, `email2`, `noiSinh`, `quocTich`, `gradeRecord`)
- `ExternalAccount` (`systemKey`, `status`, `lastSyncAt` for `QLDTTX_PTTC1`, `SLINK_PTIT`, `LMS_PTTC1`)
- `StudentGradeRecord` & `StudentSlinkGradeRecord` (accessed via `getStudentGrades` & `getStudentSlinkGrades`)
- `ActivityLog` (audit logging for all key, link, unlink, auth-failure, self-lookup, refresh, and admin student-lookup events — zero raw API keys or passwords persisted)
