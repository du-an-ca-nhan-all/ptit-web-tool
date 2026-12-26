# Phase 0 Research: Tác Vụ Kiểm Tra Mật Khẩu Mặc Định Cổng QLDTTX (Job 8) & Hiển Thị Tại `/admin/students`

**Feature**: `008-default-password-check`  
**Date**: 2026-12-26

## Research Decisions

### 1. Cơ chế xác thực mật khẩu mặc định trên cổng QLDTTX (`qldttx.pttc1.edu.vn`)

- **Decision**: Sử dụng luồng xác thực hiện có `GET https://qldttx.pttc1.edu.vn/api/pn-signin?code=<base64>&gopage=&mgr=1` (`redirect: 'manual'`, timeout `15s`) thông qua một hàm chuyên biệt `probeQldttxDefaultPasswordLogin` phân tách chính xác 3 kết quả: `USING_DEFAULT` (HTTP 302 có `CurrUser.access_token`), `CHANGED` (cổng trường từ chối thông tin đăng nhập), và `ERROR` (HTTP 429/5xx, timeout, lỗi mạng, hoặc phản hồi WAF/bảo trì).
- **Rationale**: Hàm `loginAndGetToken` hiện có ném cùng một ngoại lệ `Error` cho cả trường hợp sai mật khẩu lẫn lỗi máy chủ 500/502/429. Tách hàm `probeQldttxDefaultPasswordLogin` cho phép phân biệt tuyệt đối `CHANGED` với `ERROR` (thỏa mãn SC-001 và FR-004), đồng thời tái sử dụng `encodeLoginCode` và `decodeCurrUserToken` từ `src/features/external-portal/server/qldttx-server-service/auth.ts`.
- **Alternatives considered**:
  - Bọc `try/catch` quanh `loginAndGetToken` rồi phân tích chuỗi message lỗi → Dễ sai lệch khi HTTP 500/429 hoặc mất mạng bị nhầm thành sai mật khẩu. Bị loại.

### 2. Lưu trữ trạng thái kiểm tra trên bảng `Student` thay vì bảng phụ

- **Decision**: Bổ sung 3 cột scalar vào model `Student` trong `prisma/schema.prisma` (`qldttxDefaultPwdStatus` mặc định `'UNCHECKED'` kèm index, `qldttxDefaultPwdCheckedAt DateTime?`, `qldttxDefaultPwdError String?`) thông qua 1 migration PostgreSQL mới (`ADD COLUMN IF NOT EXISTS`).
- **Rationale**:
  - Quan hệ là 1-1 tuyệt đối với `Student`.
  - Màn hình `/admin/students` lọc, thống kê (`computeAdminStudentsStats`), hiển thị từng dòng và xuất Excel trên bảng `Student`; đặt trực tiếp trên `Student` tránh thêm JOIN trên hàng nghìn bản ghi và đảm bảo tự động dọn sạch dữ liệu khi xóa vĩnh viễn hồ sơ `Student` (Edge Case).
  - Tuyệt đối không tạo cột lưu mật khẩu hay token (FR-010, SC-003).
- **Alternatives considered**:
  - Tạo bảng riêng `StudentDefaultPasswordAudit` liên kết 1-1 → Tăng độ phức tạp JOIN, cần xử lý xóa cascade thủ công trong `adminStudentsMutationService` và `deleteGuard`. Bị loại vì không cần lịch sử đa phiên bản trong spec.

### 3. Bổ sung trường hồ sơ cá nhân còn trống bằng phiên xác thực tạm thời (FR-010)

- **Decision**: Khi `probeQldttxDefaultPasswordLogin` trả về `USING_DEFAULT` kèm `ephemeralToken`, kiểm tra xem hồ sơ `Student` có ít nhất 1 trường trống/rác trong 6 trường (`soDienThoai`, `email1`, `email2`, `soCMND`, `noiSinh`, `quocTich`) hay không. Nếu có, gọi `fetchStudentInfoFromQLDTTX({ username: maSV, token: ephemeralToken })` (không truyền mật khẩu, không ghi vào `ExternalAccount`) và chỉ ghi các trường hiện đang trống/rác (`cleanProfileString(existing) === null`). Nếu đọc hồ sơ lỗi, bỏ qua lỗi đọc hồ sơ và vẫn lưu trạng thái `USING_DEFAULT`. Ngay sau lượt xử lý, hủy bỏ tham chiếu `ephemeralToken`.
- **Rationale**: Tối ưu số lượng HTTP request tới cổng trường (nếu sinh viên đã đủ cả 6 trường thì bỏ qua bước gọi `w-locsinhvieninfo`), giữ nguyên 100% dữ liệu hợp lệ đã có (SC-003), và tuyệt đối không lưu mật khẩu hay tạo `ExternalAccount`.
- **Alternatives considered**:
  - Gọi lại `syncStudentProfileFromQLDTTX` → Hàm đó tự tra và ghi ngược `ExternalAccount` và dùng `mergeProfileField` (ưu tiên ghi đè dữ liệu mới lên dữ liệu cũ). Không phù hợp với yêu cầu "chỉ điền trường trống, không đụng ExternalAccount" của Job 8. Bị loại.

