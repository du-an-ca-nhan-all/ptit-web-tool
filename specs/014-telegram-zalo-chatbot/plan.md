# Implementation Plan: Chatbot Tra Cứu Thông Tin Cá Nhân & Điểm Trên Telegram Và Zalo

**Branch**: `014-telegram-zalo-chatbot` | **Date**: 2026-12-30 | **Spec**: [spec.md](file:///Users/le.van.thanh/Documents/project/canhan/ptit-web-tool/specs/014-telegram-zalo-chatbot/spec.md)

**Input**: Feature specification from `/specs/014-telegram-zalo-chatbot/spec.md`

## Summary

Build a two-way interactive chatbot supporting both **Telegram Bot** (reusing the existing Global System Telegram Bot) and **Zalo Bot Platform** (`bot-api.zapps.me`) with a unified menu-and-command engine for v1: **personal profile lookup**, **academic grades lookup** (QLDTTX default + PTIT S-Link switch, concise per-semester subject list, and throttled live portal refresh), **personal chatbot API key lifecycle management** (one-time reveal, SHA-256 hashed storage, 1-to-1 per-platform channel linking, per-channel unlinking, and atomic key rotation/revocation), and **Admin-only student lookup by Mã SV** in private 1-1 chats. Provide dedicated Web UI tabs in both User Profile (`/profile/Chatbot`) and Admin Bot Management (`AdminTelegramBotManager` → Chatbot tab) while maintaining 0% disruption to existing Telegram notification flows.

## Technical Context

**Language/Version**: TypeScript ~5.8.2 (strict), Node.js 20+, Next.js 16.3.1 (App Router), React 19.0.1  
**Primary Dependencies**: Prisma 6.19.3 (`@prisma/client`), Zod 4.4.3, `lucide-react`, Tailwind CSS 4.1.14, Node built-in `crypto`  
**Storage**: PostgreSQL via Prisma ORM (`ChatbotApiKey`, `ChatbotChannelLink`, `GlobalConfig` key `chatbot_config`, plus read/reuse of `User`, `Student`, `ExternalAccount`, `StudentGradeRecord`, `StudentSlinkGradeRecord`, `ActivityLog`)  
**Testing**: Node.js built-in test runner via `npx tsx --test`, TypeScript typecheck via `npm run lint` (`tsc --noEmit`), Next.js production build via `npm run build`  
**Target Platform**: Next.js full-stack web server (App Router API routes + webhooks) serving Telegram Bot API (`api.telegram.org`) and Zalo Bot Platform (`bot-api.zapps.me`), plus responsive Desktop/Mobile Web UI  
**Project Type**: Full-stack Next.js monolith with feature-sliced architecture (`src/features/chatbot/*`, `src/app/api/chatbot/*`, `prisma/*`)  
**Performance Goals**: <3s p95 response time for cached profile & grade lookups on Telegram and Zalo; safe message chunking (<=3800 chars Telegram, <=1800 chars Zalo); throttled live portal refresh (default 5-minute cooldown per user/source)  
**Constraints**: Never persist raw API keys or passwords; constant-time webhook secret verification; strict 1-to-1 active channel binding per platform; strict group-chat privacy block + leaked-key warning; strict Admin-only enforcement for `/sv` & `/diemsv` and Job 7 unlinked grades; 0% disruption to existing Telegram notifications  
**Scale/Scope**: Thousands of students on PostgreSQL; single unified command engine serving both Telegram and Zalo Bot webhooks independently

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- `.specify/memory/constitution.md` is currently an unfilled template (no project-specific ratified rules). Applying repository engineering standards: modular feature-sliced architecture (concise files, single responsibility), strict TypeScript typing, Zod input validation, dependency-injected testable server services, zero secret leakage in DB/logs, and comprehensive automated tests.
- **Post-Design Re-Check**: PASS — database additions are strictly additive with partial unique indexes guaranteeing 1-to-1 binding invariants; webhook routes are cleanly exempted from JWT middleware and gated by constant-time secret verification; existing `telegram_bot` config and notification pipeline remain untouched.

## Project Structure

### Documentation (this feature)

```text
specs/014-telegram-zalo-chatbot/
├── plan.md                                      # This file
├── research.md                                  # Phase 0 technical decisions
├── data-model.md                                # Phase 1 schema & config data model
├── quickstart.md                                # Phase 1 validation guide
├── contracts/
│   └── chatbot-api-and-commands.md              # Phase 1 API, webhook & command contracts
└── tasks.md                                     # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
prisma/
├── schema.prisma                                                        # Add ChatbotApiKey & ChatbotChannelLink models + User relations
└── migrations/
    └── 20261230173000_add_chatbot_api_key_and_channel_links/
        └── migration.sql                                                # Tables + partial unique indexes for active 1-1 bindings

src/
├── middleware.ts                                                        # Exempt /api/chatbot/webhook from JWT auth (verified by secret headers)
├── lib/
│   └── globalConfig.ts                                                  # Add CHATBOT_CONFIG key + ChatbotConfigValue type
├── types/navigation/
│   ├── types.ts                                                         # Add 'CHATBOT' to ProfileSubTab
│   ├── constants.ts                                                     # Map /profile/Chatbot aliases
│   └── utils.ts                                                         # Route /profile/Chatbot + query subTab parsing
├── features/
│   ├── activity-logs/types/
│   │   └── activityLogActions.ts                                        # Add CHATBOT_* audit action constants
│   ├── auth/components/
│   │   ├── UserProfileScreen.tsx                                        # Render UserChatbotSettingsSection for CHATBOT sub-tab
│   │   └── user-profile-screen/ProfileSubTabsNav.tsx                    # Add Chatbot (Telegram & Zalo) sub-tab button
│   ├── telegram/
│   │   ├── server/telegram-server-service/chatDiscovery.ts              # Friendly error when Telegram webhook is active on getUpdates
│   │   └── components/
│   │       ├── AdminTelegramBotManager.tsx                              # Mount AdminChatbotConfigTab on CHATBOT sub-tab
│   │       └── admin-telegram-bot-manager/
│   │           ├── types.ts                                             # Add 'CHATBOT' to AdminSubTab
│   │           └── AdminHeaderBanner.tsx                                # Add 7th sub-tab button for Chatbot (Telegram & Zalo)
│   └── chatbot/
│       ├── index.ts                                                     # Public feature exports
│       ├── server/
│       │   ├── types.ts                                                 # Normalized events, replies, buttons, config & DTO types
│       │   ├── constants.ts                                             # Limits, prefixes, command labels, default messages
│       │   ├── messageChunker.ts                                        # Safe multi-part message splitting (Telegram/Zalo limits)
│       │   ├── commandParser.ts                                         # Menu/command/callback parser + leaked API key detector
│       │   ├── chatbotConfigService.ts                                  # Read/write chatbot_config in GlobalConfig + public info
│       │   ├── apiKeyService.ts                                         # Generate, SHA-256 hash, mask, rotate, revoke, verify API keys
│       │   ├── channelLinkService.ts                                    # 1-to-1 per-platform link/unlink/resolve with active checks
│       │   ├── profileFormatter.ts                                      # Load & format User/Student profile with CCCD masking
│       │   ├── gradesFormatter.ts                                       # Load/refresh & format QLDTTX + S-Link grades (self & admin)
│       │   ├── chatbotEngine.ts                                         # Unified core dispatcher, guards, rate-limits & audit logging
│       │   ├── telegramAdapter.ts                                       # Telegram webhook parser, secret verification & Bot API sender
│       │   └── zaloAdapter.ts                                           # Zalo Bot webhook parser, secret verification & Bot API sender
│       └── components/
│           ├── UserChatbotSettingsSection.tsx                           # User UI: API key create/copy/rotate/revoke + channel list + guide
│           └── AdminChatbotConfigTab.tsx                                # Admin UI: Telegram/Zalo webhook & bot setup + maintenance + stats
└── app/api/chatbot/
    ├── my-config/route.ts                                               # Authenticated user API key & linked channels management
    ├── admin-config/route.ts                                            # Admin chatbot & Zalo Bot config + webhook management
    └── webhook/
        ├── telegram/route.ts                                            # Telegram Bot webhook receiver (secret-verified)
        └── zalo/route.ts                                                # Zalo Bot Platform webhook receiver (secret-verified)

tests/chatbot/
├── commandParserAndChunker.test.ts                                      # Command parsing, leaked-key detection, chunking
├── apiKeyAndChannelLink.test.ts                                         # Key hashing/masking, 1-1 binding, rotation/revocation cascade
├── chatbotEngine.test.ts                                                # Full E2E engine tests for US1–US6, privacy, admin lookup, refresh
└── platformAdapters.test.ts                                             # Telegram & Zalo payload normalization, secret verification, replies
```

**Structure Decision**: Single Next.js monolith using the established `src/features/<domain>/` + `src/app/api/<domain>/` + `tests/<domain>/` layout. Creating a dedicated `src/features/chatbot/` domain module keeps Telegram notification code clean and isolated while cleanly plugging UI sub-tabs into `UserProfileScreen` and `AdminTelegramBotManager`.

## Complexity Tracking

No constitution violations or architectural complexity exceptions. All modules follow single-responsibility design with dependency injection for deterministic testing.
