# Tasks: Menu Nút Bấm Chatbot Theo Vai Trò (Sinh Viên, Lớp Trưởng, Quản Trị Viên)

**Input**: Design documents from `/specs/017-chatbot-role-based-menus/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/chatbot-role-menus.md`, `quickstart.md`

**Organization**: Tasks are grouped by user story (`US1`–`US4`) to enable independent implementation and verification, plus Foundational infrastructure and final Polish / Verification.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Exact file paths included in every task description.

---

## Phase 1: Setup (Shared Types & Callback Constants)

**Purpose**: Extend shared chatbot types and callback constants required across all role-based menu, class picker, pending lookup, and Telegram per-chat command sync flows.

- [X] T001 Extend chatbot runtime types (`ChatbotPendingLookupAction`, `ChatbotLookupScope`, `ChatbotRoleContext`, `ChatbotTelegramCommandSync`, `telegramCommandSync` on `ChatbotReply`, and new `ChatbotCommandIntent` variants for role menus, class picker, prompt lookup, and cancel) in `src/features/chatbot/server/types.ts`
- [X] T002 [P] Add new role-menu, class-picker, prompt-lookup, and cancel `CHATBOT_CALLBACK` constants plus pending lookup TTL (5 minutes), class picker page size (8), and quick-search suggestion cap (8) in `src/features/chatbot/server/constants.ts`

---

## Phase 2: Foundational (Blocking Core Stores & Parser Infrastructure)

**Purpose**: Core infrastructure that all user stories depend on before story-specific behavior can be wired.

**⚠️ CRITICAL**: Complete this phase before executing user story integration in `chatbotEngine.ts`.

- [X] T003 [P] Create per-`(platform, externalUserId)` 5-minute TTL pending lookup store (`setPendingLookup`, `getPendingLookup`, `clearPendingLookup`, `resetAllPendingLookupsForTest`) in `src/features/chatbot/server/pendingLookupStore.ts`
- [X] T004 [P] Update callback and text command parser to parse `cb:role:monitor`, `cb:role:admin`, `cb:mon_class:<page>`, `cb:mon_pick:<maSV>:<page>`, `cb:prompt:<adm|mon>:<action>`, `cb:cancel_pending` and equivalent text aliases (`/menu_loptruong`, `/menu_admin`, `/lop_sv`, `/chon_sv`, `/tim_sv`, `/tim_diem`, `/tim_lichthi`, `/tim_tkb`, `/tim_lms`, `/huy`) while keeping 100% backward compatibility in `src/features/chatbot/server/commandParser.ts`

**Checkpoint**: Foundational state store and parser ready — user story implementations can proceed.

---

## Phase 3: User Story 1 - Menu nút bấm động theo vai trò & đồng bộ nút `/` Telegram (Priority: P1) 🎯 MVP

**Goal**: Main Menu buttons dynamically reflect the user's exact role combination (Student-only, Student+Monitor, Student+Admin, or all 3 roles) on Telegram & Zalo Bot, and Telegram's bottom-left `/` command menu syncs per-chat via `setMyCommands` and resets via `deleteMyCommands` on unlink/revocation/lockout.

**Independent Test**: Open `/menu` for all 4 role combinations and verify inline buttons + `telegramCommandSync` metadata; test `buildTelegramCommandsForRole`, `syncTelegramChatCommands`, and `resetTelegramChatCommands` payloads.

- [X] T005 [P] [US1] Update `buildMainMenuButtons(roles)` to dynamically append `📋 Menu Lớp trưởng` (with `maLop` if present) and/or `🛡️ Menu Quản trị viên` rows, and emit `telegramCommandSync: { mode: 'SYNC', isAdmin, isMonitor }` from `buildLinkedMenuReply` in `src/features/chatbot/server/menuRenderer.ts`
- [X] T006 [P] [US1] Implement `buildTelegramCommandsForRole`, `syncTelegramChatCommands` (`setMyCommands` with `scope: { type: 'chat', chat_id }`), and `resetTelegramChatCommands` (`deleteMyCommands` with `scope: { type: 'chat', chat_id }`) in `src/features/chatbot/server/telegramAdapter.ts`
- [X] T007 [US1] Trigger best-effort per-chat `syncTelegramChatCommands` / `resetTelegramChatCommands` when `event.isPrivateChat && reply.telegramCommandSync` is present in `src/app/api/chatbot/webhook/telegram/route.ts`

**Checkpoint**: User Story 1 complete — Main Menu buttons and Telegram per-chat `/` menu adapt dynamically across all 4 role combinations.

---

## Phase 4: User Story 2 - Trải nghiệm bấm nút tra cứu không cần gõ cú pháp lệnh cho Quản trị viên (Priority: P1)

