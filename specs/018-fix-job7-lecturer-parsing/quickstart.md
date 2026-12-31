# Quickstart Validation Guide: Fix Job 7 Lecturer Parsing & Admin Cleanup

**Feature**: `018-fix-job7-lecturer-parsing`  
**Date**: 2026-12-31

---

## 1. Automated Unit & Integration Tests

Run the full lecturer test suite (covers multi-line `gv` + `dt_gv`, diverse code formats `KVT100285` / `GV/N-20311` / `OANHNT` / `hungcq`, multi-lecturer pairing, standalone code rejection, NFC normalization, `CourseRegistration.allCourses` / `semesters[].courses` / colon-less `tkb` extraction, RBAC, Job 7 integration, and `cleanupGarbageLecturers`):

```bash
npx tsx --test tests/lecturers/*.test.ts
```

Expected: All tests pass with 0 failures.

---

## 2. Type Check & Build Validation

```bash
npm run lint
```

Expected: `tsc --noEmit` exits with code `0` and zero TypeScript errors.

---

## 3. End-to-End Verification Checklist (Manual / Local Server)

1. **RBAC Check**:
   - Sign in as a Student or Class Monitor → open **Danh Sách Giảng Viên** → confirm **"Dọn bản ghi rác"** button is NOT visible; direct `POST /api/lecturers/cleanup-garbage` returns `403`.
   - Unauthenticated request to `POST /api/lecturers/cleanup-garbage` returns `401`.
2. **Admin Cleanup (`US3`)**:
   - Sign in as Admin → open **Danh Sách Giảng Viên** → click **"Dọn bản ghi rác"** → verify confirmation modal shows count of legacy code-only garbage rows and protection note → confirm.
   - Verify success banner displays exact count deleted, total count drops from 534 to real lecturers only, and any manually edited lecturer remains intact.
   - Verify `CLEANUP_GARBAGE_LECTURERS` appears in Activity Logs.
3. **Admin Backfill (`US2`)**:
   - Click **"Đồng bộ từ TKB đã lưu"** → verify lecturers present in stored `StudentTimetableRecord` & `CourseRegistration` immediately receive both **Mã giảng viên** and **Số điện thoại** with zero new garbage rows.
4. **Job 7 Sync (`US1`)**:
   - Run **Job 7: SĐT & Email TKB** (normal or force rescan) → verify individual queue item messages keep their existing student/grade format, batch summary reflects real deduplicated lecturer counts, and **Danh Sách Giảng Viên** populates **Mã giảng viên** + **Số điện thoại** cleanly across all scanned lecturers.
