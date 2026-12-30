# Phase 0 Technical Research: Mở Rộng Chatbot Tra Cứu Lịch Thi, Thời Khóa Biểu & Tiến Độ LMS

**Feature**: `015-chatbot-exam-schedule-lms`  
**Date**: 2026-12-30

---

## 1. Dual Exam Schedule Source Resolution (QLDTTX vs System Active Batch)

- **Decision**: Support two strictly separate exam sources (`QLDTTX` personal exam schedule from `StudentQldtExamRecord` / `getStudentQldtExamSchedule`, and `SYSTEM` active exam batch records from `ExamBatch(isActive=true)` + `ExamRecord`), prioritizing `QLDTTX` when the student has a linked QLDTTX account with synced exam records, automatically falling back to `SYSTEM` active batch records when QLDTTX is unlinked or empty, and exposing an explicit source-switch button/command whenever both sources have data (never merging/deduplicating both into one list).
- **Rationale**: Directly implements Clarification Q1 & FR-005. Keeping sources separate guarantees 100% parity with the web UI (which renders QLDTTX personal exam schedule and System Exam Batches as distinct views), avoids ambiguous merge conflicts when room/time formats differ slightly, and mirrors the proven `QLDTTX` ↔ `SLINK` switch UX established in `gradesFormatter.ts`.
- **Alternatives considered**:
  - Smart cross-source deduplication (rejected by user in Q1 — introduces edge-case mismatch ambiguity).
  - QLDTTX-only (rejected — leaves unlinked students unable to check active school exam batches imported by Admin).

## 2. Vietnam Timezone (GMT+7) Date/Time & Nearest Exam Calculation

- **Decision**: Build a pure, injectable-clock utility module (`vietnamDateUtils.ts`) that derives Vietnam calendar dates (`YYYY-MM-DD`), current minutes since midnight (`0..1439`), Monday–Sunday week boundaries, and `daysUntil` using `Asia/Ho_Chi_Minh` (`UTC+7`, fixed offset `+07:00` with no DST). Nearest exam selection excludes postponed exams (`isPostponed === true`), compares `(dateIso, startMinutes)` against current Vietnam time so same-day past sessions are skipped in favor of remaining later sessions on the same day or the next exam day, and returns **all** remaining non-postponed sessions on that nearest exam date sorted ascending by start time.
- **Rationale**: Existing `examNormalizer.ts` uses `new Date().toISOString().slice(0, 10)` (UTC), which shifts the date by 1 day between 00:00 and 06:59 Vietnam time. Computing GMT+7 explicitly with an injectable `now: Date` ensures 100% accuracy for `SC-003` and deterministic unit tests regardless of server timezone.
- **Alternatives considered**:
  - Relying on `upcomingExams` from `examNormalizer.ts` directly (rejected — UTC midnight drift and does not check same-day start time `gioBatDau` or `isPostponed` consistently).

## 3. Cached-First Instant Reads (<3s p95) & Safe Read-Only Other-Student Lookup

