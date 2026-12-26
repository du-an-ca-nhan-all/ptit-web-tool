# Phase 1 Data Model: Hiển Thị SĐT Lớp Chưa Có Lớp Trưởng & Bỏ Cột Ngày Sinh

**Feature**: `010-room-students-phone-column`  
**Date**: 2026-12-26

## 1. Schema Database

**Không cần thay đổi Prisma schema hay migration.** Sử dụng trực tiếp:
- `Student.soDienThoai` (`String?`)
- `Student.maLop` (`String?`)
- `User.role`, `User.isActive` (quan hệ 1-1 với `Student`)

## 2. Mở rộng DTO `FormattedExamRecord` & `ExamRecord`

- `src/app/api/exam-records/route/types.ts` (`FormattedExamRecord`):
  - Bổ sung trường tùy chọn `soDienThoai?: string | null` (chỉ được gắn khi `includeMonitorlessPhones=true`, người gọi là Admin hoặc Lớp trưởng, và lớp của sinh viên chưa có lớp trưởng đang hoạt động).
- `src/types/domain.ts` (`ExamRecord`):
  - Khai báo tường minh `soDienThoai?: string | null;` (tương thích ngược 100%).

## 3. Logic chuẩn hóa & kiểm soát hiển thị

| Điều kiện người dùng chọn trên thanh lọc lớp | `showPhoneColumn` | `ClassMonitorInfoBanner` | Cột `Ngày sinh` | Tìm kiếm theo SĐT |
|----------------------------------------------|-------------------|--------------------------|-----------------|-------------------|
| Chọn **Tất cả (`ALL`)** | `false` (Ẩn) | Ẩn | **Đã xóa** | Tắt |
| Chọn lớp **đã có lớp trưởng** | `false` (Ẩn) | **Hiển thị** | **Đã xóa** | Tắt |
| Chọn lớp **chưa có lớp trưởng** (kể cả `Khác`) | **`true` (Hiển thị)** | Ẩn | **Đã xóa** | **Bật** |
