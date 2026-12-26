# Research & Technical Decisions: Giới Hạn Khung Giờ Chạy Tác Vụ Quét Biến Động Ca Thi Hôm Nay

**Feature**: `011-today-exam-scan-window`
**Date**: 2026-12-27

## 1. Lưu Trữ Cấu Hình Khung Giờ Độc Lập

- **Decision**: Lưu mục cấu hình độc lập `todayExamsJob` (`{ isEnabled, startTime, endTime }`) trực tiếp trong đối tượng JSON `GlobalNightlySyncConfigValue` tại khóa `GLOBAL_CONFIG_KEYS.GLOBAL_NIGHTLY_SYNC` (`global_nightly_sync`) của bảng `GlobalConfig`. Không tạo bảng mới hay Prisma migration.
- **Rationale**: Toàn bộ lịch chạy tự động của Job 1–8 (`timetableJob`, `gradesJob`, `lmsJob`, `examsJob`, `slinkGradesJob`, `profileJob`, `classmateContactsJob`, `defaultPasswordCheckJob`) đều đang được lưu thống nhất trong `global_nightly_sync`, chuẩn hóa qua `getNormalizedGlobalSyncConfig`, đọc qua `GET /api/global-sync` và cập nhật qua `POST /api/global-sync` (`action: 'UPDATE_CONFIG'`). Tái sử dụng cùng kho lưu trữ đảm bảo tính nguyên tử khi bấm "Lưu Cài Đặt", không cần migration DB và tự động tương thích ngược khi đọc bản ghi cũ chưa có trường `todayExamsJob`.
- **Alternatives considered**:
  - Tạo khóa `GlobalConfig` riêng (ví dụ `today_exams_sync_window`): Bị loại vì làm tách rời luồng tải/lưu trong `SyncConfigModal` và `POST /api/global-sync`, dễ gây không nhất quán giữa trạng thái tổng (`isEnabled`) và cấu hình từng job.
  - Tạo cột/bảng Prisma mới: Bị loại vì quá nặng so với một cấu hình đơn trị đã có cơ chế JSON config chuẩn trong hệ thống.

## 2. Xác Thực & Chuẩn Hóa Mốc Thời Gian (HH:mm, UTC+7)

- **Decision**: Tạo module tiện ích thuần `src/features/external-portal/utils/todayExamScanWindow.ts` dùng chung cho cả Server (scheduler, config normalizer, API route) và Client (`SyncConfigModal` / `GlobalSyncQueueManager`), bao gồm:
  - Hằng số mặc định `DEFAULT_TODAY_EXAMS_START_TIME = '07:00'`, `DEFAULT_TODAY_EXAMS_END_TIME = '20:00'`.
  - `parseTimeToMinutes(value)`: chỉ chấp nhận định dạng nghiêm ngặt `^\d{2}:\d{2}$` với giờ `00..23` và phút `00..59`.
  - `validateTodayExamsWindow({ startTime, endTime })`: kiểm tra định dạng hợp lệ cho cả hai mốc và ràng buộc `startMinutes < endMinutes` (cùng ngày, không hỗ trợ vắt qua nửa đêm).
  - `normalizeTodayExamsJobConfig(raw)`: tương thích ngược (`isEnabled` mặc định `true` nếu chưa thiết lập; nếu `startTime`/`endTime` thiếu hoặc lỗi trong DB cũ thì tự rơi về `07:00`–`20:00`).
  - `isWithinTodayExamsWindow({ nowVN, startTime, endTime })` & `getVietnamTimeParts(date)`: so sánh đoạn kín theo phút `startMinutes <= currentMinutes && currentMinutes <= endMinutes` theo múi giờ `Asia/Ho_Chi_Minh` (UTC+7).
