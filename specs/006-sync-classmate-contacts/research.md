# Phase 0 Research: Thu Thập Số Điện Thoại Và Email Sinh Viên Từ Thời Khóa Biểu Học Kỳ

**Feature**: `006-sync-classmate-contacts`  
**Date**: 2026-12-25

## 1. Xác Minh Hợp Đồng Thực Tế API `w-locdssinhvientheotohoc`

### Decision
Sử dụng chính xác endpoint và cấu trúc payload đã kiểm chứng trực tiếp từ bundle frontend production của cổng `https://qldttx.pttc1.edu.vn/` (`main.8cfb6c422bffde2a.js` & lazy chunk `65.*.js` của modal DSSV trong `/#/tkb-hocky`):

- **Endpoint**: `POST https://qldttx.pttc1.edu.vn/api/sch/w-locdssinhvientheotohoc`
- **Request Body**:
  ```json
  {
    "filter": {
      "id_to_hoc": "<id_to_hoc>",
      "id_sinh_hoat": null
    },
    "additional": {
      "paging": {
        "limit": 9999,
        "page": 1
      },
      "ordering": [
        {
          "name": null,
          "order_type": 0
        }
      ]
    }
  }
  ```
- **Response Schema**:
  ```json
  {
    "code": 200,
    "result": true,
    "data": {
      "ds_sinh_vien": [
        {
          "ma_sinh_vien": "K25DTCN402",
          "ho_lot": "Lê Văn",
          "ten": "Thành",
          "ma_lop": "D25TXCN11-K",
          "ten_lop": "D25TXCN11-K",
          "ngay_sinh": "01/01/2000",
          "dien_thoai": "09xxxxxxxx",
          "e_mail": "sv@ptit.edu.vn"
        }
      ],
      "ds_field_an": []
    }
  }
  ```

### Rationale
- Phát hiện cực kỳ quan trọng từ bundle thực tế: trường email có tên khóa là **`e_mail`** (có dấu gạch dưới), không phải `email`, và mã sinh viên là **`ma_sinh_vien`**. Parser sẽ ưu tiên `e_mail` / `ma_sinh_vien` / `dien_thoai` / `ma_lop` / `ho_lot` / `ten` / `ngay_sinh` đồng thời hỗ trợ fallback an toàn (`email`, `email1`, `ma_sv`, `so_dien_thoai`, `ten_lop`, `ho_ten`).
- Nguồn `id_to_hoc` được lấy qua chuỗi API đã có sẵn trong `qldttx-server-service`:
  1. `fetchStudentSemestersFromQLDTTX` (`POST /api/sch/w-locdshockytkbuser`) → toàn bộ danh sách `hoc_ky`.
  2. `fetchSemesterCoursesFromQLDTTX` (`POST /api/sch/w-locdstkbhockytheodoituong`) cho từng `hoc_ky` → trích xuất danh sách `id_to_hoc` duy nhất kèm siêu dữ liệu (`hoc_ky`, `ma_mon`, `ten_mon`, `nhom_to`).
- Tái sử dụng `postQldttxWithAuth` (từ `httpClient.ts`) giúp tự động nhận diện cả HTTP 401/403 lẫn soft-401/403 (`{ result: false, code: 401/403 }`), tự động đăng nhập lại 1 lần bằng mật khẩu đã lưu, và áp dụng timeout 20 giây cho mọi lượt gọi.

### Alternatives Considered
- **Gọi `fetchAllSemestersCoursesFromQLDTTX`**: Không chọn vì hàm đó gọi thừa thêm API ĐKMH (`w-locdskqdkmhsinhvien`) không cần thiết cho mục tiêu lấy `id_to_hoc` từ `/#/tkb-hocky`. Tự duyệt `fetchStudentSemestersFromQLDTTX` + `fetchSemesterCoursesFromQLDTTX` giúp kiểm soát độ trễ, tách lỗi từng học kỳ và giữ `newToken` xuyên suốt.

---

## 2. Lưu Vết Tổ Học Đã Quét ("Đã Quét Rồi Thì Thôi") & Chống Trùng Lặp Đồng Thời

