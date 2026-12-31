# Implementation Plan: Sửa Lỗi Trích Xuất Mã Giảng Viên, Số Điện Thoại Và Làm Sạch Dữ Liệu Giảng Viên Từ Job 7

**Branch**: `018-fix-job7-lecturer-parsing` | **Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/018-fix-job7-lecturer-parsing/spec.md`

## Summary

Fix the root-cause parsing defect in `lecturerSanitizer.ts` where QLDTTX's two-line `gv` format (`"<MA_GV>\n<HO_TEN>"`) paired with `dt_gv` was split on `\n` into two separate codeless records and dropped 100% of phone numbers (`dt_gv`), generating 260 legacy code-only garbage rows in PostgreSQL. Implement format-first multi-line pairing supporting all real lecturer code styles (`KVT100285`, `GV/N-20311`, `OANHNT`, `hungcq`, etc.), reject standalone whitespace-free tokens from `hoTen`, normalize Vietnamese names to Unicode NFC, expand stored-JSON backfill (`CourseRegistration.allCourses` / `semesters[].courses` + colon-less `tkb`), and add an explicit Admin-only **"Dọn bản ghi rác"** button + `POST /api/lecturers/cleanup-garbage` endpoint with confirmation modal and activity logging — while keeping Job 7 per-item result messages unchanged and preserving 100% of Admin manual edits.

## Technical Context

**Language/Version**: TypeScript ~5.8.2, Node.js (Next.js 16.3.1 App Router, React 19.0.1)  
**Primary Dependencies**: Next.js 16, React 19, Prisma Client 6.19.3, Tailwind CSS 4, Lucide React  
**Storage**: PostgreSQL via Prisma (`Lecturer`, `StudentTimetableRecord`, `CourseRegistration`, `ActivityLog` — zero schema migrations needed)  
**Testing**: `node:test` + `node:assert/strict` executed via `npx tsx --test`  
**Target Platform**: Web application (desktop & mobile responsive)  
**Project Type**: Full-stack Next.js feature-first web application  
**Performance Goals**: Pure in-memory parsing in <1ms per timetable; directory load & cleanup under 2s for up to 2,000 lecturers  
**Constraints**: Zero extra external QLDTTX HTTP requests; zero Prisma schema changes; zero regressions to Job 7 student contact/grade sync; strict Admin RBAC on cleanup endpoint; preserve all manually edited lecturer records  
**Scale/Scope**: ~250–2,000 lecturers across multiple academic semesters

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- `.specify/memory/constitution.md` is an unfilled template; no project-specific constitution gates fail.
- Internal engineering guardrails verified:
  - Feature-first module boundaries respected (`src/features/lecturers/**`, `src/app/api/lecturers/**`, `src/features/activity-logs/**`).
  - Zero new npm dependencies; reuses existing `requireAdminLecturerUser`, `logActivity`, `sanitizePhoneNumber`, and `LecturersDirectoryScreen` patterns.
  - Pure, dependency-injected functions (`lecturerSanitizer.ts`, `lecturerRepository.ts`) enable deterministic unit tests without live DB or network calls.
  - Post-Phase 1 design re-check: **PASS** (all contracts and data model decisions stay within existing boundaries with zero schema migration risk).

## Project Structure

### Documentation (this feature)

```text
specs/018-fix-job7-lecturer-parsing/
├── spec.md                                              # Clarified feature specification
├── plan.md                                              # This file (/speckit-plan output)
├── research.md                                          # Phase 0 root-cause & technical decisions
├── data-model.md                                        # Phase 1 entity rules & state transitions
├── quickstart.md                                        # Phase 1 validation & test guide
├── contracts/
│   └── lecturers-parsing-and-cleanup-contract.md        # Phase 1 parser, API & UI contracts
├── checklists/
│   └── requirements.md                                  # Spec quality checklist (16/16 pass)
└── tasks.md                                             # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── app/
│   └── api/
│       └── lecturers/
│           └── cleanup-garbage/
│               └── route.ts                             # NEW: Admin-only POST /api/lecturers/cleanup-garbage
└── features/
    ├── activity-logs/
    │   └── types/
    │       └── activityLogActions.ts                    # EDIT: Add CLEANUP_GARBAGE_LECTURERS action
    └── lecturers/
        ├── types/
        │   └── lecturer.types.ts                        # EDIT: Add garbageCount & LecturerCleanupGarbageResult
        ├── server/
        │   ├── lecturerSanitizer.ts                     # EDIT: Format-first multi-line pairing, NFC, single-token guard, stored JSON expansion, colon-less tkb
        │   ├── lecturerRepository.ts                    # EDIT: NFC hoTen upgrade guard + cleanupGarbageLecturers()
        │   └── lecturerQueryService.ts                  # EDIT: Compute stats.garbageCount cleanly in filterAndSortLecturers
        └── components/
            ├── LecturerCleanupModal.tsx                 # NEW: Confirmation modal for Admin garbage cleanup
            └── LecturersDirectoryScreen.tsx             # EDIT: Add Admin-only "Dọn bản ghi rác" button & modal integration

tests/
└── lecturers/
    ├── lecturerSanitizerAndRepository.test.ts           # EDIT: Comprehensive tests for format-first parsing, all code styles, backfill shapes, NFC & cleanup
    └── lecturerQueryExportAndJob7.test.ts               # EDIT: Real QLDTTX 2-line Job 7 test, garbageCount stats & cleanup RBAC test
```

**Structure Decision**: Reuse the existing `src/features/lecturers/` feature-first vertical slice and `src/app/api/lecturers/` App Router hierarchy. Extract the confirmation modal into a focused `LecturerCleanupModal.tsx` component so `LecturersDirectoryScreen.tsx` stays readable and modular.

## Complexity Tracking

No constitution violations; no complexity justifications required.
