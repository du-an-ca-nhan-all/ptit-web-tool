# Interface Contracts: Default Password Check Unlinked QLDTTX Scope

**Feature**: `012-default-pwd-unlinked-scope`
**Date**: 2026-12-27

## 1. Job 8 Enqueue (`enqueueDefaultPasswordCheckBatch` qua `POST /api/global-sync`)

- **Trigger**: `action: "ENQUEUE", jobType: "CHECK_DEFAULT_PASSWORD", forceRescan?: boolean` hoặc lịch tự động 50 ngày/lần.
- **Candidate Selection Contract**:
  - Đầu vào: toàn bộ `Student` (không lọc `user: { is: null }`).
  - Tập loại trừ: `buildValidLinkedQldttxUsernameSet(externalAccounts)` (chỉ tài khoản `QLDTTX_PTTC1` / `qldttx.pttc1.edu.vn` có `extPassword`, `refreshToken`, hoặc `token` không rỗng).
  - Bỏ qua các sinh viên có `maSV` trong tập loại trừ (giữ nguyên `qldttxDefaultPwdStatus` cũ).
  - Giữ nguyên đánh dấu `INVALID_DOB` với sinh viên thiếu/sai ngày sinh và bỏ qua `CHANGED` khi `forceRescan === false`.
- **Response Fields**:
  - Bổ sung `skippedLinkedQldttxCount?: number` cùng các trường hiện có (`success`, `message`, `batchId`, `jobType`, `forceRescan`, `totalItems`, `invalidDobMarkedCount`, `skippedChangedCount`).
  - Thông báo `message` ghi rõ phạm vi *"sinh viên chưa liên kết cổng QLDTTX"*.

## 2. Single-Student Check (`POST /api/admin/students/[maSV]/check-default-password`)

- **Auth**: Yêu cầu Admin (`authUser.isAdmin === true`).
- **Behavior**:
  - Nếu sinh viên không tồn tại → HTTP `404`.
  - Nếu sinh viên **đã liên kết cổng QLDTTX hợp lệ** → HTTP `400` với thông báo: `"Sinh viên đã liên kết tài khoản cổng QLDTTX — không cần kiểm tra mật khẩu mặc định."` và **không** sửa đổi `qldttxDefaultPwdStatus` hiện tại trong DB.
  - Nếu sinh viên **chưa liên kết cổng QLDTTX hợp lệ** (dù đã có hay chưa có tài khoản hệ thống `User`) → chạy kiểm tra ngày sinh & đăng nhập thử QLDTTX, bổ sung hồ sơ trống nếu đang dùng mật khẩu mặc định, ghi `ActivityLog` (không chứa mật khẩu/token) và trả HTTP `200` (hoặc HTTP `400` nếu `INVALID_DOB`).

## 3. Admin Students Read DTO (`GET /api/admin/students` & `GET /api/admin/students/[maSV]`)

- Mỗi `AdminStudentRow` / `AdminStudentDetail` trả về `defaultPasswordCheck.isQldttxLinked: boolean` được tính trên server từ `isValidQldttxAccountLink`.
- Tuyệt đối không trả `extPassword`, `token`, `refreshToken` trong payload JSON.

## 4. UI Contract (`/admin/students` & Global Sync Queue Manager)

- `AdminStudentsTable`, `AdminStudentsMobileCards`, `StudentDetailDrawer`:
  - `canCheckDefaultPwd = !isQldttxLinked && hasValidDob`.
  - Tooltip khi bị khóa do đã liên kết QLDTTX: nêu rõ sinh viên đã liên kết cổng QLDTTX nên không cần kiểm tra mật khẩu mặc định.
- `GLOBAL_JOB_DEFINITIONS.CHECK_DEFAULT_PASSWORD.description`, `SyncConfigModal` (Job 8 subtitle), `QuickActionTriggerCards` (Job 8 card):
  - Thống nhất mô tả phạm vi: *"sinh viên chưa liên kết cổng QLDTTX"* (không còn nhắc *"chưa có tài khoản hệ thống"*).
