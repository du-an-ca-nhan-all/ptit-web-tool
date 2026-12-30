# Implementation Plan: Thu Thập & Màn Hình Danh Sách Giảng Viên Từ Job 7 (SĐT & Email TKB)

**Branch**: `016-lecturers-directory-job7` | **Date**: 2026-12-30 | **Spec**: [spec.md](file:///Users/le.van.thanh/Documents/project/canhan/ptit-web-tool/specs/016-lecturers-directory-job7/spec.md)

**Input**: Feature specification from `/specs/016-lecturers-directory-job7/spec.md`

## Summary

Extend **Job 7 (`SYNC_CLASSMATE_CONTACTS`)** to automatically extract, normalize, and persist lecturer directory records (**Mã giảng viên**, **Họ và tên**, **Số điện thoại**, **Môn giảng dạy**) from existing QLDTTX semester timetable and course-group responses with zero extra portal calls, backed by a dedicated PostgreSQL `Lecturer` table with two-tier deduplication (by `maGV` when present, fallback by normalized name + phone with automatic code upgrade when a code arrives later) and manual-edit protection. Expose a new **Danh Sách Giảng Viên** navigation menu (`/lecturers`) accessible to **all authenticated users** (Student, Class Monitor, Admin) with search (accent-insensitive Vietnamese + phone + subject), phone filter, sorting, pagination, quick copy/`tel:`, and Admin-only management actions (**Đồng bộ từ dữ liệu TKB đã lưu**, **Chỉnh sửa thủ công Họ tên/SĐT/Ghi chú**, and **Xuất Excel XLSX**).

## Technical Context

**Language/Version**: TypeScript ~5.8.2 (strict), Node.js 20+, Next.js 16.3.1 (App Router), React 19.0.1  
**Primary Dependencies**: Prisma 6.19.3 (`@prisma/client`), Zod 4.4.3, `lucide-react`, Tailwind CSS 4.1.14, existing `src/lib/xlsx-export.ts` (`buildXlsxBuffer`)  
**Storage**: PostgreSQL via Prisma ORM — new additive model `Lecturer` + migration; read reuse of `StudentTimetableRecord` & `CourseRegistration` for Admin backfill; `ActivityLog` for Admin audit actions  
**Testing**: Node.js built-in test runner via `npx tsx --test`, TypeScript static check via `npm run lint`, Next.js production build via `npm run build`  
**Target Platform**: Full-stack Next.js monolith (App Router API routes + responsive Desktop/Mobile UI)  
**Project Type**: Feature-sliced full-stack monolith (`src/features/lecturers/*`, `src/app/api/lecturers/*`, `prisma/*`)  
**Performance Goals**: <2s list/search load up to 2,000 lecturers; zero extra HTTP requests to QLDTTX during Job 7; instant in-DB backfill from stored timetable records  
**Constraints**: Authenticated-only read access (`401` for guests); strict Admin-only guard (`403` for non-Admin) on backfill, edit, and Excel export; preserve Admin manual edits across Job 7 runs; 0% regression on existing Job 7 classmate & grade sync  
**Scale/Scope**: Hundreds to ~2,000 lecturers across semesters; concise modular files (<300 lines each) with dependency-injected services for deterministic testing

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- `.specify/memory/constitution.md` is an unfilled template (no ratified project constitution). Applying repository engineering standards: single-responsibility modular feature slice (`src/features/lecturers/`), additive DB migration, reuse of `sanitizePhoneNumber` & `buildXlsxBuffer`, Zod validation, strict RBAC guards, and comprehensive unit tests.
- **Post-Design Re-Check**: PASS — database change is strictly additive (`Lecturer` table), existing Job 7 flows remain fault-isolated (lecturer extraction errors cannot break classmate or grade sync), and authentication/RBAC boundaries are enforced in both middleware and route handlers.

## Project Structure

### Documentation (this feature)

```text
specs/016-lecturers-directory-job7/
├── spec.md                                      # Clarified feature specification (4 clarifications integrated)
├── plan.md                                      # This file
├── research.md                                  # Phase 0 technical decisions
├── data-model.md                                # Phase 1 Prisma schema, DTOs & dedupe/validation rules
├── quickstart.md                                # Phase 1 migration & validation guide
├── checklists/
│   └── requirements.md                          # Spec quality checklist (16/16 passing)
├── contracts/
│   └── lecturers-api-and-sync.md                # Phase 1 REST API, navigation & RBAC contracts
└── tasks.md                                     # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
prisma/
├── schema.prisma                                                                # Add Lecturer model (Model #39)
└── migrations/
    └── 20261230233500_add_lecturer_directory/
        └── migration.sql                                                        # Create Lecturer table + unique & search indexes

src/
├── types/navigation/
│   ├── types.ts                                                                 # Add 'lecturers' to NavigationTab
│   ├── constants.ts                                                             # Add 'lecturers' + Vietnamese path aliases
│   └── utils.ts                                                                 # Map 'lecturers' <-> /lecturers
├── components/layout/
│   ├── header/utils.ts                                                          # Header title 'Danh Sách Giảng Viên'
│   ├── sidebar/StudentNavSection.tsx                                            # Add authenticated menu item 'Danh Sách Giảng Viên'
│   └── home-main-content/renderClassAndMonitorTabs.tsx                          # Render LecturersDirectoryScreen for activeTab === 'lecturers'
├── features/
│   ├── activity-logs/types/
│   │   └── activityLogActions.ts                                                # Add SYNC_LECTURERS_FROM_TIMETABLE, UPDATE_LECTURER_INFO, EXPORT_LECTURERS_EXCEL
│   ├── external-portal/
│   │   ├── server/
│   │   │   ├── qldttx-server-service/courseGroupStudents.ts                     # Also extract any lecturer metadata in w-locdssinhvientheotohoc response
│   │   │   ├── classmate-contacts-sync-service/repository.ts                    # Extend ClassmateContactsItemResultData & persistLecturers dep
│   │   │   ├── classmateContactsSyncService.ts                                  # Extract & persist lecturers during Job 7 (fault-isolated)
│   │   │   └── global-sync-queue-server-service/queueManagement.ts              # Aggregate createdLecturersCount & updatedLecturersCount in batch summary
│   │   ├── hooks/use-global-sync-queue/types.ts                                 # Add createdLecturersCount & updatedLecturersCount to ClassmateContactsBatchSummary
│   │   └── components/global-sync-queue-manager/BatchSelectorHeader.tsx         # Display Job 7 lecturer summary badge
│   └── lecturers/
│       ├── index.ts                                                             # Public feature exports
│       ├── types/
│       │   └── lecturer.types.ts                                                # Shared DTOs, query params, stats & backfill summary types
│       ├── server/
│       │   ├── lecturerSanitizer.ts                                             # Pure extraction (ds_nhom_to, courseGroup, TKB cache), phone/name/code normalization & dedupe
│       │   ├── lecturerRepository.ts                                            # Two-tier dedupe upsert, P2002 concurrency handling, manual-edit guard & DB backfill
│       │   ├── lecturerQueryService.ts                                          # Authenticated search (accent-insensitive), phone filter, sort, pagination & KPI stats
│       │   ├── lecturerExportService.ts                                         # Admin XLSX export reusing buildXlsxBuffer
│       │   └── lecturerAuthGuard.ts                                             # Resolve authenticated user + Admin-only assertion helper
│       └── components/
│           ├── LecturersDirectoryScreen.tsx                                     # Main responsive directory view (KPI cards, filters, table, mobile cards, pagination, Admin actions)
│           └── LecturerEditModal.tsx                                            # Admin modal to edit Mã GV, Họ tên, SĐT, Ghi chú
└── app/api/lecturers/
    ├── route.ts                                                                 # GET /api/lecturers (authenticated users)
    ├── [id]/route.ts                                                            # PATCH /api/lecturers/[id] (Admin only)
    ├── sync-from-timetable/route.ts                                             # POST /api/lecturers/sync-from-timetable (Admin only backfill)
    └── export/route.ts                                                          # GET /api/lecturers/export (Admin only XLSX)

tests/lecturers/
├── lecturerSanitizerAndRepository.test.ts                                       # Extraction, normalization, two-tier dedupe, codeless upgrade, manual-edit guard, P2002 race
└── lecturerQueryExportAndJob7.test.ts                                           # Search/filter/sort/pagination, XLSX export, RBAC guards & Job 7 fault-isolated integration
```

**Structure Decision**: Create a dedicated `src/features/lecturers/` feature slice alongside `src/app/api/lecturers/` so lecturer sanitization, deduplication, querying, XLSX export, and UI stay cleanly modular and decoupled from `external-portal` while integrating smoothly with Job 7.

## Complexity Tracking

No constitution violations or architectural complexity exceptions. Reuses existing `sanitizePhoneNumber`, `cleanProfileString`, `buildXlsxBuffer`, and `logActivity` infrastructure directly.