- **Decision**: For default read commands (both self and Admin/Monitor lookup), read directly from PostgreSQL cached records (`StudentQldtExamRecord`, `StudentTimetableRecord` with `CourseRegistration` fallback, `StudentLmsRecord`, `ExamBatch` + `ExamRecord`, `ReminderItem`/`ReminderParticipant`) and `ExternalAccount` link status without triggering slow live portal scrapes. Only invoke live portal services (`getStudentQldtExamSchedule(..., { forceRefresh: true })`, `getStudentTimetableCalendar(..., { forceRefresh: true })`, `getOrFetchStudentLmsOverview(..., { forceRefresh: true })`) when the user explicitly requests **Cập nhật từ cổng trường / LMS** for their own linked account, gated by a unified per-user, per-resource cooldown tracker (`refreshCooldown.ts`) reusing `config.gradeRefreshCooldownMinutes` (default 5 minutes).
- **Rationale**: Existing web services (`getStudentTimetableCalendar`, `getStudentQldtExamSchedule`, `getOrFetchStudentLmsOverview`) auto-scrape external portals when cache expires (10 min / 24h), which can take 5–15 seconds or trigger unrequested external portal logins during Admin/Monitor lookup. Reading cached DB records directly guarantees sub-second response times (`SC-001`), preserves prior cached data on portal errors (`FR-010`), and strictly enforces read-only Admin/Monitor lookups (never scraping another student's portal account from chat).
- **Alternatives considered**:
  - Calling existing portal services directly on every query (rejected — violates <3s p95 latency when cache is stale and violates read-only Admin/Monitor constraint).

## 4. Role-Based Lookup Scope for Admin & Class Monitor (`accessScopeService.ts`)

- **Decision**: Extend `ResolvedChatbotUser` (resolved in `channelLinkService.ts`) to include `maLop?: string | null` from `User.student.maLop`. Introduce `accessScopeService.ts` to authorize lookups of `targetMaSV` for the 3 new academic modules (`EXAM`, `TIMETABLE`, `LMS`):
  - **Admin** (`isAdmin === true`): authorized for any `targetMaSV`; returns clear "không tìm thấy hồ sơ sinh viên" if `Student` does not exist.
  - **Class Monitor** (`isMonitor === true`, `!isAdmin`): authorized **only** if `user.maLop` is non-empty and target `Student` exists with `target.maLop.toUpperCase() === user.maLop.toUpperCase()`; otherwise returns a uniform denial message without leaking whether an out-of-class `maSV` exists.
  - **Student** (`!isAdmin && !isMonitor`): always denied without querying target `Student`.
  - Phase 1 commands (`/sv`, `/diemsv`) keep their existing strict Admin-only rule unchanged.
- **Rationale**: Implements Clarification Q4, User Story 5, FR-013, and SC-005 while preserving 100% backward compatibility with Phase 1 (`014-telegram-zalo-chatbot`).
- **Alternatives considered**:
  - Inline role checks in each formatter (rejected — duplicates authorization logic and risks subtle leaks across 3 modules).

## 5. Main Menu Ergonomics & LMS Concise Scope

- **Decision**: Keep the Main Menu compact with **5 primary action buttons** (`Thông tin cá nhân`, `Xem điểm`, `Lịch thi`, `Thời khóa biểu`, `Tiến độ LMS`) plus utility buttons (`Trợ giúp`, `Hủy liên kết`). Tapping **Lịch thi** opens **Lịch thi sắp tới gần nhất** prominently at the top with quick sub-buttons for **Toàn bộ lịch thi hiện tại**, **Đổi nguồn** (when both sources exist), and **Cập nhật từ cổng trường** (when QLDTTX is linked), while supporting direct text/slash commands for both views (`/lichthi`, `/lichthihientai`, `/lichthigan`, etc.). For **Tiến độ LMS**, render synced overview + per-course list (% progress, completed/total activities, process grade, completion status, quick course URL) with a 1-tap filter between **Tất cả môn** and **Môn chưa hoàn thành (<100%)** plus **Cập nhật từ LMS** — omitting live per-course granular activity fetches.
- **Rationale**: Implements Clarifications Q2 & Q5 and keeps Telegram inline keyboards and Zalo quick-command lists clean and readable on mobile screens.
- **Alternatives considered**:
  - 6 primary menu buttons or live LMS section fetching (rejected by user in Q2 & Q5).

## 6. Modular Architecture & File-Size Hygiene

- **Decision**: Decompose new logic into focused, dependency-injected server modules under `src/features/chatbot/server/` (`vietnamDateUtils.ts`, `refreshCooldown.ts`, `accessScopeService.ts`, `menuRenderer.ts`, `examScheduleFormatter.ts`, `timetableFormatter.ts`, `lmsProgressFormatter.ts`, `academicHandlers.ts`) and keep `chatbotEngine.ts` lean by extracting menu rendering and delegating new academic intents to `academicHandlers.ts`. Update Telegram `setMyCommands` in `telegramAdapter.ts`, callback progress notice in `webhook/telegram/route.ts`, `isMonitor` field in `/api/chatbot/my-config/route.ts`, and the Command Reference card in `UserChatbotSettingsSection.tsx`. No Prisma schema migration is required.
- **Rationale**: Prevents `chatbotEngine.ts` (currently 602 lines) from growing further, maintains single responsibility per module (~60–280 lines each), and enables fast, isolated unit tests via `npx tsx --test`.
- **Alternatives considered**:
  - Adding all formatters and handlers inline inside `chatbotEngine.ts` (rejected — would bloat file past 1,200 lines and make testing harder).