**Goal**: Admin clicks `🛡️ Menu Quản trị viên` → sees all 5 Admin lookup buttons → clicks any lookup to enter pending input mode → types exact `Mã SV` OR Vietnamese name / partial `Mã SV` (getting immediate result or up to 8 clickable student buttons) → receives result with 1-tap cross-navigation buttons across all 5 sections of that student.

**Independent Test**: Simulate Admin clicking `cb:role:admin` → `cb:prompt:adm:grades` → submitting `B25DTCN001` or accent-insensitive name `"nguyen"` → verify 8-button picker or direct result with 5-section quick-nav buttons (`Hồ sơ`, `Điểm`, `Lịch thi`, `TKB`, `LMS`) and `🔍 Tra cứu SV khác`.

- [X] T008 [US2] Implement `buildAdminMenuReply`, `buildPendingLookupPromptReply`, `searchStudentsForPendingLookup` (exact `maSV` + accent-insensitive name/partial `maSV` within scope returning up to 8 clickable buttons), and shared `buildStudentLookupQuickNavButtons` in `src/features/chatbot/server/roleMenuService.ts`
- [X] T009 [P] [US2] Update `buildAdminStudentProfileReply` to attach 1-tap cross-navigation buttons (Điểm, Lịch thi, TKB, LMS, Tra cứu SV khác, Menu Admin, Menu chính) via `buildStudentLookupQuickNavButtons` in `src/features/chatbot/server/profileFormatter.ts`
- [X] T010 [P] [US2] Update `buildAdminStudentGradesReply` to attach 1-tap cross-navigation buttons (Hồ sơ, Lịch thi, TKB, LMS, Tra cứu SV khác, Menu Admin, Menu chính) via `buildStudentLookupQuickNavButtons` in `src/features/chatbot/server/gradesFormatter.ts`

**Checkpoint**: Admin sub-menu, quick search, and Admin Profile/Grades 1-tap cross-navigation ready.

---

## Phase 5: User Story 3 - Trải nghiệm bấm nút tra cứu thành viên lớp cho Lớp trưởng không cần gõ lệnh tay (Priority: P1)

**Goal**: Class Monitor clicks `📋 Menu Lớp trưởng` → sees managed class name + 4 Monitor buttons (`👥 Chọn sinh viên trong lớp`, Lịch thi, TKB, LMS; never Hồ sơ/Điểm) → can paginate through `DANG_HOC` students in their class (8/page) or use quick search strictly scoped to their `maLop`, and navigate 1-tap across Lịch thi / TKB / LMS of the chosen classmate.

**Independent Test**: Simulate Class Monitor clicking `cb:role:monitor` → `cb:mon_class:1` on a 105-student class (verify pagination & A→Z sorting) → `cb:mon_pick:<maSV>:1` → verify 3 permitted buttons (5 if also Admin); verify out-of-class search never leaks student existence.

- [X] T011 [US3] Implement `buildMonitorMenuReply` (including missing `maLop` guidance), `buildMonitorClassMembersReply` (`DANG_HOC` students in `maLop`, Vietnamese A→Z sort, 8/page with Prev/Next), and `buildMonitorSelectedStudentReply` (3 Monitor buttons + Admin Hồ sơ/Điểm if `isAdmin`) in `src/features/chatbot/server/roleMenuService.ts`
- [X] T012 [P] [US3] Update `buildLookupStudentExamReply` to accept optional `callerRoles` and attach role-appropriate 1-tap cross-navigation buttons via `buildStudentLookupQuickNavButtons` in `src/features/chatbot/server/examScheduleFormatter.ts`
- [X] T013 [P] [US3] Update `buildLookupStudentTimetableReply` to accept optional `callerRoles` and attach role-appropriate 1-tap cross-navigation buttons via `buildStudentLookupQuickNavButtons` in `src/features/chatbot/server/timetableFormatter.ts`
- [X] T014 [P] [US3] Update `buildLookupStudentLmsReply` to accept optional `callerRoles` and attach role-appropriate 1-tap cross-navigation buttons via `buildStudentLookupQuickNavButtons` in `src/features/chatbot/server/lmsProgressFormatter.ts`
- [X] T015 [US3] Pass `callerRoles: { isAdmin: user.isAdmin, isMonitor: user.isMonitor }` into Exam/Timetable/LMS lookup formatters and return role-aware menu buttons on RBAC denials in `src/features/chatbot/server/academicHandlers.ts`

**Checkpoint**: Class Monitor sub-menu, paginated class picker, and Exam/TKB/LMS 1-tap cross-navigation complete.

---

## Phase 6: User Story 4 - Bảo mật phân quyền nghiêm ngặt, đồng nhất Telegram & Zalo Bot và tương thích lệnh gõ tay (Priority: P2)

