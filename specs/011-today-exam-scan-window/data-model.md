# Data Model: Giới Hạn Khung Giờ Chạy Tác Vụ Quét Biến Động Ca Thi Hôm Nay

**Feature**: `011-today-exam-scan-window`
**Date**: 2026-12-27

## 1. Không Thay Đổi Schema Cơ Sở Dữ Liệu

Tính năng tái sử dụng hoàn toàn bảng `GlobalConfig` hiện có với khóa `key = "global_nightly_sync"` (`GLOBAL_CONFIG_KEYS.GLOBAL_NIGHTLY_SYNC`). Không cần tạo Prisma migration mới.

## 2. Cấu Trúc Thực Thể Cấu Hình (`TodayExamsSyncWindowConfig`)

Được nhúng dưới khóa tùy chọn `todayExamsJob` trong `GlobalNightlySyncConfigValue` (`src/lib/globalConfig.ts`):

| Trường | Kiểu dữ liệu | Bắt buộc (khi chuẩn hóa) | Giá trị mặc định | Quy tắc kiểm tra |
|---|---|---|---|---|
| `isEnabled` | `boolean` | Có | `true` | Công tắc bật/tắt độc lập cho tác vụ Quét biến động ca thi hôm nay (chỉ tắt khi `=== false`; dữ liệu cũ không có trường này mặc định là `true`) |
| `startTime` | `string` | Có | `'07:00'` | Chuỗi 24 giờ định dạng nghiêm ngặt `HH:mm` (`00:00`–`23:59`, giờ Việt Nam UTC+7) |
| `endTime` | `string` | Có | `'20:00'` | Chuỗi 24 giờ định dạng nghiêm ngặt `HH:mm` (`00:00`–`23:59`, giờ Việt Nam UTC+7) |

### Ràng Buộc Toàn Vẹn

1. `parseTimeToMinutes(startTime) !== null` và `parseTimeToMinutes(endTime) !== null`.
2. `parseTimeToMinutes(startTime) < parseTimeToMinutes(endTime)` (bắt buộc trong cùng một ngày, không cho phép bằng nhau hoặc vắt qua nửa đêm).
3. Mốc biên khi đánh giá thời điểm hiện tại `currentMinutes = vnHour * 60 + vnMinute`:
   - Hợp lệ (được phép quét): `startMinutes <= currentMinutes && currentMinutes <= endMinutes`.
   - Ngoài khung giờ (bỏ qua): `currentMinutes < startMinutes || currentMinutes > endMinutes`.

## 3. Cấu Trúc Form Client (`TodayExamsWindowFormItem` & `SyncConfigFormState`)

Trong `src/features/external-portal/components/global-sync-queue-manager/types.ts`:

```ts
export interface TodayExamsWindowFormItem {
  isEnabled: boolean;
  startTime: string;
  endTime: string;
}
```

`SyncConfigFormState` bổ sung thêm trường bắt buộc:
- `todayExamsJob: TodayExamsWindowFormItem`

## 4. Tương Thích Ngược Với Bản Ghi Cấu Hình Cũ

Khi `rawConfig` trong DB chưa có `todayExamsJob` hoặc `todayExamsJob` thiếu trường / có dữ liệu hỏng:
- `getNormalizedGlobalSyncConfig(rawConfig)` luôn trả về:
  ```json
  {
    "todayExamsJob": {
      "isEnabled": true,
      "startTime": "07:00",
      "endTime": "20:00"
    }
  }
  ```
- Không ảnh hưởng tới bất kỳ trường cấu hình nào của Job 1–8 (`timetableJob`, `gradesJob`, `lmsJob`, `examsJob`, `slinkGradesJob`, `profileJob`, `classmateContactsJob`, `defaultPasswordCheckJob`).

## 5. Kết Quả Trả Về Của Hàm Quét (`checkAndQueueTodayExamsSync`)

```ts
export type TodayExamsSyncSkipReason = 'DISABLED' | 'OUTSIDE_WINDOW';

export interface CheckAndQueueTodayExamsResult {
  queuedCount: number;
  usernames: string[];
  skippedReason?: TodayExamsSyncSkipReason;
}
```

- Khi bị tắt: `{ queuedCount: 0, usernames: [], skippedReason: 'DISABLED' }` (không truy vấn `StudentQldtExamRecord`).
- Khi ngoài khung giờ: `{ queuedCount: 0, usernames: [], skippedReason: 'OUTSIDE_WINDOW' }` (không truy vấn `StudentQldtExamRecord`).
- Khi trong khung giờ và đang bật: thực hiện logic lọc sinh viên có lịch thi hôm nay, giãn cách 20–30 phút và chống trùng lặp hiện có; trả về `{ queuedCount, usernames }`.
