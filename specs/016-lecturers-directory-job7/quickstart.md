# Quickstart & Validation Guide: Danh Sách Giảng Viên Từ Job 7

**Feature**: `016-lecturers-directory-job7`  
**Date**: 2026-12-30

---

## 1. Prerequisites & Database Migration

```bash
# Apply Prisma migration (or prisma db push in dev) and regenerate client
npx prisma migrate deploy
npx prisma generate
```

## 2. Automated Verification Commands

```bash
# 1. Run lecturers directory & Job 7 lecturer extraction tests
npx tsx --test tests/lecturers/*.test.ts

# 2. Run existing Job 7 tests to confirm 0% regressions
npx tsx --test tests/job7-default-password/*.test.ts

# 3. Run full repository test suite
npx tsx --test tests/**/*.test.ts

# 4. Static TypeScript check & production build
npm run lint
npm run build
```

## 3. End-to-End Verification Scenarios

1. **Job 7 Extraction & Deduplication**:
   - Trigger Job 7 (linked account or default-password account).
   - Verify lecturers from `ds_nhom_to` / `w-locdssinhvientheotohoc` are upserted cleanly without duplicates, phones are normalized (`+84` → `0`), subjects are merged, codeless records display `"Chưa có mã"` and upgrade automatically when a code arrives later, and Job 7 batch summary displays created/updated lecturer counts.
2. **All Authenticated Roles View & Search**:
   - Log in as **Sinh viên**, **Lớp trưởng**, and **Admin** → confirm **Danh Sách Giảng Viên** appears in sidebar and loads `/lecturers` with KPI cards, table/mobile cards, Vietnamese accent-insensitive search (Mã GV, Họ tên, SĐT, Môn dạy), phone filter, sort, pagination, and 1-click copy / `tel:`.
   - Log out (guest) → confirm menu hidden and `GET /api/lecturers` returns `401`.
3. **Admin-Only Actions & RBAC**:
   - As **Admin**: click **Đồng bộ từ TKB đã lưu** → populates from stored `StudentTimetableRecord` / `CourseRegistration`; edit a lecturer's phone/note → saved with `isManuallyEdited = true` and protected from Job 7 overwrites; click **Xuất Excel** → downloads valid UTF-8 `.xlsx` preserving leading zeros.
   - As **Sinh viên** or **Lớp trưởng**: confirm Admin buttons are hidden and calling `POST /api/lecturers/sync-from-timetable`, `PATCH /api/lecturers/[id]`, or `GET /api/lecturers/export` returns `403`.
