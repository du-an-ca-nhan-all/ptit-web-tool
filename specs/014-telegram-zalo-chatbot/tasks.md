# Tasks: Chatbot Tra Cứu Thông Tin Cá Nhân & Điểm Trên Telegram Và Zalo

**Input**: Design documents from `/specs/014-telegram-zalo-chatbot/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/chatbot-api-and-commands.md`, `quickstart.md`

**Tests**: Comprehensive automated unit, contract, and engine integration tests under `tests/chatbot/` are included to validate every user story, privacy boundary, and edge case via `npx tsx --test`.

**Organization**: Tasks are grouped by phase and user story (`US1` through `US6`) to support clean incremental delivery and independent validation.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps task to its User Story from `spec.md` (`[US1]`..`[US6]`)

---

## Phase 1: Setup (Shared Schema, Config & Routing Foundations)

**Purpose**: Database models, migration SQL, middleware exemption, config keys, and audit action constants.

- [X] T001 Add `ChatbotApiKey` and `ChatbotChannelLink` models and reverse relations on `User` in `prisma/schema.prisma`
- [X] T002 Create additive PostgreSQL migration with partial unique indexes for active 1-to-1 bindings in `prisma/migrations/20261230173000_add_chatbot_api_key_and_channel_links/migration.sql`
- [X] T003 [P] Add `CHATBOT_CONFIG` key and `ChatbotConfigValue` interface in `src/lib/globalConfig.ts`
- [X] T004 [P] Exempt `/api/chatbot/webhook` in `PUBLIC_API_PREFIXES` in `src/middleware.ts`
- [X] T005 [P] Add `CHATBOT_*` audit action constants in `src/features/activity-logs/types/activityLogActions.ts`
- [X] T006 [P] Add `CHATBOT` profile sub-tab navigation support across `src/types/navigation/types.ts`, `src/types/navigation/constants.ts`, and `src/types/navigation/utils.ts`

---

## Phase 2: Foundational (Core Chatbot Types, Parser, Chunking & Config Service)

**Purpose**: Shared platform-agnostic primitives that block all user stories.

- [X] T007 [P] Define normalized chatbot event, reply, button, intent, and DTO types in `src/features/chatbot/server/types.ts`
- [X] T008 [P] Define chatbot constants, message limits, command metadata, and default Vietnamese messages in `src/features/chatbot/server/constants.ts`
- [X] T009 [P] Implement safe multi-part message chunker for Telegram (<=3800 chars) and Zalo (<=1800 chars) in `src/features/chatbot/server/messageChunker.ts`
- [X] T010 [P] Implement structured command/callback/shortcut parser and leaked API key detector in `src/features/chatbot/server/commandParser.ts`
- [X] T011 Implement `chatbot_config` server service (get/save/public info/webhook secret helper) in `src/features/chatbot/server/chatbotConfigService.ts`

**Checkpoint**: Foundation ready — user story slices can proceed cleanly.

---

## Phase 3: User Story 1 - Tạo API key chatbot và liên kết tài khoản trên Telegram & Zalo Bot (Priority: P1) 🎯 MVP

**Goal**: Users generate a personal chatbot API key on web (one-time reveal, SHA-256 hashed) and link private 1-1 chats on Telegram Bot and Zalo Bot Platform; unlinked chats receive friendly guidance; invalid/brute-forced keys are rejected safely.

**Independent Test**: Create a personal API key, verify raw key is hashed and masked, link Telegram and Zalo private chats via `/link <key>`, verify rejection on invalid/revoked keys and anti-brute-force lockout after 5 failures.

- [X] T012 [P] [US1] Implement personal API key generation, SHA-256 hashing, masking, status lookup, and verification in `src/features/chatbot/server/apiKeyService.ts`
- [X] T013 [P] [US1] Implement Telegram Bot adapter (webhook secret verification, update parser, `sendMessage` with inline keyboard, `answerCallbackQuery`, `setWebhook`, `deleteWebhook`, `getWebhookInfo`, `setMyCommands`) in `src/features/chatbot/server/telegramAdapter.ts`
- [X] T014 [P] [US1] Implement Zalo Bot Platform adapter (`bot-api.zapps.me` `getMe`, `setWebhook`, `deleteWebhook`, `getWebhookInfo`, `sendMessage`, webhook secret verification & payload parser) in `src/features/chatbot/server/zaloAdapter.ts`
- [X] T015 [US1] Implement channel linking, active-user resolution, and 1-to-1 per-platform enforcement in `src/features/chatbot/server/channelLinkService.ts`
- [X] T016 [US1] Implement authenticated user API route `GET/POST /api/chatbot/my-config` for key generation and status in `src/app/api/chatbot/my-config/route.ts`

---

## Phase 4: User Story 2 - Tra cứu thông tin cá nhân hiện tại qua menu nút bấm và lệnh chatbot (Priority: P1)

