# Quickstart Validation Guide: Chatbot Telegram & Zalo Bot (v1)

**Feature**: `014-telegram-zalo-chatbot`  
**References**: [spec.md](file:///Users/le.van.thanh/Documents/project/canhan/ptit-web-tool/specs/014-telegram-zalo-chatbot/spec.md), [data-model.md](file:///Users/le.van.thanh/Documents/project/canhan/ptit-web-tool/specs/014-telegram-zalo-chatbot/data-model.md), [chatbot-api-and-commands.md](file:///Users/le.van.thanh/Documents/project/canhan/ptit-web-tool/specs/014-telegram-zalo-chatbot/contracts/chatbot-api-and-commands.md)

## 1. Prerequisites & Database Setup

```bash
# Regenerate Prisma Client after schema changes
npx prisma generate

# Apply migration on PostgreSQL (when DATABASE_URL is available)
npm run db:migrate:deploy
```

## 2. Automated Verification Commands

```bash
# TypeScript strict typecheck
npm run lint

# Run all chatbot unit & contract tests
npx tsx --test tests/chatbot/*.test.ts

# Run full existing test suite to verify zero regressions
npx tsx --test tests/**/*.test.ts

# Production build check (Prisma generate + Next.js webpack build)
npm run build
```

## 3. End-to-End Validation Scenarios

1. **US1 — Create API Key & Link Telegram / Zalo Bot**:
   - Open `/profile/Chatbot` → click **Tạo API Key Chatbot** → verify key is displayed once (`ptit_cb_...`) and masked on reload.
   - Send `/link <apiKey>` in a private 1-1 Telegram chat and Zalo Bot chat → verify both channels link cleanly and return main menu.
   - Send an invalid/revoked key → verify clear rejection and rate-limit lockout after 5 consecutive failures.
2. **US2 — Personal Profile Lookup**:
   - Click **Thông tin cá nhân** or send `/info` on Telegram and Zalo Bot → verify all student fields match web, empty fields show `Chưa cập nhật`, `soCMND` is masked, and Admin without `Student` record receives account summary cleanly.
3. **US3 — Grades Overview, Semester Detail & Live Refresh**:
   - Send `/diem` for a linked student → verify GPA 4/10, credits, classification, subject counts, source, and last sync timestamp match web.
   - Select a semester (`/diem 1` or inline button) → verify concise subject list (mã/tên môn, tín chỉ, điểm hệ 10, điểm chữ/hệ 4, đạt/chưa đạt) without component scores; verify chunking for long lists.
   - Switch between QLDTTX & S-Link when both exist.
   - Trigger **Cập nhật từ cổng trường** (`/refresh`) → verify live refresh succeeds, repeated tap inside cooldown returns wait time, and portal errors preserve cached grades.
   - Test with an unlinked student who has Job 7 cached QLDTTX grades → verify chatbot returns NOT_CONFIGURED guidance and NEVER reveals hidden grades.
4. **US4 — API Key Lifecycle & 1-to-1 Channel Binding**:
   - Attempt linking a second Telegram account with the same active API key → verify rejection with clear unlink/rotate guidance.
   - Unlink Zalo only → verify Zalo is rejected immediately while Telegram continues working.
   - Revoke or regenerate API key on web → verify old key fails and BOTH Telegram and Zalo links are deactivated immediately.
   - Lock user (`isActive = false`) → verify immediate rejection on both channels.
5. **US5 — Admin Lookup by Mã SV**:
   - Admin sends `/sv <maSV>` and `/diemsv <maSV>` in private 1-1 chat → verify profile (with masked CCCD) and synced grades (including unlinked/no-User student grades) are returned.
   - Class Monitor and regular Student send `/sv <maSV>` or `/diemsv <maSV>` → verify strict rejection without leaking student existence.
   - Admin sends `/sv <maSV>` in a group chat → verify strict rejection.
6. **US6 — Cross-Platform Parity, Group Guard & Coexistence**:
   - Send `/link ptit_cb_...` in a group chat → verify rejection + leaked-key revocation warning.
   - Send unsupported text/sticker → verify friendly Vietnamese guidance + main menu.
   - Verify existing `/api/telegram-config` and outbound Telegram notifications remain completely unaffected.