### Decision
- Tạo bảng chuyên dụng **`ScannedCourseGroup`** trong PostgreSQL (`prisma/schema.prisma`) với khóa duy nhất `idToHoc String @unique` để lưu vết lâu dài các tổ học đã quét thành công có ít nhất 1 sinh viên (`studentCount > 0`).
- Bổ sung trường `forceRescan Boolean @default(false)` trên **`GlobalSyncBatch`** để giữ trạng thái chế độ chạy thủ công ("Quét lại toàn bộ") bền vững kể cả khi server khởi động lại.
- Kết hợp bộ giữ chỗ trong bộ nhớ theo từng batch (`batchClaimedGroups: Map<batchId, Set<idToHoc>>`) để bảo vệ khi `GlobalSyncQueueWorker` xử lý `CONCURRENCY = 2` sinh viên song song:
  - Khi `!forceRescan`: bỏ qua nếu `idToHoc` đã có trong `ScannedCourseGroup` **hoặc** đã được claim trong `batchClaimedGroups`.
  - Khi `forceRescan = true`: bỏ qua nếu `idToHoc` đã được claim trong `batchClaimedGroups` (đảm bảo mỗi tổ học chỉ quét tối đa 1 lần trong cùng đợt quét lại).
  - Nếu gọi API lỗi: **nhả claim** khỏi `batchClaimedGroups` và không ghi `ScannedCourseGroup` để tài khoản khác học cùng tổ học hoặc đợt sau có thể thử lại (FR-006).
  - Nếu trả về danh sách rỗng (`0` sinh viên): giữ trong `batchClaimedGroups` (tránh lặp trong cùng đợt) nhưng **không** ghi `ScannedCourseGroup` để chu kỳ 10 ngày sau tự động kiểm tra lại (FR-006).
  - Nếu trả về ≥ 1 sinh viên và xử lý xong: `upsert` vào `ScannedCourseGroup` (FR-005).

### Rationale
- Bảng riêng với unique index trên `idToHoc` tránh hoàn toàn race condition so với lưu JSON array vào `GlobalConfig`, cho phép truy vấn batch `idToHoc: { in: [...] }` siêu nhanh trong 1 query cho mỗi sinh viên, và dễ dàng hiển thị tổng số tổ học đã quét cho Admin.

### Alternatives Considered
- **Lưu danh sách `idToHoc` dạng JSON trong bảng `GlobalConfig`**: Bị race condition khi 2 worker item ghi đồng thời, phình kích thước bản ghi theo thời gian. Đã loại bỏ.

---

## 3. Lịch Định Kỳ 10 Ngày & Đặt Lại Chu Kỳ Sau Cả Chạy Thủ Công

### Decision
- Mở rộng `SingleJobScheduleConfig` trong `src/lib/globalConfig.ts` với trường tùy chọn `intervalDays?: number` (mặc định `1` cho các job hằng ngày hiện có, mặc định `10` cho `classmateContactsJob`).
- Thêm `classmateContactsJob?: SingleJobScheduleConfig` vào `GlobalNightlySyncConfigValue` (mặc định `isEnabled: true`, `scheduleTime: '02:00'`, `intervalDays: 10`).
- Mở rộng `isJobDueToRun` trong `src/features/external-portal/server/global-sync-queue-server-service/config.ts`:
  - Giữ nguyên hoàn toàn hành vi cho job hằng ngày (`intervalDays <= 1`).
  - Với job có `intervalDays > 1`: kiểm tra giờ hiện tại VN >= `scheduleTime` **và** số ngày lịch chênh lệch giữa `currentDateStr` và `lastSyncDate` (hoặc ngày VN từ `lastSyncAt`) `>= intervalDays` (nếu chưa từng chạy `lastSyncDate == null` thì đủ điều kiện chạy ngay khi đến giờ).
- Trong `recalculateGlobalBatchCounts(batchId)`: khi một batch loại `SYNC_CLASSMATE_CONTACTS` chuyển sang trạng thái kết thúc `COMPLETED` (bất kể `triggeredBy` là `SYSTEM_CRON` hay admin thủ công), cập nhật `classmateContactsJob.lastSyncDate`, `lastSyncAt`, `lastStatus` vào `GlobalConfig` và giải phóng `batchClaimedGroups` của batch đó.
- Khi batch kết thúc với `CANCELLED` hoặc `FAILED` toàn bộ, chỉ cập nhật `lastStatus = 'FAILED'` mà không đẩy lùi `lastSyncDate` của chu kỳ tự động.