**Goal**: Linked users request their current personal profile via menu button or `/info` on Telegram and Zalo Bot, receiving accurate student/account details with empty fields marked `Chưa cập nhật` and `soCMND` masked.

**Independent Test**: Query `/info` for a complete student profile, partial student profile, profile with `soCMND`, and an Admin account without a `Student` record; verify exact parity with web and zero secret leakage.

- [X] T017 [P] [US2] Implement profile loader, `soCMND` masking, portal link status formatting, and admin-without-student fallback in `src/features/chatbot/server/profileFormatter.ts`

---

## Phase 5: User Story 3 - Tra cứu điểm học tập và kết quả từng học kỳ qua chatbot (Priority: P1)

**Goal**: Linked users view their synced grades overview (QLDTTX default + S-Link switch), concise per-semester subject lists (mã/tên môn, tín chỉ, điểm hệ 10, điểm chữ/hệ 4, đạt/chưa đạt — no component scores in v1), and trigger throttled live portal refresh (`Cập nhật từ cổng trường`) while strictly blocking Job 7 hidden grades for unlinked students and Class Monitors.

**Independent Test**: Query `/diem`, semester detail `/diem 1`, `/diem_slink`, and `/refresh` (normal, cooldown-blocked, and portal-failure fallback), plus verify unlinked student with Job 7 cached grades sees NOT_CONFIGURED guidance only.

- [X] T018 [P] [US3] Implement grades loader, QLDTTX/S-Link switcher, concise per-semester formatter, live portal refresh with per-user/source cooldown, and strict `allowUnlinkedCachedRead: false` self-lookup guard in `src/features/chatbot/server/gradesFormatter.ts`

---

## Phase 6: User Story 4 - Quản lý vòng đời API key chatbot và trạng thái liên kết kênh an toàn (Priority: P2)

**Goal**: Users manage their API key lifecycle on `/profile/Chatbot` (create, one-time copy, regenerate/revoke with atomic channel deactivation) and unlink individual Telegram or Zalo channels from either web or chatbot, with immediate enforcement when accounts are locked (`isActive = false`).

**Independent Test**: Link both Telegram and Zalo with 1 API key, verify duplicate second-account rejection on same platform, unlink Zalo only (Telegram stays active), then revoke/rotate API key (both channels immediately blocked), and verify locked user rejection.

- [X] T019 [US4] Ensure atomic key rotation/revocation cascading channel deactivation and single-channel unlink in `src/features/chatbot/server/apiKeyService.ts` and `src/features/chatbot/server/channelLinkService.ts`
- [X] T020 [P] [US4] Build User Chatbot Settings UI (API key create/copy/rotate/revoke, linked channels list with per-channel unlink, command guide) in `src/features/chatbot/components/UserChatbotSettingsSection.tsx`
- [X] T021 [US4] Wire `CHATBOT` sub-tab into `src/features/auth/components/user-profile-screen/ProfileSubTabsNav.tsx` and `src/features/auth/components/UserProfileScreen.tsx`

---

## Phase 7: User Story 5 - Quản trị viên tra cứu nhanh hồ sơ và điểm của sinh viên khác theo Mã sinh viên (Priority: P2)

**Goal**: Admins in private 1-1 chats can run `/sv <maSV>` and `/diemsv <maSV> [semesterIdx]` to inspect any student's profile (masked CCCD) and synced grades (including unlinked/no-User Job 7 QLDTTX grades), while Class Monitors, Students, and group chats are strictly denied.

**Independent Test**: Run `/sv` and `/diemsv` as Admin (valid linked student, valid unlinked Job 7 student, non-existent Mã SV, and group chat) vs Class Monitor and Student; verify strict role & 1-1 privacy enforcement and audit logging.

- [X] T022 [US5] Add Admin student lookup handlers (`/sv <maSV>` and `/diemsv <maSV>`) with `allowUnlinkedCachedRead: true` and audit logging in `src/features/chatbot/server/profileFormatter.ts` and `src/features/chatbot/server/gradesFormatter.ts`

---

## Phase 8: User Story 6 - Trải nghiệm đồng nhất giữa Telegram, Zalo Bot, Webhooks & Admin Management (Priority: P3)

**Goal**: Unified chatbot engine orchestrating all commands/menus/guards/rate-limits/audit logs across Telegram and Zalo webhooks, Admin Chatbot & Zalo Bot configuration UI, and safe coexistence with existing Telegram notifications.

**Independent Test**: Process normalized events and real webhook payloads on both `/api/chatbot/webhook/telegram` and `/api/chatbot/webhook/zalo` (help/menu, unsupported messages, group leaked-key warning, maintenance mode, parity check), and verify Admin Chatbot config & webhook endpoints.

