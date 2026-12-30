# Tasks: Mở Rộng Chatbot Tra Cứu Lịch Thi, Thời Khóa Biểu & Tiến Độ LMS

**Input**: Design documents from `/specs/015-chatbot-exam-schedule-lms/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/chatbot-academic-commands.md`, `quickstart.md`

**Tests**: Included as dedicated unit & integration test tasks under `tests/chatbot/` using Node.js built-in test runner (`npx tsx --test`) per `plan.md` & `quickstart.md`.

**Organization**: Tasks are grouped by User Story (`US1`–`US5`) so each story is independently implementable, testable, and verifiable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (`[US1]`..`[US5]`) for story phases only
- Every task includes exact repository file paths

---

## Phase 1: Setup (Shared Constants, Types & Audit Actions)

**Purpose**: Extend shared chatbot types, callback keys, and activity-log action constants before building foundational helpers and story modules.

- [X] T001 [P] Add new chatbot academic audit action constants (`CHATBOT_QUERY_EXAM_SCHEDULE`, `CHATBOT_REFRESH_EXAM_SCHEDULE`, `CHATBOT_QUERY_TIMETABLE`, `CHATBOT_REFRESH_TIMETABLE`, `CHATBOT_QUERY_LMS_PROGRESS`, `CHATBOT_REFRESH_LMS_PROGRESS`, `CHATBOT_LOOKUP_STUDENT_ACADEMIC`) in `src/features/activity-logs/types/activityLogActions.ts`
- [X] T002 [P] Extend chatbot domain types (`ChatbotExamSource`, `ChatbotExamView`, `ChatbotTimetableView`, `ChatbotLmsFilter`, `ChatbotRefreshResource`, `ResolvedChatbotUser.maLop`, and new `ChatbotCommandIntent` union members) in `src/features/chatbot/server/types.ts`
- [X] T003 [P] Add new `CHATBOT_CALLBACK` constants for exam schedule, timetable, LMS progress, portal refreshes, and Admin/Monitor student lookups in `src/features/chatbot/server/constants.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core shared server utilities (GMT+7 date/time engine, unified refresh cooldown tracker, Admin/Monitor access scope guard, user `maLop` resolution, and command/callback parser) required by all user stories.

**⚠️ CRITICAL**: Complete Phase 2 before implementing user story formatters and engine handlers.

- [X] T004 [P] Create pure Vietnam timezone (GMT+7) date/time, Monday–Sunday week range, `daysUntil`, and nearest-exam selection utilities in `src/features/chatbot/server/vietnamDateUtils.ts`
- [X] T005 [P] Create unified per-user, per-resource refresh cooldown tracker (`checkPortalRefreshCooldown`, `recordPortalRefreshAttempt`, `resetPortalRefreshCooldowns`) in `src/features/chatbot/server/refreshCooldown.ts`
- [X] T006 [P] Create unified Admin (any student) and Class Monitor (managed `maLop` only) read-only student lookup authorization helper in `src/features/chatbot/server/accessScopeService.ts`
- [X] T007 Update `resolveLinkedChatbotUser` and its Prisma query/types to include `student.maLop` on `ResolvedChatbotUser` in `src/features/chatbot/server/channelLinkService.ts`
- [X] T008 Extend `parseChatbotCallback` and `parseChatbotInput` to parse all Exam Schedule, Timetable, LMS Progress, live refresh, and Admin/Monitor lookup commands/callbacks per `contracts/chatbot-academic-commands.md` in `src/features/chatbot/server/commandParser.ts`
- [X] T009 [P] Write unit tests covering GMT+7 midnight/same-day/postponed nearest-exam edge cases, Monday–Sunday week boundaries, refresh cooldown windows, and Admin/Monitor/Student RBAC scope in `tests/chatbot/vietnamDateAndAccessScope.test.ts`

**Checkpoint**: Foundation utilities, parser, and RBAC scope are implemented and tested — User Stories 1–5 can now proceed.

---

## Phase 3: User Story 1 - Tra cứu lịch thi sắp tới gần nhất và lịch thi hiện tại qua chatbot (Priority: P1) 🎯 MVP

**Goal**: Enable linked users to view their nearest upcoming non-postponed exam(s) (GMT+7) on tapping **Lịch thi**, switch to the full current exam schedule (upcoming vs past, postponed flags, warnings), toggle cleanly between separate QLDTTX and System Active Batch sources (auto-falling back to System batch when QLDTTX is unlinked/empty), and refresh QLDTTX exam data with cooldown.

**Independent Test**: Verified via unit tests in `tests/chatbot/academicFormatters.test.ts` and engine tests in `tests/chatbot/chatbotEngine.test.ts` covering nearest multi-session same-day exams, past same-day start times, postponed exclusion, QLDTTX vs System separate-source priority & switch, unlinked QLDTTX fallback to System batch, and cooldown-protected refresh preserving cached data on error.

### Implementation for User Story 1

- [X] T010 [P] [US1] Implement `examScheduleFormatter.ts` (`buildSelfExamScheduleReply`, `buildLookupStudentExamReply`) with separate QLDTTX & System Active Batch loading (cached-first DB read, auto-fallback, source switch buttons, GMT+7 nearest-exam selection, full schedule split into upcoming/past, postponed & banned-exam badges, and throttled live QLDTTX refresh) in `src/features/chatbot/server/examScheduleFormatter.ts`
- [X] T011 [US1] Add Exam Schedule unit test cases (nearest multi-session day, passed same-day session, postponed exclusion, separate-source switching, unlinked fallback, live refresh cooldown & error fallback) in `tests/chatbot/academicFormatters.test.ts`

**Checkpoint**: User Story 1 exam schedule formatter is complete and independently verified.

---

## Phase 4: User Story 2 - Tra cứu Thời Khóa Biểu & Lịch Học qua chatbot (Priority: P1)

**Goal**: Enable linked users to view their current semester timetable defaulting to **Today & Nearest Upcoming** enriched with active academic reminders, switch quickly across **Hôm nay**, **Tuần này** (Mon–Sun GMT+7), **Tuần sau**, and **Danh sách môn học kỳ**, fall back consistently to `CourseRegistration` when detailed timetable cache is missing, and refresh QLDTTX timetable with cooldown.

**Independent Test**: Verified via unit tests in `tests/chatbot/academicFormatters.test.ts` covering default Today & Upcoming + active reminders, Today empty-day suggestion, This Week / Next Week Mon–Sun grouping, Semester Subjects summary, unlinked QLDTTX guidance, and cooldown-protected live refresh preserving cached data on error.

### Implementation for User Story 2

- [X] T012 [P] [US2] Implement `timetableFormatter.ts` (`buildSelfTimetableReply`, `buildLookupStudentTimetableReply`) supporting `DEFAULT`, `TODAY`, `WEEK`, `NEXT_WEEK`, and `SUBJECTS` views, active `ReminderItem` integration on Today/Default/Week, empty-day/week next-session suggestions, `CourseRegistration` fallback, unlinked QLDTTX guidance, and throttled live QLDTTX refresh in `src/features/chatbot/server/timetableFormatter.ts`
- [X] T013 [US2] Add Timetable & Reminders unit test cases (default view + reminders, empty today suggestion, Mon–Sun week/next-week grouping, subjects summary, unlinked QLDTTX notice, live refresh cooldown & error fallback) in `tests/chatbot/academicFormatters.test.ts`

**Checkpoint**: User Story 2 timetable formatter is complete and independently verified.

---

## Phase 5: User Story 3 - Tra cứu Tiến Độ Học Tập LMS qua chatbot (Priority: P1)

**Goal**: Enable linked LMS users to view instant synced LMS overview stats (enrolled, 100% completed, completed/remaining activities, last sync) and concise per-course progress list (%, completed/total activities, process grade, completion status, quick LMS link), filter between **Tất cả môn** and **Môn chưa hoàn thành (<100%)** with 100% celebration state, and refresh LMS data with cooldown.

**Independent Test**: Verified via unit tests in `tests/chatbot/academicFormatters.test.ts` covering overview + course list formatting, incomplete filter ordering, 100% celebration state, unlinked LMS guidance, and cooldown-protected live refresh preserving cached data on error.

### Implementation for User Story 3

- [X] T014 [P] [US3] Implement `lmsProgressFormatter.ts` (`buildSelfLmsProgressReply`, `buildLookupStudentLmsReply`) reading cached `StudentLmsRecord` instantaneously, rendering stats + per-course progress with quick LMS links, supporting `ALL` vs `INCOMPLETE` filter + 100% completion celebration, unlinked LMS guidance, and throttled live LMS refresh in `src/features/chatbot/server/lmsProgressFormatter.ts`
- [X] T015 [US3] Add LMS Progress unit test cases (summary + per-course formatting with process grade & link, incomplete filter sorting, 100% celebration message, unlinked LMS guidance, live refresh cooldown & error fallback) in `tests/chatbot/academicFormatters.test.ts`

**Checkpoint**: All three P1 core academic formatters (Exam, Timetable, LMS) are complete and independently unit-tested.

---

## Phase 6: User Story 4 - Tích hợp mượt mà vào Menu chính, Trợ giúp và đồng nhất trải nghiệm Telegram & Zalo Bot (Priority: P2)

**Goal**: Update the compact 5-button Main Menu, Help/Welcome/Unknown messages, Telegram `setMyCommands`, Telegram progress callback notice, and Web Profile Command Reference UI so existing linked users immediately discover and use all 5 capabilities identically across Telegram and Zalo Bot with clean multi-part chunking.

**Independent Test**: Verified via `tests/chatbot/commandParserAndChunker.test.ts`, `tests/chatbot/platformAdapters.test.ts`, and `tests/chatbot/chatbotEngine.test.ts` confirming compact 5-button menu layout, identical content across Telegram inline buttons and Zalo quick-command hints, safe chunking for long schedules/LMS lists, and zero re-linking needed.

### Implementation for User Story 4

- [X] T016 [P] [US4] Extract and update Main Menu (compact 5 primary buttons), Unlinked Guidance, Linked Menu/Help (conditionally displaying Student, Class Monitor, and Admin commands), and Unknown/Unsupported reply builders in `src/features/chatbot/server/menuRenderer.ts`
- [X] T017 [P] [US4] Update Telegram `setMyCommands` registration to include `/lichthi`, `/tkb`, `/lms` in `src/features/chatbot/server/telegramAdapter.ts`
- [X] T018 [P] [US4] Generalize Telegram webhook live-refresh callback toast text (`Đang cập nhật dữ liệu...`) in `src/app/api/chatbot/webhook/telegram/route.ts`
- [X] T019 [P] [US4] Return `isMonitor` alongside `isAdmin` in `GET /api/chatbot/my-config` in `src/app/api/chatbot/my-config/route.ts`
- [X] T020 [US4] Update the Web Profile Chatbot Command Reference card to document `/lichthi`, `/tkb`, `/lms`, refresh commands, and Monitor/Admin lookup commands in `src/features/chatbot/components/UserChatbotSettingsSection.tsx`

**Checkpoint**: Menu, help copy, Telegram slash menu, and Web Profile command reference are unified and consistent across platforms.

---

## Phase 7: User Story 5 - Bảo mật, phân quyền và hỗ trợ Quản trị viên & Lớp trưởng tra cứu theo Mã sinh viên (Priority: P2)

**Goal**: Wire all new academic self-queries, live refreshes, and read-only Admin/Monitor lookups by `maSV` into `chatbotEngine.ts` via `academicHandlers.ts`, strictly enforcing private 1-1 chat guards, active account checks, Admin (any student) and Class Monitor (same `maLop` only) authorization without out-of-class leakage, Admin-without-student-profile guidance, and complete `ActivityLog` auditing.

**Independent Test**: Verified via comprehensive end-to-end engine tests in `tests/chatbot/chatbotEngine.test.ts` covering private 1-1 enforcement, group chat rejection, locked/unlinked rejection, Admin lookup for any student, Monitor same-class lookup (Exam, Timetable, LMS), Monitor out-of-class denial without leakage, Student other-`maSV` denial without leakage, and audit log emission without secrets.

### Implementation for User Story 5

- [X] T021 [US5] Implement `academicHandlers.ts` (`handleAcademicChatbotIntent`) dispatching Exam Schedule, Timetable, LMS Progress, live refreshes, and Admin/Monitor lookups with RBAC checks via `accessScopeService.ts` and `ActivityLog` auditing in `src/features/chatbot/server/academicHandlers.ts`
- [X] T022 [US5] Wire `menuRenderer.ts` and `academicHandlers.ts` (plus injectable `ChatbotEngineDeps` extensions) into `handleChatbotEvent` and update group-chat privacy copy in `src/features/chatbot/server/chatbotEngine.ts`
- [X] T023 [P] [US5] Extend command/callback parser and chunking tests with all new Exam, Timetable, LMS, refresh, and lookup triggers in `tests/chatbot/commandParserAndChunker.test.ts`
- [X] T024 [P] [US5] Extend platform adapter tests to confirm Telegram inline keyboards and Zalo quick-command formatting for the updated 5-button menu and academic sub-menus in `tests/chatbot/platformAdapters.test.ts`
- [X] T025 [US5] Extend E2E engine tests covering US1–US5 (self Exam/Timetable/LMS + refresh, Admin lookup any student, Monitor lookup same-class vs out-of-class denial, Student lookup denial, group chat block, Admin-without-student hint, and audit log checks) in `tests/chatbot/chatbotEngine.test.ts`

**Checkpoint**: All 5 user stories are wired end-to-end with strict security/RBAC enforcement and automated tests.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Final static analysis, full regression test execution, build validation, and quickstart verification across the repository.

- [X] T026 Run full chatbot and repository test suites (`npx tsx --test tests/chatbot/*.test.ts` and `npx tsx --test tests/**/*.test.ts`) and fix any failures or regressions
- [X] T027 Run TypeScript static analysis (`npm run lint`) and verify zero type errors across all modified and new files
- [X] T028 Run production build verification (`npm run build`) and verify all quickstart validation criteria in `specs/015-chatbot-exam-schedule-lms/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup — T001–T003)**: No dependencies — all 3 tasks run in parallel.
- **Phase 2 (Foundational — T004–T009)**: Depends on Phase 1. T004, T005, T006 can run in parallel; T007 and T008 depend on T002–T003; T009 tests T004–T006.
- **Phases 3, 4, 5 (US1, US2, US3 — T010–T015)**: All depend on Phase 2 completion and are mutually independent (T010, T012, T014 can run in parallel!).
- **Phase 6 (US4 — T016–T020)**: Depends on Phase 1–2; T016, T017, T018, T019 can run in parallel; T020 depends on T019.
- **Phase 7 (US5 — T021–T025)**: T021–T022 depend on Phases 3–6 (`examScheduleFormatter`, `timetableFormatter`, `lmsProgressFormatter`, `menuRenderer`, `accessScopeService`); T023–T025 validate end-to-end.
- **Phase 8 (Polish — T026–T028)**: Depends on all implementation and test tasks completing cleanly.

### Parallel Execution Examples

```bash
# Phase 1 parallel batch:
T001 (activityLogActions.ts) || T002 (types.ts) || T003 (constants.ts)

# Phase 2 parallel batch:
T004 (vietnamDateUtils.ts) || T005 (refreshCooldown.ts) || T006 (accessScopeService.ts) || T007 (channelLinkService.ts)

# Phases 3–5 P1 formatters parallel batch:
T010 (examScheduleFormatter.ts) || T012 (timetableFormatter.ts) || T014 (lmsProgressFormatter.ts)

# Phase 6 UI & adapter parallel batch:
T016 (menuRenderer.ts) || T017 (telegramAdapter.ts) || T018 (telegram/route.ts) || T019 (my-config/route.ts)
```

### Implementation Strategy

- **MVP Increment**: Completing Phases 1–3 + wiring US1 delivers nearest & current exam schedule lookup immediately.
- **Full Feature Delivery**: Execute Phases 1 → 2 → (3, 4, 5 in parallel) → 6 → 7 → 8 sequentially with batched parallel file edits per phase, marking every completed task `[X]` in this file.
