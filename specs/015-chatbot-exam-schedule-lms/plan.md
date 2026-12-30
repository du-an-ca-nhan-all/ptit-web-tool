# Implementation Plan: Mở Rộng Chatbot Tra Cứu Lịch Thi, Thời Khóa Biểu & Tiến Độ LMS

**Branch**: `015-chatbot-exam-schedule-lms` | **Date**: 2026-12-30 | **Spec**: [spec.md](file:///Users/le.van.thanh/Documents/project/canhan/ptit-web-tool/specs/015-chatbot-exam-schedule-lms/spec.md)

**Input**: Feature specification from `/specs/015-chatbot-exam-schedule-lms/spec.md`

## Summary

Extend the existing Telegram Bot and Zalo Bot chatbot (`014-telegram-zalo-chatbot`) with three read/refresh academic query modules while preserving a clean 5-button main menu and zero database schema changes:
1. **Lịch thi sắp tới gần nhất & Lịch thi hiện tại**: GMT+7-accurate nearest upcoming exam(s) shown prominently on tap (excluding postponed exams, including all same-day sessions) with sub-buttons for full current schedule, separate QLDTTX vs System Active Batch source switching (never mixed), and cooldown-throttled QLDTTX live refresh.
2. **Thời Khóa Biểu & Lịch Học**: Default "Today & Nearest Upcoming" view enriched with active academic reminders (`ReminderItem`), quick view switches (**Hôm nay**, **Tuần này**, **Tuần sau**, **Danh sách môn học kỳ**), `CourseRegistration` fallback parity, and cooldown-throttled QLDTTX live refresh.
3. **Tiến Độ Học Tập LMS**: Instant cached overview + per-course progress list (% complete, completed/total activities, process grade, completion badge, quick LMS course link), quick **Tất cả môn ↔ Môn chưa hoàn thành (<100%)** filter with 100% celebration state, and cooldown-throttled LMS live refresh.
4. **Role-Based Lookup & Auditability**: Private 1-1 chat enforcement; **Admin** may look up synced Exam/Timetable/LMS data for any student by `maSV`; **Class Monitor** may look up synced Exam/Timetable/LMS data for students in their managed class (`maLop`) only; regular **Students** are restricted to self-only. All queries, refreshes, and lookups are audited via `ActivityLog`.

## Technical Context

**Language/Version**: TypeScript ~5.8.2 (strict), Node.js 20+, Next.js 16.3.1 (App Router), React 19.0.1  
**Primary Dependencies**: Prisma 6.19.3 (`@prisma/client`), existing external-portal & reminders server services, Node built-in test runner (`node:test`, `node:assert/strict`) via `tsx`  
**Storage**: Existing PostgreSQL tables via Prisma ORM (`User`, `Student`, `ExternalAccount`, `StudentQldtExamRecord`, `ExamBatch`, `ExamRecord`, `StudentTimetableRecord`, `CourseRegistration`, `ReminderItem`, `ReminderParticipant`, `StudentLmsRecord`, `ActivityLog`) — **zero migrations required**  
**Testing**: `npx tsx --test tests/chatbot/*.test.ts` (unit & engine integration tests with dependency injection), `npm run lint` (`tsc --noEmit`), and full `npx tsx --test tests/**/*.test.ts`  
**Target Platform**: Next.js full-stack server serving Telegram Bot API (`api.telegram.org`) & Zalo Bot Platform (`bot-api.zapps.me`) webhooks + Web Profile Chatbot settings UI  
**Project Type**: Full-stack Next.js monolith with feature-sliced domain modules (`src/features/chatbot/server/*`)  
**Performance Goals**: <3s p95 response time for cached Exam, Timetable, and LMS lookups (direct DB cache read without blocking external HTTP calls); safe multi-part message chunking (<=3800 chars Telegram, <=1800 chars Zalo)  
**Constraints**: Strict GMT+7 (`Asia/Ho_Chi_Minh`) date/time calculations; strict 1-1 private chat privacy; Admin (all students) & Class Monitor (own `maLop` only) read-only synced lookups without leaking out-of-class existence; per-user per-resource refresh cooldown (default 5 min) preserving cached data on portal failures; 0% regression on Phase 1 chatbot & notification flows  
**Scale/Scope**: Thousands of students; modular server architecture keeping each new file concise (<300 lines) and independently testable

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- `.specify/memory/constitution.md` is an unfilled template (no ratified project constitution). Applying repository engineering standards: single-responsibility modular files, strict TypeScript typing, zero secret exposure in logs/replies, dependency injection for deterministic testing, and full regression validation.
- **Post-Design Re-Check**: PASS — zero DB migrations, zero breaking changes to Phase 1 commands/API keys/notifications, clean module extraction (`menuRenderer.ts`, `academicHandlers.ts`, `accessScopeService.ts`, `refreshCooldown.ts`, `vietnamDateUtils.ts`, and 3 dedicated formatters) prevents `chatbotEngine.ts` bloat and guarantees isolated testability.

## Project Structure

### Documentation (this feature)

```text
specs/015-chatbot-exam-schedule-lms/
├── spec.md                                      # Clarified feature specification (5 clarifications integrated)
├── plan.md                                      # This file
├── research.md                                  # Phase 0 technical decisions
├── data-model.md                                # Phase 1 DTOs, source rules, cooldown & RBAC model
├── quickstart.md                                # Phase 1 validation & test guide
├── checklists/
│   └── requirements.md                          # Spec quality checklist (16/16 passing)
├── contracts/
│   └── chatbot-academic-commands.md             # Phase 1 command, callback, menu & RBAC contract
└── tasks.md                                     # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── features/
│   ├── activity-logs/types/
│   │   └── activityLogActions.ts                # Add CHATBOT_QUERY/REFRESH for Exam, Timetable, LMS + LOOKUP_STUDENT_ACADEMIC
│   └── chatbot/
│       ├── server/
│       │   ├── types.ts                         # Extend ChatbotCommandIntent, ResolvedChatbotUser (+maLop), academic types
│       │   ├── constants.ts                     # Add CHATBOT_CALLBACK keys for exam, tkb, lms, refresh & lookup
│       │   ├── vietnamDateUtils.ts              # [NEW] Pure GMT+7 date/time/week & nearest-exam selector utilities
│       │   ├── refreshCooldown.ts               # [NEW] Unified per-user, per-resource portal refresh cooldown tracker
│       │   ├── accessScopeService.ts            # [NEW] Unified Admin (all) & Monitor (same maLop) lookup authorization
│       │   ├── menuRenderer.ts                  # [NEW] Compact 5-button Main Menu, Help & Unlinked guidance renderer
│       │   ├── examScheduleFormatter.ts         # [NEW] Nearest/All Exam formatter (QLDTTX + System separate sources, refresh, lookup)
│       │   ├── timetableFormatter.ts            # [NEW] Today/Upcoming/Week/NextWeek/Subjects + Reminders formatter, refresh, lookup
│       │   ├── lmsProgressFormatter.ts          # [NEW] Synced LMS overview + All/Incomplete filter formatter, refresh, lookup
│       │   ├── academicHandlers.ts              # [NEW] Engine dispatchers & audit logging for Exam, Timetable, LMS & lookups
│       │   ├── channelLinkService.ts            # Include student.maLop in ResolvedChatbotUser
│       │   ├── commandParser.ts                 # Parse exam, tkb, lms, refresh & lookup commands/callbacks
│       │   ├── chatbotEngine.ts                 # Delegate menu rendering & academic intents cleanly
│       │   └── telegramAdapter.ts               # Register /lichthi, /tkb, /lms in setMyCommands
│       └── components/
│           └── UserChatbotSettingsSection.tsx   # Update Command Reference card with new student/monitor/admin commands
└── app/api/chatbot/
    ├── my-config/route.ts                       # Return isMonitor alongside isAdmin for Command Reference UI
    └── webhook/telegram/route.ts                # Generalize callback progress toast text ("Đang cập nhật dữ liệu...")

tests/chatbot/
├── vietnamDateAndAccessScope.test.ts            # [NEW] GMT+7 timezone, nearest exam edge cases, cooldown & Admin/Monitor RBAC tests
├── academicFormatters.test.ts                   # [NEW] Unit tests for Exam, Timetable (+reminders), and LMS formatters & refresh fallback
├── commandParserAndChunker.test.ts              # Extend with new exam, tkb, lms, refresh & lookup command/callback cases
├── chatbotEngine.test.ts                        # Extend with full E2E engine tests for US1–US5, group privacy, Monitor/Admin lookups
└── platformAdapters.test.ts                     # Verify Telegram inline buttons & Zalo quick-command parity for new menus
```

**Structure Decision**: Reuse the established `src/features/chatbot/server/` feature-sliced directory and decompose new academic capabilities into 8 small, single-responsibility server modules so every new file stays under ~300 lines and `chatbotEngine.ts` stays clean and readable.

## Complexity Tracking

No constitution violations or architectural complexity exceptions. All new modules use dependency injection mirroring existing `gradesFormatter.ts` and `chatbotEngine.ts` patterns.