- [X] T023 [US6] Implement unified `chatbotEngine` (maintenance gate, group privacy & leaked-key guard, anti-brute-force & burst rate-limits, command routing for US1–US5, graceful fallback, and zero-secret `ActivityLog` auditing) in `src/features/chatbot/server/chatbotEngine.ts`
- [X] T024 [P] [US6] Implement Telegram webhook handler `POST /api/chatbot/webhook/telegram` in `src/app/api/chatbot/webhook/telegram/route.ts`
- [X] T025 [P] [US6] Implement Zalo Bot webhook handler `POST /api/chatbot/webhook/zalo` in `src/app/api/chatbot/webhook/zalo/route.ts`
- [X] T026 [P] [US6] Implement Admin chatbot configuration & webhook registration API `GET/POST /api/chatbot/admin-config` in `src/app/api/chatbot/admin-config/route.ts`
- [X] T027 [P] [US6] Build Admin Chatbot & Zalo Bot Management UI tab in `src/features/chatbot/components/AdminChatbotConfigTab.tsx`
- [X] T028 [US6] Wire `CHATBOT` sub-tab into `src/features/telegram/components/admin-telegram-bot-manager/types.ts`, `src/features/telegram/components/admin-telegram-bot-manager/AdminHeaderBanner.tsx`, and `src/features/telegram/components/AdminTelegramBotManager.tsx`, and add webhook-active guidance to `src/features/telegram/server/telegram-server-service/chatDiscovery.ts`
- [X] T029 [P] [US6] Export chatbot feature public interface in `src/features/chatbot/index.ts`

---

## Phase 9: Polish, Automated Tests & End-to-End Verification

**Purpose**: Comprehensive automated tests covering US1–US6, security boundaries, edge cases, Prisma client generation, TypeScript typecheck, and production Next.js build.

- [X] T030 [P] Write unit tests for command parsing, leaked-key detection, and Telegram/Zalo message chunking in `tests/chatbot/commandParserAndChunker.test.ts`
- [X] T031 [P] Write unit tests for API key hashing/masking, 1-to-1 per-platform binding rejection, single-channel unlink, and key rotation/revocation cascade in `tests/chatbot/apiKeyAndChannelLink.test.ts`
- [X] T032 [P] Write comprehensive engine integration tests covering US1–US6 (linking, profile masking, QLDTTX/S-Link grades, Job 7 privacy block, live refresh cooldown/fallback, Admin `/sv` & `/diemsv`, group-chat guard, anti-brute-force, maintenance mode) in `tests/chatbot/chatbotEngine.test.ts`
- [X] T033 [P] Write adapter & webhook contract tests for Telegram & Zalo payload parsing, constant-time secret verification, and outbound payload formatting in `tests/chatbot/platformAdapters.test.ts`
- [X] T034 Regenerate Prisma Client (`npx prisma generate`), run all tests (`npx tsx --test tests/chatbot/*.test.ts` and `tests/**/*.test.ts`), run `npm run lint`, and run `npm run build` to verify zero errors and zero regressions

---

## Dependencies & Execution Order

- **Phase 1 (T001–T006)** blocks database-backed services and routing.
- **Phase 2 (T007–T011)** blocks all chatbot feature services (`US1`–`US6`).
- **US1 (T012–T016)**, **US2 (T017)**, and **US3 (T018)** form the P1 core and can build their server modules in parallel after Phase 2.
- **US4 (T019–T021)** and **US5 (T022)** extend US1–US3 with lifecycle UI and Admin student lookup.
- **US6 (T023–T029)** connects all handlers into `chatbotEngine`, wires Telegram & Zalo webhooks, and adds Admin Chatbot management UI.
- **Phase 9 (T030–T034)** validates every requirement, typecheck, and production build.

---

## Phase 10: Convergence

- [X] T035 Preserve exact `User.username` casing (avoid forcing `.toUpperCase()` on `User.username` foreign keys and lookups so lowercase Admin usernames such as `admin` can create API keys, link channels, and query `/info` cleanly) in `src/features/chatbot/server/apiKeyService.ts`, `src/features/chatbot/server/channelLinkService.ts`, and `src/features/chatbot/server/profileFormatter.ts` per US1/AC1, US2/AC4, FR-002, FR-005 (contradicts)
- [X] T036 Emit an immediate "⏳ Đang cập nhật điểm từ cổng trường..." progress notice via an optional `onProgress` hook before executing live portal grade sync in `src/features/chatbot/server/gradesFormatter.ts`, `src/features/chatbot/server/chatbotEngine.ts`, `src/app/api/chatbot/webhook/telegram/route.ts`, and `src/app/api/chatbot/webhook/zalo/route.ts` per US3/AC6, FR-007 (partial)
- [X] T037 Return HTTP 200 (after verified secret) on unexpected runtime processing errors in `src/app/api/chatbot/webhook/telegram/route.ts` and `src/app/api/chatbot/webhook/zalo/route.ts` to prevent infinite platform retry storms, and add unit test coverage for lowercase Admin username preservation and live-refresh progress notification in `tests/chatbot/apiKeyAndChannelLink.test.ts` and `tests/chatbot/chatbotEngine.test.ts` per contracts/chatbot-api-and-commands.md, US3/AC6 (partial)