**Goal**: Wire all role sub-menus, class member picker, pending lookup lifecycle (5-min TTL, overwrite, cancel, clear on any valid command/unlink/revocation/lockout), server-side RBAC re-verification on every interaction, and Telegram `RESET` command sync in `chatbotEngine.ts`, ensuring 100% Telegram/Zalo parity and zero regression.

**Independent Test**: Verify regular Student clicking stale `cb:role:admin` / `cb:role:monitor` / `cb:mon_class:1` / `cb:prompt:*` is denied and synced back to Student menu; verify pending lookup expires after 5 minutes, clears on `/huy` or `/info`, and works identically on Zalo Bot.

- [X] T016 [US4] Wire role sub-menus, Monitor class picker & member selection, pending lookup prompt/cancel/query resolution, server-side RBAC re-verification, pending state cleanup on command/unlink/revoked/inactive, and `telegramCommandSync` (`SYNC`/`RESET`) in `src/features/chatbot/server/chatbotEngine.ts`

**Checkpoint**: Full end-to-end engine integration complete with strict server-side RBAC and cross-platform parity.

---

## Phase 7: Polish, Comprehensive Tests & Verification

**Purpose**: Add thorough unit & integration tests across all 4 user stories, edge cases, and security boundaries, then validate the entire repository with tests, lint, and production build.

- [X] T017 [P] Create comprehensive test suite covering 4 role menu combos, Admin & Monitor sub-menus, >100-student class pagination, quick search (exact `maSV`, Vietnamese accent-insensitive name, 8-button cap, zero out-of-class leakage), 1-tap cross-navigation, pending lookup 5-min TTL/cancel/override, and RBAC denial in `tests/chatbot/roleMenusAndPendingLookup.test.ts`
- [X] T018 [P] Extend parser tests for new role-menu, class-picker, prompt-lookup, and cancel callbacks & text aliases in `tests/chatbot/commandParserAndChunker.test.ts`
- [X] T019 [P] Extend adapter tests for `buildTelegramCommandsForRole` (all 4 role combos), `syncTelegramChatCommands`, `resetTelegramChatCommands`, and Zalo quick-command hints on role menus in `tests/chatbot/platformAdapters.test.ts`
- [X] T020 Extend end-to-end engine tests for role-based menu buttons, pending lookup E2E flows, RBAC revocation handling, Zalo parity, and `telegramCommandSync` flags in `tests/chatbot/chatbotEngine.test.ts`
- [X] T021 Run `npx tsx --test tests/chatbot/*.test.ts`, `npx tsx --test tests/**/*.test.ts`, `npm run lint`, and `npm run build` and resolve any warnings/errors to confirm 100% green build

---

## Dependencies & Execution Order

- **Phase 1 (T001–T002)** → blocks **Phase 2 (T003–T004)** and all subsequent phases.
- **Phase 2 (T003–T004)** → blocks **Phase 3 (T005–T007)**, **Phase 4 (T008–T010)**, **Phase 5 (T011–T015)**, and **Phase 6 (T016)**.
- **T008 & T011** both build `src/features/chatbot/server/roleMenuService.ts` and can be authored cohesively together.
- **T009, T010, T012, T013, T014** modify independent formatter files and can run in parallel once `buildStudentLookupQuickNavButtons` is exported from `roleMenuService.ts`.
- **Phase 6 (T016)** integrates all modules into `chatbotEngine.ts`.
- **Phase 7 (T017–T020)** tests run in parallel after T016, followed by **T021** full verification.

## Parallel Execution Examples

- **Batch A**: `T001` (`types.ts`) + `T002` (`constants.ts`) + `T003` (`pendingLookupStore.ts`)
- **Batch B**: `T004` (`commandParser.ts`) + `T005` (`menuRenderer.ts`) + `T006` (`telegramAdapter.ts`) + `T007` (`webhook/telegram/route.ts`) + `T008/T011` (`roleMenuService.ts`)
- **Batch C**: `T009` (`profileFormatter.ts`) + `T010` (`gradesFormatter.ts`) + `T012` (`examScheduleFormatter.ts`) + `T013` (`timetableFormatter.ts`) + `T014` (`lmsProgressFormatter.ts`) + `T015` (`academicHandlers.ts`)
- **Batch D**: `T016` (`chatbotEngine.ts`)
- **Batch E**: `T017` + `T018` + `T019` + `T020` → `T021`

## Implementation Strategy

- **MVP First**: Complete Phases 1–3 (`T001`–`T007`) to immediately deliver role-aware Main Menu buttons and Telegram per-chat `/` command menu sync.
- **Incremental Delivery**: Add Admin quick lookup & cross-navigation (Phase 4), Monitor class picker & scoped lookup (Phase 5), full engine RBAC + Zalo parity integration (Phase 6), and exhaustive automated test coverage (Phase 7).