### 4. Chuẩn hóa ngày sinh sang mật khẩu 8 chữ số `ddmmyyyy` (FR-003)

- **Decision**: Xây dựng module thuần `defaultPasswordNormalizer.ts` hỗ trợ các định dạng phổ biến (`dd/mm/yyyy`, `d/m/yyyy`, `dd-mm-yyyy`, `d-m-yyyy`, `dd.mm.yyyy`, `yyyy-mm-dd`, `yyyy/mm/dd`, kể cả chuỗi ISO có phần `T...`), loại khoảng trắng thừa, lọc các giá trị rác (`"null"`, `"N/A"`, `"—"`), xác thực ngày tồn tại thực trên lịch (kể cả năm nhuận, giới hạn năm hợp lý `1940..currentYear`) và xuất chính xác 8 chữ số `ddmmyyyy`.
- **Rationale**: Tách thuần giúp kiểm thử đơn vị toàn bộ biên ngày sinh và dùng chung logic kiểm tra hợp lệ ngày sinh giữa backend và client (để bật/tắt chính xác nút kiểm tra đơn lẻ trên `/admin/students`).
- **Alternatives considered**:
  - Dùng `new Date(str)` trực tiếp của JS → Sai với định dạng `dd/mm/yyyy` (JS hiểu nhầm thành `mm/dd/yyyy`) và tự cuộn ngày sai (`31/02/2000` thành `02/03/2000`). Bị loại.

### 5. Hàng đợi tuần tự, khoảng nghỉ an toàn và ngắt mạch lỗi cổng trường (FR-008)

- **Decision**:
  - Tích hợp `CHECK_DEFAULT_PASSWORD` làm **Job 8** trong hệ thống `GlobalSyncBatch` / `GlobalSyncQueueItem`, độc lập hoàn toàn với `SYNC_ALL`, chu kỳ mặc định **50 ngày/lần** (`scheduleTime: '03:00'`), dùng lại cột `GlobalSyncBatch.forceRescan` và hàm `isJobDueToRun` đã hỗ trợ `intervalDays`.
  - Chặn chồng chéo nếu đã có batch `CHECK_DEFAULT_PASSWORD` ở trạng thái `PENDING`/`PROCESSING`.
  - Trong `worker.ts`: khi gặp item `CHECK_DEFAULT_PASSWORD`, chạy tuần tự từng sinh viên một (`concurrency = 1`) với khoảng nghỉ an toàn `1200ms` giữa các lượt kiểm tra.
  - Ngắt mạch (Circuit Breaker): theo dõi số lỗi gián đoạn cổng trường liên tiếp theo từng `batchId` (ngưỡng `MAX_CONSECUTIVE_PORTAL_ERRORS = 5`). Khi đạt ngưỡng, tự động chuyển toàn bộ item `QUEUED` còn lại của batch sang `CANCELLED` kèm thông báo cảnh báo rõ ràng cho quản trị viên.
  - Trong `itemProcessor.ts`: định tuyến `CHECK_DEFAULT_PASSWORD` **trước** bước kiểm tra `ExternalAccount` vì đối tượng của Job 8 là sinh viên **chưa có tài khoản hệ thống** (không có `User` hay `ExternalAccount`).
- **Rationale**: Đáp ứng đồng thời 4 ràng buộc quan trọng: chạy tuần tự an toàn, không xung đột với 7 job hiện có, tự động dừng khi cổng trường gặp sự cố diện rộng, và tương thích hoàn toàn với cơ chế phục hồi batch/queue sẵn có.
- **Alternatives considered**:
  - Tạo hệ thống queue riêng tách biệt hoàn toàn với `GlobalSyncBatch` → Nhân đôi toàn bộ UI/API quản lý hàng đợi, không đồng nhất với "giống với Job 7: SĐT & Email TKB". Bị loại.

### 6. Next.js 16 App Router Route Handler Convention

- **Decision**: Endpoint mới `src/app/api/admin/students/[maSV]/check-default-password/route.ts` tuân thủ chuẩn Next.js 16 (`params: Promise<{ maSV: string }>` phải `await context.params`), bảo vệ bởi `requireAdminAuth(req)`, và ghi nhật ký `ActivityLog` với action mới `ADMIN_CHECK_DEFAULT_PASSWORD`.
- **Rationale**: Khớp hoàn toàn tài liệu `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/route.md` và các route anh em trong `src/app/api/admin/students/[maSV]/`.
