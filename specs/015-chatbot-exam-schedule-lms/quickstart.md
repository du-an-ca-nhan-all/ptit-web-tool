# Quickstart & Validation Guide: Chatbot Exam Schedule, Timetable & LMS Progress

**Feature**: `015-chatbot-exam-schedule-lms`  
**Date**: 2026-12-30

---

## 1. Prerequisites

- Existing PTIT Web Tool environment with PostgreSQL and Phase 1 Chatbot (`014-telegram-zalo-chatbot`) configured.
- No database migrations are required (`prisma/schema.prisma` is unchanged).
- Node.js 20+ with `npm install` completed.

## 2. Automated Verification Commands

Run the full automated chatbot test suite, TypeScript typecheck, and production build:

```bash
# 1. Run all chatbot unit & integration tests (Phase 1 + Phase 2 academic features)
npx tsx --test tests/chatbot/*.test.ts

# 2. Run all project tests to confirm zero regressions
npx tsx --test tests/**/*.test.ts

# 3. TypeScript static check (lint)
npm run lint

# 4. Production build verification (optional full compile gate)
npm run build
```

## 3. End-to-End Validation Scenarios

### Scenario A — Exam Schedule (Nearest & Full Current, Dual Sources, GMT+7 Edge Cases)
1. Linked student taps **📝 Lịch thi** (or sends `/lichthi` / `3`) on Telegram or Zalo Bot.
   - **Expected**: Nearest upcoming non-postponed exam(s) shown prominently with GMT+7 countdown (all sessions on the nearest date if multiple sessions occur that day; same-day sessions past start time skipped). Sub-buttons shown for **Toàn bộ lịch thi hiện tại**, **Đổi nguồn** (when both QLDTTX and System active batch exist), and **Cập nhật từ cổng trường** (when QLDTTX is linked).
2. Student taps **📋 Toàn bộ lịch thi hiện tại** (`/lichthihientai`).
   - **Expected**: Full active semester/batch list split into upcoming/today vs past exams, postponed exams marked clearly (`⏸️ Hoãn/Không thi`), source & last sync timestamp shown.
3. Unlinked QLDTTX student with active `ExamRecord` taps **📝 Lịch thi**.
   - **Expected**: Automatically renders System active batch exam schedule with guidance to link QLDTTX on web for personal details.
4. Linked QLDTTX student taps **🔄 Cập nhật từ cổng trường** twice within cooldown window.
   - **Expected**: First call pulls latest schedule; second call returns cooldown wait message without hitting portal.

### Scenario B — Timetable & Class Schedule + Active Reminders
1. Linked QLDTTX student taps **📅 Thời khóa biểu** (or sends `/tkb` / `4`).
   - **Expected**: Shows current semester, last sync time, Today's sessions + nearest upcoming sessions (day/date, time & periods, subject, group, room/online link, lecturer) + active reminders in current week, with quick-switch buttons **Hôm nay**, **Tuần này**, **Tuần sau**, **Danh sách môn**, **Cập nhật từ cổng trường**.
2. Switch to **Tuần này**, **Tuần sau**, and **Danh sách môn**; test an empty day/week.
   - **Expected**: Accurate Mon–Sun GMT+7 grouping; empty day/week explicitly states no classes and suggests nearest upcoming session.
3. Unlinked QLDTTX student sends `/tkb`.
   - **Expected**: Friendly Vietnamese notice guiding web QLDTTX portal linking.

### Scenario C — LMS Learning Progress (Overview + Incomplete Filter + Refresh)
1. Linked LMS student taps **🎓 Tiến độ LMS** (or sends `/lms` / `5`).
   - **Expected**: Instant synced summary (enrolled courses, 100% completed courses, completed/remaining activities, last sync time) + per-course progress list (%, completed/total activities, process grade, completion status, quick LMS link).
2. Student taps **⏳ Môn chưa hoàn thành** (`/lms chuaxong`).
   - **Expected**: Shows only courses <100% / with remaining activities sorted by lowest completion first; displays celebration message if 100% complete.
3. Unlinked LMS student sends `/lms`.
   - **Expected**: Friendly Vietnamese notice guiding web LMS account linking.

### Scenario D — Menu Parity, Long Message Chunking & RBAC (Admin / Monitor / Student)
1. Existing linked user opens `/menu` or `/help` on Telegram and Zalo Bot.
   - **Expected**: Immediately sees compact 5-button main menu without re-linking API key; identical data across Telegram, Zalo Bot, and Web; long schedules/course lists auto-chunked cleanly.
2. In private 1-1 chat:
   - **Admin** sends `/lichthisv <maSV>`, `/tkbsv <maSV>`, `/lmssv <maSV>` → returns synced data for any valid student (read-only).
   - **Class Monitor** sends same commands for a **same-class** student → returns synced data for all 3 modules.
   - **Class Monitor** sends same commands for an **out-of-class** student → denied without revealing existence.
   - **Student** sends same commands for another student → denied without revealing existence.
3. Any role (including Admin/Monitor) sends any command in a **group chat** → rejected with private 1-1 chat reminder.
