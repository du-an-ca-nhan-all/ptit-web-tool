# Quickstart Validation Guide: Mở Rộng Phạm Vi Kiểm Tra Mật Khẩu Mặc Định QLDTTX

**Feature**: `012-default-pwd-unlinked-scope`
**Date**: 2026-12-27

## Prerequisites

- Dependencies đã cài đặt (`npm install`).
- Tham chiếu mô hình & hợp đồng tại [data-model.md](./data-model.md) và [default-password-scope-contract.md](./contracts/default-password-scope-contract.md).

## 1. Chạy Kiểm Thử Tự Động

```bash
npx tsx --test tests/default-password-check/unlinkedQldttxScope.test.ts tests/default-password-check/defaultPasswordCheck.test.ts
```

**Expected outcomes**:
- `isValidQldttxAccountLink` & `buildValidLinkedQldttxUsernameSet`:
  - Nhận diện đúng `QLDTTX_PTTC1` / `qldttx.pttc1.edu.vn` có `extPassword` / `refreshToken` / `token` không rỗng.
  - Loại trừ bản ghi chỉ thuộc LMS / S-Link (không phải QLDTTX).
  - Không coi bản ghi QLDTTX rỗng/toàn khoảng trắng mật khẩu & token là đã liên kết hợp lệ.
- `filterDefaultPasswordBatchCandidates`:
  - Bao gồm cả SV đã có tài khoản `User` nhưng chưa liên kết QLDTTX.
  - Bao gồm cả SV đã liên kết LMS/S-Link nhưng chưa liên kết QLDTTX.
  - Loại trừ SV đã liên kết QLDTTX hợp lệ ở cả `forceRescan=false` và `forceRescan=true`.
  - Giữ nguyên xử lý `INVALID_DOB` và bỏ qua `CHANGED` khi `forceRescan=false`.
- `checkDefaultPasswordForStudent`:
  - Cho phép kiểm tra SV đã có `User` chưa liên kết QLDTTX (không trả `SKIPPED_HAS_ACCOUNT`).
  - Trả `SKIPPED_LINKED_QLDTTX` và không ghi đè `qldttxDefaultPwdStatus` khi SV đã liên kết QLDTTX hợp lệ.
- `aggregateDefaultPasswordSummaryFromRows`: tính đúng `skippedCount` cho cả `SKIPPED_LINKED_QLDTTX` lẫn `SKIPPED_HAS_ACCOUNT` (lịch sử).
- `mapRawStudentToAdminRow`: trả đúng `defaultPasswordCheck.isQldttxLinked` và tuyệt đối không rò rỉ `extPassword`/`token`/`refreshToken`.

## 2. Kiểm Tra Kiểu Dữ Liệu & Build Production

```bash
npm run lint
npm run build
```

**Expected outcomes**:
- `npm run lint` (`tsc --noEmit`) thoát `0` lỗi.
- `npm run build` build thành công toàn bộ routes.

## 3. Xác Minh Trên Giao Diện Quản Trị

1. Mở trang Quản lý hàng đợi Global: xác nhận thẻ **Job 8** và hộp thoại **Cài Đặt Lịch** ghi rõ phạm vi *"SV chưa liên kết cổng QLDTTX"*.
2. Mở `/admin/students`:
   - Sinh viên đã có tài khoản hệ thống nhưng **chưa liên kết QLDTTX** (có ngày sinh hợp lệ): nút kiểm tra MK mặc định khả dụng ở bảng, thẻ di động và drawer 360°.
   - Sinh viên **đã liên kết QLDTTX hợp lệ**: nút bị vô hiệu hóa kèm tooltip giải thích đã liên kết cổng QLDTTX.
