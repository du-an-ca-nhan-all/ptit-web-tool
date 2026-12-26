# Quickstart Validation Guide: Giới Hạn Khung Giờ Chạy Tác Vụ Quét Biến Động Ca Thi Hôm Nay

**Feature**: `011-today-exam-scan-window`
**Date**: 2026-12-27

## Prerequisites

- Node.js & dependencies đã cài đặt (`npm install`).
- Tham chiếu hợp đồng và mô hình dữ liệu tại [data-model.md](./data-model.md) và [global-sync-config-contract.md](./contracts/global-sync-config-contract.md).

## 1. Kiểm Thử Tự Động (Unit & Logic Guard Tests)

Chạy bộ test mới cho khung giờ quét ca thi hôm nay cùng các bộ test hiện có:

```bash
npx tsx --test tests/today-exam-scan-window/todayExamScanWindow.test.ts
```

**Expected outcomes**:
- `parseTimeToMinutes` & `validateTodayExamsWindow`: chấp nhận `07:00`–`20:00`, `00:00`–`23:59`; từ chối `20:00`–`07:00`, `12:00`–`12:00`, `24:00`, `7:00`, `ab:cd`.
- `isWithinTodayExamsWindow` & `getVietnamTimeParts`:
  - `06:59` VN (`23:59` UTC hôm trước) → `false`
  - `07:00` VN (`00:00` UTC) → `true`
  - `12:15` VN → `true`
  - `20:00` VN (`13:00` UTC) → `true`
  - `20:01` VN (`13:01` UTC) → `false`
  - Khung giờ tùy chỉnh (ví dụ `06:30`–`21:00`) hoạt động chính xác tại mọi biên.
- `getNormalizedGlobalSyncConfig`: dữ liệu cũ thiếu `todayExamsJob` tự động chuẩn hóa về `{ isEnabled: true, startTime: '07:00', endTime: '20:00' }`.
- `evaluateTodayExamsSyncGuard` / `checkAndQueueTodayExamsSync`: trả `skippedReason: 'DISABLED'` khi tắt công tắc riêng, `skippedReason: 'OUTSIDE_WINDOW'` khi ngoài khung giờ mà **không** truy vấn DB; độc lập với `examsJob.isEnabled`.
- `buildConfigFormFromConfig` & mô tả hiển thị khung giờ phản ánh đúng `startTime–endTime` và trạng thái bật/tắt.

## 2. Kiểm Tra Kiểu Dữ Liệu & Build Production

```bash
npm run lint
npm run build
```

**Expected outcomes**:
- `npm run lint` (`tsc --noEmit`) thoát với mã `0` (không lỗi TypeScript).
- `npm run build` hoàn tất thành công mọi route.

## 3. Kịch Bản Xác Minh Thủ Công Trên Giao Diện Quản Trị

1. Đăng nhập tài khoản Admin và mở trang quản lý hàng đợi đồng bộ Global.
2. Quan sát phần mô tả header và thẻ **Job 4: Lịch Thi QLDTTX**: hiển thị khung giờ mặc định `07:00–20:00` đi kèm `20-30p`.
3. Bấm **Cài Đặt Lịch**:
   - Xác nhận xuất hiện mục riêng **Quét Biến Động Ca Thi Hôm Nay** với công tắc `Bật` đang chọn sẵn, `Từ giờ = 07:00`, `Đến giờ = 20:00`.
   - Thử nhập `Từ giờ = 20:00`, `Đến giờ = 07:00` rồi bấm **Lưu Cài Đặt** → modal báo lỗi rõ ràng và không lưu.
   - Đổi sang `Từ giờ = 06:30`, `Đến giờ = 21:00` và bấm **Lưu Cài Đặt** → lưu thành công; tải lại trang xác nhận giá trị vẫn là `06:30`–`21:00` và mô tả giao diện cập nhật theo `06:30–21:00`.
   - Tắt công tắc riêng của **Quét Biến Động Ca Thi Hôm Nay** trong khi vẫn giữ **Job 4** bật → lưu thành công, xác nhận hai mục cấu hình hoàn toàn độc lập.
