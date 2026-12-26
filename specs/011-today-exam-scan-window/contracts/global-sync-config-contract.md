# Interface Contracts: Global Sync Config & Today Exams Window

**Feature**: `011-today-exam-scan-window`
**Date**: 2026-12-27

## 1. `GET /api/global-sync`

- **Auth**: Yêu cầu tài khoản quản trị viên (`authUser.isAdmin === true`); trả `401` nếu chưa đăng nhập, `403` nếu không phải Admin.
- **Response (`200 OK`)**: Giữ nguyên toàn bộ payload hiện có; trường `config` bổ sung thêm `todayExamsJob` đã chuẩn hóa:

```json
{
  "config": {
    "isEnabled": true,
    "examsJob": {
      "isEnabled": true,
      "scheduleTime": "07:00"
    },
    "todayExamsJob": {
      "isEnabled": true,
      "startTime": "07:00",
      "endTime": "20:00"
    }
  }
}
```

## 2. `POST /api/global-sync` (`action: "UPDATE_CONFIG"`)

- **Auth**: Yêu cầu tài khoản quản trị viên (`authUser.isAdmin === true`).
- **Request Body**:

```json
{
  "action": "UPDATE_CONFIG",
  "config": {
    "isEnabled": true,
    "examsJob": { "isEnabled": true, "scheduleTime": "07:00" },
    "todayExamsJob": {
      "isEnabled": true,
      "startTime": "07:00",
      "endTime": "20:00"
    }
  }
}
```

- **Validation Rules**:
  - Nếu `config.todayExamsJob` được gửi lên (hoặc sau khi gộp với `currentConfig.todayExamsJob`):
    - `startTime` phải đúng định dạng `HH:mm` (`00:00`–`23:59`).
    - `endTime` phải đúng định dạng `HH:mm` (`00:00`–`23:59`).
    - `startTime < endTime` (tính theo phút trong ngày).
- **Success Response (`200 OK`)**:

```json
{
  "success": true,
  "message": "Đã cập nhật cấu hình đồng bộ tự động ban đêm thành công",
  "config": {
    "isEnabled": true,
    "todayExamsJob": {
      "isEnabled": true,
      "startTime": "07:00",
      "endTime": "20:00"
    }
  }
}
```

- **Validation Error Response (`400 Bad Request`)**:
  - Không ghi đè dữ liệu trong `GlobalConfig`.
  - Trả về:

```json
{
  "success": false,
  "error": "Giờ bắt đầu phải nhỏ hơn giờ kết thúc cho tác vụ Quét biến động ca thi hôm nay"
}
```

  (Hoặc thông báo lỗi định dạng `HH:mm` tương ứng khi chuỗi giờ không hợp lệ.)

## 3. Internal Scheduler Contract (`checkAndQueueTodayExamsSync`)

```ts
checkAndQueueTodayExamsSync(
  currentDateStr: string,
  nowVN: Date,
  windowConfig?: Partial<TodayExamsSyncWindowConfig> | null
): Promise<CheckAndQueueTodayExamsResult>
```

- **Pre-condition checks (before DB query)**:
  1. Chuẩn hóa `windowConfig` qua `normalizeTodayExamsJobConfig(windowConfig)`.
  2. Nếu `!normalized.isEnabled` → trả về ngay `{ queuedCount: 0, usernames: [], skippedReason: 'DISABLED' }`.
  3. Nếu `!isWithinTodayExamsWindow({ nowVN, startTime: normalized.startTime, endTime: normalized.endTime })` → trả về ngay `{ queuedCount: 0, usernames: [], skippedReason: 'OUTSIDE_WINDOW' }`.
- **In-window behavior**: Giữ nguyên hoàn toàn bộ lọc sinh viên thi hôm nay, giãn cách ngẫu nhiên 20–30 phút và chống trùng lặp `SYNC_EXAMS` / `SYNC_TODAY_EXAMS`.
- **Worker independence**: `processGlobalSyncQueue` và `processSingleGlobalSyncItem` không kiểm tra khung giờ, nên mọi lượt đã xếp hàng trước/đúng `endTime` luôn chạy trọn vẹn.

## 4. UI Contract (`SyncConfigModal` & Global Sync Manager Views)

- `SyncConfigModal`:
  - Hiển thị mục riêng **Quét Biến Động Ca Thi Hôm Nay** có công tắc `Bật` độc lập và 2 trường `Từ giờ` (`startTime`), `Đến giờ` (`endTime`).
  - Khi người dùng nhập sai định dạng hoặc `startTime >= endTime` và bấm `Lưu Cài Đặt`: chặn gửi API, hiển thị thông báo lỗi inline ngay trong modal và giữ nguyên modal mở.
  - Khi lưu thành công: cập nhật state `config` và đóng modal; tải lại trang vẫn giữ giá trị mới.
- `QuickActionTriggerCards` & `QueueHeaderSection`:
  - Hiển thị khung giờ `startTime–endTime` (và trạng thái tắt nếu `todayExamsJob.isEnabled === false`) động theo `config.todayExamsJob`.
- `GLOBAL_JOB_METADATA.SYNC_TODAY_EXAMS.description`:
  - Ghi rõ tần suất `20-30 phút/lần` và khung giờ mặc định `07:00–20:00`.
