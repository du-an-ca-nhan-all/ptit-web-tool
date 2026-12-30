# Research & Technical Decisions: Chatbot Telegram & Zalo Bot (v1)

**Feature**: `014-telegram-zalo-chatbot`  
**Date**: 2026-12-30  
**Spec**: [spec.md](file:///Users/le.van.thanh/Documents/project/canhan/ptit-web-tool/specs/014-telegram-zalo-chatbot/spec.md)

## 1. Zalo Bot Platform Integration Contract

- **Decision**: Integrate directly with **Zalo Bot Platform** REST API (`https://bot-api.zapps.me/bot<BOT_TOKEN>/<method>`) via webhook (`POST /api/chatbot/webhook/zalo`) with `X-Bot-Api-Secret-Token` constant-time header verification, supporting `getMe`, `setWebhook`, `deleteWebhook`, `getWebhookInfo`, and `sendMessage`.
- **Rationale**: User explicitly selected Zalo Bot độc lập (Zalo Bot Platform) rather than Zalo OA. Zalo Bot Platform mirrors the Telegram Bot API architecture (token in URL path, HTTPS webhook with `secret_token` header, `chat_type` distinguishing `PRIVATE` vs `GROUP`, `event_name: 'message.text.received'`, and ~2,000-character message limit).
- **Alternatives considered**:
  - *Zalo OA Open API*: Rejected by user (requires business verification and OA quotas).
  - *Long-polling (`getUpdates`)*: Rejected for production Next.js server deployments because webhook delivery is event-driven, low-latency (<3s target), stateless across serverless/multi-worker restarts, and avoids background polling loops.

## 2. Shared System Telegram Bot Coexistence

- **Decision**: Reuse the existing **Global System Telegram Bot** token stored in `GlobalConfig` (`key: 'telegram_bot'`) for the Telegram chatbot webhook (`POST /api/chatbot/webhook/telegram`), while storing chatbot-specific settings (enabled toggles, webhook secrets, webhook URLs, Zalo Bot credentials, cooldown/maintenance settings) in a new `GlobalConfig` key (`key: 'chatbot_config'`).
- **Rationale**: User explicitly chose to share the existing System Telegram Bot so students receive automated notifications and use the interactive chatbot in a single Telegram chat thread. Outgoing notification APIs (`sendMessage`, `sendDocument`) work seamlessly alongside an active Telegram webhook with zero interference.
- **Coexistence nuance**: Telegram forbids calling `getUpdates` while a webhook is active (`409 Conflict`). We leave existing notification sending untouched and update `chatDiscovery.ts` error messaging if a webhook conflict occurs so admins clearly see why auto-detect via `getUpdates` is unavailable while webhook mode is active.
- **Alternatives considered**:
  - *Dedicated Telegram bot token*: Rejected by user in Clarification Q1.
  - *Mutating `telegram_bot` JSON schema*: Kept `telegram_bot` untouched to guarantee 0% regression on existing notification flows (`SC-006`).

## 3. Personal Chatbot API Key Security & Storage Model

- **Decision**: Generate cryptographically strong personal keys with format `ptit_cb_<48 hex chars>` (`crypto.randomBytes(24)`), store only the **SHA-256 hash** (`keyHash`) plus a masked display preview (`keyPrefix`, e.g., `ptit_cb_a1b2...9f0e`), and show the raw key **once** upon creation/regeneration. Enforce at most 1 `ACTIVE` key per user; regenerating or revoking immediately transitions the prior key to `REVOKED` and deactivates (`isActive = false`) all `ChatbotChannelLink` records bound to it inside a single Prisma transaction.
- **Rationale**: Hashing API keys prevents secret exposure even if database records or logs are inspected. Atomic revocation + channel deactivation satisfies `FR-002`, `FR-010`, and `SC-004` immediately when a user suspects key leakage (including accidental pasting in a group chat).
- **Alternatives considered**:
  - *Storing plaintext or reversible encrypted API keys*: Rejected — unnecessary security risk because users only need to copy the key once at creation time.
  - *Bcrypt hashing*: Rejected for lookup keys because O(1) indexed lookup by `keyHash` (SHA-256 on 192-bit random entropy) is standard, secure against brute-force, and fast (<5ms).

## 4. 1-to-1 Platform Binding & Anti-Abuse Protections

- **Decision**: Enforce strict 1-to-1 active linking per platform using both transactional checks and PostgreSQL partial unique indexes on `ChatbotChannelLink`:
  - `UNIQUE ("username", "platform") WHERE "isActive" = true`
  - `UNIQUE ("platform", "externalUserId") WHERE "isActive" = true`
  Pair this with in-memory sliding-window rate limiting (`src/lib/rate-limiter.ts`):
  - Failed `/link` attempts: max **5 failures per 15 minutes** per `(platform, externalUserId)`.
  - Message burst throttle: max **20 requests per 60 seconds** per `(platform, externalUserId)`.
  - Live portal grade refresh cooldown: default **5 minutes** (configurable 1–60 min) per `(username, source)`.
- **Rationale**: Guarantees database-level safety against concurrent duplicate links (Clarification Q2: block second account on same platform), prevents API key brute-forcing (`FR-010`), and protects school portals from repeated refresh spam (`FR-007`).
- **Alternatives considered**:
  - *Application-only uniqueness checks*: Vulnerable to race conditions under concurrent requests.
  - *Hard-deleting unlinked rows*: Loses linkage audit trail; soft-deactivating with partial unique indexes keeps history cleanly.

## 5. Middleware Public Route Exemption for Webhooks

- **Decision**: Add `/api/chatbot/webhook` to `PUBLIC_API_PREFIXES` in `src/middleware.ts`, and authenticate every incoming Telegram/Zalo webhook inside each route handler using constant-time verification (`crypto.timingSafeEqual`) of `X-Telegram-Bot-Api-Secret-Token` / `X-Bot-Api-Secret-Token` against the stored secret in `chatbot_config`.
- **Rationale**: `src/middleware.ts` enforces JWT cookie/Bearer auth on all `/api/*` routes not in `PUBLIC_API_PREFIXES`. External platform webhooks do not send user JWTs and must authenticate via platform secret tokens instead.
- **Alternatives considered**:
  - *Query-string secret token*: Less secure because query strings appear in reverse-proxy access logs; HTTP header secret token is native to both Telegram and Zalo Bot Platform.

## 6. Reusing Existing Profile & Grades Services with Strict Privacy Parity

- **Decision**: Build platform-agnostic chatbot profile and grade query services that directly reuse `prisma.user` / `prisma.student` / `prisma.externalAccount`, `getStudentGrades` (`src/features/external-portal/server/studentGradesServerService.ts`), and `getStudentSlinkGrades` (`src/features/external-portal/server/slinkGradesServerService.ts`).
  - Self grade lookup (`/diem`, `/refresh`): ALWAYS passes `allowUnlinkedCachedRead: false` so unlinked students and Class Monitors NEVER see Job 7 hidden QLDTTX grades (`FR-010`, `SC-004`).
  - Admin student lookup (`/sv <maSV>`, `/diemsv <maSV>`): restricted strictly to `checkIsAdmin(user.role)` in private 1-1 chat; passes `allowUnlinkedCachedRead: true, forceRefresh: false` so Admins can inspect synced QLDTTX grades even for unlinked or no-User students.
  - Profile masking: mask `soCMND` (e.g. `••••••••1234` or `Đã ẩn`) and never output passwords or API keys (`FR-006`).
- **Rationale**: Single source of truth guarantees 100% parity between web and both chatbot platforms (`SC-003`) and zero drift in Job 7 privacy boundaries.
- **Alternatives considered**:
  - *Duplicating grade parsing logic*: Rejected — violates DRY and risks score/GPA discrepancies between web and chatbot.

## 7. Next.js 16 & Modular Code Standards

- **Decision**: Follow Next.js 16 App Router Route Handler conventions (`NextRequest` / `NextResponse`, explicit Zod validation via `parseJsonBody`, `export const dynamic = 'force-dynamic'` where appropriate) and modular feature-sliced organization under `src/features/chatbot/` with concise, dependency-injectable server modules testable directly via `npx tsx --test`.
- **Rationale**: Matches repository conventions (verified in `specs/013-job7-default-pwd-grades` and `node_modules/next/dist/docs/01-app/01-getting-started/15-route-handlers.md`) and ensures every requirement is deterministically unit- and contract-tested without requiring live Telegram/Zalo network calls.
