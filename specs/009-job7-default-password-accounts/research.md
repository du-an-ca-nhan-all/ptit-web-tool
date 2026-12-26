# Phase 0 Research: Mở Rộng Job 7 (SĐT & Email TKB) Hỗ Trợ Tài Khoản Đang Dùng Mật Khẩu Mặc Định

**Feature**: `009-job7-default-password-accounts`  
**Date**: 2026-12-26

## Research Decisions

### 1. Không cần Migration cơ sở dữ liệu mới

- **Decision**: Tái sử dụng hoàn toàn schema hiện có:
  - Bảng `Student` đã có `qldttxDefaultPwdStatus` (có index), `qldttxDefaultPwdCheckedAt`, `qldttxDefaultPwdError` (từ feature `008`).
  - Bảng `ScannedCourseGroup` và `GlobalSyncBatch.forceRescan` đã sẵn có (từ feature `006`).
  - `GlobalSyncQueueItem.resultData` (JSON string) đủ để lưu nhãn nguồn xác thực (`authSource`) và cờ `passwordChangedDetected` phục vụ tổng hợp báo cáo đợt chạy.
- **Rationale**: Giảm rủi ro triển khai, không thay đổi schema DB, tương thích ngược 100% với dữ liệu batch lịch sử của Job 7.
- **Alternatives considered**: Thêm cột `authSource` vào `GlobalSyncQueueItem` → Không cần thiết vì `itemProcessor` tra trực tiếp `ExternalAccount` tại thời điểm thực thi (tự động xử lý luôn trường hợp SV mới liên kết QLDTTX sau khi enqueue) và ghi kết quả vào `resultData`. Bị loại.

### 2. Cơ chế xác thực tạm thời & hủy phiên cho nhóm tài khoản mật khẩu mặc định (FR-003, FR-005)

- **Decision**:
  - Sử dụng lại `normalizeDobToDefaultPassword` và `probeQldttxDefaultPasswordLogin` từ feature `008` để xác thực tạm thời trước khi gọi `syncClassmateContactsForStudentAccount`.
  - Bổ sung tham số `persistToken?: boolean` (mặc định `true`; truyền `false` cho nhóm `DEFAULT_PASSWORD`) vào `syncClassmateContactsForStudentAccount`. Trong khối `finally`, chỉ gọi `deps.persistRefreshedToken` khi `persistToken !== false`.
  - Truyền `extPassword: dob.password` chỉ trong bộ nhớ RAM (cho phép `postQldttxWithAuth` tự làm mới token tạm tối đa 1 lần nếu hết hạn giữa chừng khi quét nhiều học kỳ), không bao giờ lưu vào DB, `ExternalAccount`, `resultMessage`, `resultData` hay log.
- **Rationale**: Bảo toàn 100% logic quét toàn bộ học kỳ, chống trùng tổ học (`ScannedCourseGroup` + `batchClaimedCourseGroups`), làm sạch dữ liệu và chỉ điền trường trống của Job 7 mà không nhân bản code.
- **Alternatives considered**: Viết lại hàm quét TKB riêng cho nhóm mật khẩu mặc định → Nhân đôi logic chống trùng và làm sạch dữ liệu, dễ lệch hành vi. Bị loại.

### 3. Đồng bộ ngược trạng thái mật khẩu mặc định & Ngắt mạch lỗi cổng trường (FR-006, FR-007, FR-011)

- **Decision**:
  - Khi `probeQldttxDefaultPasswordLogin` trả về `CHANGED` (hoặc `syncClassmateContactsForStudentAccount` ném `QldttxAuthExpiredError`): tự động cập nhật `Student.qldttxDefaultPwdStatus = 'CHANGED'`, `qldttxDefaultPwdCheckedAt = now`, `qldttxDefaultPwdError = null`, đặt lại bộ đếm lỗi cổng về `0`, và đánh dấu queue item là `SKIPPED` với `passwordChangedDetected: true`.
  - Khi `probeQldttxDefaultPasswordLogin` trả về `USING_DEFAULT`: cập nhật `Student.qldttxDefaultPwdCheckedAt = now`, `qldttxDefaultPwdError = null` (FR-011) và đặt lại bộ đếm lỗi cổng về `0`.
  - Khi `probeQldttxDefaultPasswordLogin` trả về `ERROR`: KHÔNG đổi `qldttxDefaultPwdStatus` thành `CHANGED`, đánh dấu queue item `FAILED`, và nếu `isPortalOutage === true` thì tăng bộ đếm ngắt mạch theo `batchId` (`recordDefaultPasswordPortalOutcome`, ngưỡng `MAX_CONSECUTIVE_PORTAL_ERRORS = 5`). Khi vượt ngưỡng, tự động hủy toàn bộ item `QUEUED` còn lại của batch kèm cảnh báo rõ ràng (đồng nhất với Job 8) và dọn bộ đếm khi batch kết thúc trong `batchCounts.ts`.
- **Rationale**: Giữ đồng bộ trạng thái trên `/admin/students` tức thì và bảo vệ cổng trường khi gặp sự cố diện rộng.
- **Alternatives considered**: Bỏ qua lỗi mạng mà không có circuit breaker → Rủi ro gửi hàng trăm request lỗi liên tiếp khi cổng trường bảo trì hoặc giới hạn tốc độ. Bị loại theo Q3.

### 4. Tập hợp hai nguồn tài khoản & khử trùng theo Mã sinh viên (FR-001, FR-002)

- **Decision**: Trong `enqueue.ts`, tách hàm thuần `mergeJob7AccountCandidates` (dễ unit test!) và hàm `enqueueClassmateContactsBatch`:
  1. Lấy toàn bộ tài khoản liên kết QLDTTX hợp lệ (`ExternalAccount` `QLDTTX_PTTC1` có password/token/refreshToken) — xếp trước.
  2. Lấy toàn bộ sinh viên có `qldttxDefaultPwdStatus = 'USING_DEFAULT'` (không giới hạn trạng thái học tập, không giới hạn số SV/lớp theo Q2), loại bỏ các `maSV` đã nằm ở nguồn 1 (case-insensitive), kiểm tra ngày sinh bằng `normalizeDobToDefaultPassword` (đánh dấu `INVALID_DOB` ngay cho trường hợp thiếu/sai ngày sinh, không đưa vào queue).
  3. Ghép `[...linked, ...defaultPwd]` (luôn tự động gộp cả 2 nguồn theo Q1, không thêm checkbox bật/tắt nguồn) và đưa vào cùng 1 `GlobalSyncBatch` (`SYNC_CLASSMATE_CONTACTS`).
- **Rationale**: Xếp tài khoản liên kết chạy trước giúp các tổ học học chung được quét bằng phiên ổn định trước, giảm tối đa số lượt gọi tổ học cho nhóm mật khẩu mặc định phía sau.