### Rationale
- Tận dụng 100% hạ tầng scheduler/cron hiện có (`/api/cron/global-sync` + `telegramScheduler` gọi `runGlobalNightlySyncScheduler`), không cần thêm cron daemon thứ hai, đồng thời đáp ứng chính xác FR-002 và SC-004 (kể cả reset chu kỳ sau chạy thủ công).

### Alternatives Considered
- **Tạo route cron riêng `/api/cron/classmate-contacts`**: Tách khỏi UI quản lý `GlobalSyncQueueManager`, bắt buộc cấu hình thêm cron ngoài. Không tối ưu bằng tích hợp trực tiếp vào `GlobalSyncQueue`.

---

## 4. Chống Chồng Chéo Đợt Chạy (FR-012) & Tách Độc Lập Khỏi `SYNC_ALL` (FR-001)

### Decision
- Thêm `'SYNC_CLASSMATE_CONTACTS'` vào `GlobalJobType` và `GLOBAL_JOB_DEFINITIONS`.
- `enqueueGlobalSyncJob` với `jobType === 'SYNC_ALL'` **giữ nguyên 6 job hằng ngày**, tuyệt đối không gộp `SYNC_CLASSMATE_CONTACTS`.
- Trong `enqueueSingleGlobalJobType`: khi `options.jobType === 'SYNC_CLASSMATE_CONTACTS'`, kiểm tra `prisma.globalSyncBatch.findFirst({ where: { jobType: 'SYNC_CLASSMATE_CONTACTS', status: { in: ['PENDING', 'PROCESSING'] } } })`. Nếu đang có đợt hoạt động, từ chối tạo batch mới và trả về `{ success: false, alreadyRunning: true, batchId: activeBatch.id, message: ... }`.

### Rationale
- Ngăn chặn tuyệt đối việc hai đợt quét tổ học chạy song song từ cron + bấm tay hoặc bấm đúp nút trên UI.

---

## 5. Làm Sạch Dữ Liệu, Tạo Mới Hồ Sơ & Quy Tắc Chỉ Điền Bổ Sung (FR-007, FR-008, FR-009)

### Decision
- Tách module thuần `src/features/external-portal/server/qldttx-server-service/classmateContactsSanitizer.ts` (không phụ thuộc Prisma) để kiểm thử đơn vị toàn diện:
  - Tái sử dụng `cleanProfileString` từ `profileSanitizer.ts`.
  - `sanitizePhoneNumber`: loại bỏ khoảng trắng, dấu chấm, dấu gạch ngang, ngoặc đơn; chuẩn hóa tiền tố `+84` → `0` khi phù hợp; chấp nhận chuỗi 8–15 chữ số (có thể kèm `+` ở đầu); loại bỏ chuỗi rác/quá ngắn.
  - `sanitizeEmail`: trim, chuyển chữ thường, kiểm tra định dạng email cơ bản `^[^\s@]+@[^\s@]+\.[^\s@]{2,}$`.
  - `computeFillOnlyStudentUpdate(existing, incoming)`:
    - `soDienThoai`: chỉ điền khi `cleanProfileString(existing.soDienThoai) === null` và `incoming.soDienThoai !== null`.
    - `email1`: chỉ điền khi `cleanProfileString(existing.email1) === null` và `incoming.email !== null`.
    - `email2`: chỉ điền khi `cleanProfileString(existing.email2) === null`, ưu tiên `incoming.email2` hợp lệ khác `effectiveEmail1`, hoặc `incoming.email` hợp lệ khác `existing.email1` (khi `existing.email1` đã có sẵn giá trị khác).
    - Các trường định danh phụ (`hoLot`, `ten`, `hoTen`, `maLop`, `ngaySinh`): chỉ điền bổ sung nếu hiện đang trống, không bao giờ ghi đè giá trị đã có.
  - Sinh viên chưa tồn tại trong `Student`: tự động `create` với `trangThai: 'DANG_HOC'` (không tạo `User` đăng nhập); bắt lỗi unique `P2002` khi 2 worker chạy đồng thời và fallback sang `update` fill-only.

### Rationale
- Bảo vệ 100% dữ liệu do lớp trưởng hoặc sinh viên tự nhập/sửa, đảm bảo không bao giờ phát sinh giá trị `"null"`/`"undefined"`/`"N/A"`, và an toàn tuyệt đối dưới concurrency.