- **Rationale**: Dùng chung một nguồn chân lý duy nhất (Single Source of Truth) cho cả client validation, server API validation (HTTP 400 khi sai) và scheduler guard, đồng thời cho phép viết unit test thuần bằng `node:test` (`tsx --test`) không phụ thuộc kết nối DB hay múi giờ máy chủ.
- **Alternatives considered**:
  - So sánh chuỗi lexicographical (`'07:00' <= timeStr && timeStr <= '20:00'`): Bị loại vì dễ sai khi input không chuẩn hai chữ số hoặc giờ/phút vượt phạm vi (`25:99`).
  - Chỉ kiểm tra ở client UI: Bị loại vì không bảo vệ được API `POST /api/global-sync` trước payload gọi trực tiếp.

## 3. Vị Trí Chặn Khung Giờ & Bảo Toàn Lượt Đang Chạy

- **Decision**:
  - Trong `runGlobalNightlySyncScheduler()` (`scheduler.ts`) và đầu hàm `checkAndQueueTodayExamsSync()` (`todayExamsSync.ts`), kiểm tra ngay điều kiện `todayExamsJob.isEnabled === true` và `isWithinTodayExamsWindow(...)` **trước khi** truy vấn `prisma.studentQldtExamRecord.findMany(...)`.
  - Không thêm bất kỳ kiểm tra khung giờ nào trong `worker.ts` hay `itemProcessor.ts`.
- **Rationale**:
  - Đáp ứng FR-003: bỏ qua sớm không gây truy vấn DB thừa ngoài khung giờ hoặc khi tắt công tắc riêng.
  - Đáp ứng FR-005: các batch `SYNC_TODAY_EXAMS` đã được đưa vào hàng đợi lúc `19:58` hoặc `20:00` vẫn được worker xử lý trọn vẹn tới sinh viên cuối cùng mà không bị hủy ngang hay đánh dấu lỗi.
  - Đáp ứng FR-006: không đụng tới điều kiện chạy của Job 1–8 (kể cả Job 4 `examsJob`) và không ảnh hưởng hành động `ENQUEUE` thủ công từ quản trị viên.
- **Alternatives considered**:
  - Chỉ kiểm tra trong `scheduler.ts` mà không kiểm tra trong `checkAndQueueTodayExamsSync()`: Bị loại vì bảo vệ hai lớp (truyền `config.todayExamsJob` vào `checkAndQueueTodayExamsSync` với default `07:00–20:00`) đảm bảo ngay cả khi hàm được gọi trực tiếp cũng tuân thủ đúng khung giờ.

## 4. Tách Component Cấu Hình & Hiển Thị Trạng Thái UI

- **Decision**:
  - Tạo sub-component gọn nhẹ `src/features/external-portal/components/global-sync-queue-manager/TodayExamsWindowConfigCard.tsx` hiển thị mục cấu hình riêng cho **Quét Biến Động Ca Thi Hôm Nay** bên trong `SyncConfigModal.tsx`, với công tắc `Bật` độc lập, 2 ô nhập `Từ giờ` (`startTime`) / `Đến giờ` (`endTime`) và khung báo lỗi xác thực inline.
  - Cập nhật `SyncConfigModal.tsx` (chỉnh mô tả Job 4 tách bạch với quét biến động, nhận `validationError` prop và gắn `TodayExamsWindowConfigCard`), `GlobalSyncQueueManager.tsx` (kiểm tra hợp lệ trước khi gọi API và hiển thị lỗi rõ ràng mà không đóng modal khi lỗi), `QuickActionTriggerCards.tsx`, `QueueHeaderSection.tsx` và `globalSyncQueue.types.ts` để hiển thị chính xác khung giờ đang cấu hình.
- **Rationale**: `SyncConfigModal.tsx` hiện đã ~303 dòng; tách card cấu hình mới thành `TodayExamsWindowConfigCard.tsx` giúp giữ cấu trúc module rõ ràng, dễ bảo trì và tránh phình to file.
- **Alternatives considered**:
  - Nhét trực tiếp JSX của mục mới vào `SyncConfigModal.tsx`: Bị loại vì làm tăng độ dài file quá ngưỡng gọn gàng và trộn lẫn logic cấu hình `scheduleTime` đơn với cấu hình khoảng `startTime`/`endTime`.
