# Data Model: Màn Hình Quản Lý Toàn Bộ Sinh Viên (Quản Trị Viên)

**Feature**: `007-admin-students-management`  
**Date**: 2026-12-26

> Không cần thay đổi schema cơ sở dữ liệu (`prisma/schema.prisma`). Tất cả mô hình bên dưới là cấu trúc chiếu dữ liệu (DTO / View Model), điều kiện lọc và quy tắc xác thực xây dựng trên các bảng Prisma hiện có.

## 1. Existing Persistent Entities Referenced

| Prisma Model | Vai trò trong tính năng | Ràng buộc & Dữ liệu nhạy cảm |
| --- | --- | --- |
| `Student` | Hồ sơ gốc sinh viên (`maSV` unique) | Hiển thị đầy đủ các trường kể cả `soCMND` trực tiếp cho Admin |
| `User` | Tài khoản đăng nhập 1-1 (`username -> Student.maSV`) | **KHÔNG BAO GIỜ** trả `passwordHash`; chỉ trả `hasPassword: boolean` |
| `ExternalAccount` | Liên kết cổng trường (`QLDTTX_PTTC1`, `SLINK_PTIT`, `LMS_PTTC1`) | **KHÔNG BAO GIỜ** trả `extPassword`, `token`, `refreshToken`; chỉ trả trạng thái, `extUsername`, `lastSyncAt`, `syncMessage`, mốc hạn token |
| `TelegramConfig` | Cấu hình thông báo Telegram 1-1 với `User` | **KHÔNG BAO GIỜ** trả `botToken`; chỉ trả `isEnabled`, `chatId`, `botUsername`, `lastTestStatus`, `lastTestError`, các cờ `notify*` |
| `StudentGradeRecord` | Bảng điểm QLDTTX (`gpa4`, `gpa10`, `creditsAcc`, `classification`, `totalPassed`, `totalFailed`) | Ưu tiên so sánh `lastPulledAt` với `StudentSlinkGradeRecord` để hiển thị tóm tắt mới nhất |
| `StudentSlinkGradeRecord` | Bảng điểm S-Link (`gpa4`, `gpa10`, `creditsAcc`, `classification`, `tenKhoaNganh`) | Hiển thị rõ nguồn dữ liệu trong Hồ sơ 360° |
| `StudentLmsRecord` | Tiến độ học trực tuyến LMS (`totalEnrolled`, `totalCompleted`, `completedActivities`, `dueActivities`, `lastPulledAt`) | Tóm tắt tiến độ trên bảng & chi tiết trong 360° |
| `StudentTimetableRecord` | Thời khóa biểu cá nhân (`semesterName`, `totalSubjects`, `totalEvents`, `lastPulledAt`) | Hiển thị trong 360° và cập nhật khi sync TKB |
| `CourseRegistration` | Dữ liệu đăng ký môn học (`totalCourses`, `totalCredits`, `tuitionFee`, `lastPulledAt`) | Lấy bản ghi mới nhất theo `username` |
| `ExamRecord` | Lịch thi theo đợt (`batchCode`) | Đếm số môn thi trong đợt hiện tại; là **rào chắn chặn xóa vĩnh viễn** nếu `count > 0` |
| `RoomEnvelopeConfirmation` | Phân công/đối soát phong bì (`claimedByUsername`, `assistantStudentId`) | Là **rào chắn chặn xóa vĩnh viễn** nếu `count > 0` |
| `ActivityLog` | Nhật ký kiểm toán hành động (`username` hoặc `targetId`) | Ghi vết mọi thao tác Admin; hiển thị 20 hoạt động gần nhất trong Hồ sơ 360° |

## 2. Read Models (DTOs)

### 2.1 `AdminStudentRow` (Dòng hiển thị trên bảng quản trị & xuất Excel)
- **Định danh & Cá nhân**: `id`, `maSV`, `hoLot`, `ten`, `hoTen`, `gioiTinh`, `ngaySinh`, `noiSinh`, `quocTich`, `soCMND`, `ghiChu`, `createdAt`, `updatedAt`
- **Học vụ**: `maLop`, `trangThai` (`DANG_HOC` | `BAO_LUU` | `NGHI_HOC` | `CHUYEN_LOP`)
- **Liên hệ**: `soDienThoai`, `email1`, `email2`
- **Tài khoản (`account`)**: `exists`, `userId`, `role`, `roles: string[]`, `isActive`, `hasPassword`, `lastLogin`, `createdAt`
- **Cổng trường (`portals`)**:
  - `qldttx`: `{ status: 'CONNECTED' | 'ERROR' | 'DISCONNECTED' | 'NONE', lastSyncAt: string | null, syncMessage: string | null }`
  - `slink`: `{ status: 'CONNECTED' | 'ERROR' | 'DISCONNECTED' | 'NONE', lastSyncAt: string | null, syncMessage: string | null }`
  - `lms`: `{ status: 'CONNECTED' | 'ERROR' | 'DISCONNECTED' | 'NONE', lastSyncAt: string | null, syncMessage: string | null }`
- **Telegram (`telegram`)**: `{ status: 'ENABLED' | 'DISABLED' | 'NONE', botUsername: string | null, lastTestStatus: string | null, lastTestedAt: string | null }`
- **Học tập & Thi cử (`academic`)**:
  - `gpa4`, `gpa10`, `creditsAcc`, `classification`, `gradeSource: 'QLDTTX' | 'SLINK' | null`, `gradesLastPulledAt`
  - `lmsEnrolled`, `lmsCompleted`, `lmsDueActivities`, `lmsLastPulledAt`
  - `registeredCoursesCount`, `registeredCredits`, `timetableSubjectsCount`
  - `examCount` (trong đợt thi hiện tại)

### 2.2 `AdminStudentsStats` (Thống kê tổng hợp — dùng cho cả `globalStats` và `filteredStats`)
- **Sinh viên & Học vụ**: `totalStudents`, `totalClasses`, `unassignedClassCount`, `byStatus: { DANG_HOC, BAO_LUU, NGHI_HOC, CHUYEN_LOP }`, `byGender: { male, female, other }`
- **Tài khoản hệ thống**: `withAccount`, `withoutAccount`, `activeAccounts`, `lockedAccounts`, `withPassword`, `withoutPassword`, `loggedInEver`, `neverLoggedIn`, `activeLast7Days`, `activeLast30Days`, `byRole: { admin, monitor, studentOnly }`
- **Độ đầy đủ liên hệ & định danh**: `withPhone`, `missingPhone`, `withEmail`, `missingEmail`, `withCccd`, `missingCccd`
- **Cổng trường & Telegram**:
  - `portals: { qldttx: { connected, error, total }, slink: { connected, error, total }, lms: { connected, error, total } }`
  - `telegram: { enabled, disabled, none }`
- **Học tập & Thi cử**: `withGrades`, `withLms`, `withExams`

### 2.3 `AdminStudentDetail` (Hồ sơ 360°)
Mở rộng `AdminStudentRow` với:
- `externalAccountsDetail`: danh sách đầy đủ các `ExternalAccount` (ẩn secrets) gồm `systemKey`, `systemName`, `extUsername`, `status`, `lastSyncAt`, `syncMessage`, `tokenExpiresAt`, `refreshTokenExpiresAt`
- `telegramDetail`: toàn bộ cờ cấu hình thông báo Telegram (ẩn `botToken`)
- `gradesQldt`, `gradesSlink`, `lmsDetail`, `timetableDetail`, `courseRegistrationDetail`
- `examRecords`: danh sách môn thi trong đợt hiện tại (`maMH`, `tenMH`, `ngayThi`, `gioThi`, `mapThi`, `maHTThi`, `isPostponed`)
- `recentActivities`: 20 bản ghi `ActivityLog` mới nhất liên quan đến `maSV`
- `deleteGuard`: `{ canDelete: boolean, isSelf: boolean, blockReasons: string[], counts: { examRecords, envelopeConfirmations, hasUserAccount, externalAccounts, hasTelegram, hasGrades, hasTimetable, hasLms, courseRegistrations } }`

## 3. Filter & Sort Contract (`AdminStudentsFilterState`)

| Tham số | Kiểu / Giá trị hợp lệ |
| --- | --- |
| `search` | Chuỗi tìm kiếm đa trường (`maSV`, `hoTen`, `hoLot`, `ten`, `soDienThoai`, `email1`, `email2`, `soCMND`, `maLop`, `ghiChu`) |
| `classCode` | `'ALL'` \| `'UNASSIGNED'` \| mã lớp cụ thể |
| `status` | `'ALL'` \| `'DANG_HOC'` \| `'BAO_LUU'` \| `'NGHI_HOC'` \| `'CHUYEN_LOP'` |
| `gender` | `'ALL'` \| `'Nam'` \| `'Nữ'` \| `'UNKNOWN'` |
| `accountState` | `'ALL'` \| `'HAS_ACCOUNT'` \| `'NO_ACCOUNT'` |
| `accountActive` | `'ALL'` \| `'ACTIVE'` \| `'LOCKED'` |
| `passwordState` | `'ALL'` \| `'HAS_PASSWORD'` \| `'NO_PASSWORD'` |
| `role` | `'ALL'` \| `'admin'` \| `'lop_truong'` \| `'sinh_vien_only'` |
| `loginRecency` | `'ALL'` \| `'LOGGED_IN'` \| `'NEVER'` \| `'LAST_7D'` \| `'LAST_30D'` |
| `phoneState` | `'ALL'` \| `'HAS'` \| `'MISSING'` |
| `emailState` | `'ALL'` \| `'HAS'` \| `'MISSING'` |
| `cccdState` | `'ALL'` \| `'HAS'` \| `'MISSING'` |
| `qldttxStatus` | `'ALL'` \| `'CONNECTED'` \| `'ERROR'` \| `'DISCONNECTED'` \| `'NONE'` |
| `slinkStatus` | `'ALL'` \| `'CONNECTED'` \| `'ERROR'` \| `'DISCONNECTED'` \| `'NONE'` |
| `lmsStatus` | `'ALL'` \| `'CONNECTED'` \| `'ERROR'` \| `'DISCONNECTED'` \| `'NONE'` |
| `telegramState` | `'ALL'` \| `'ENABLED'` \| `'DISABLED'` \| `'NONE'` |
| `hasExams` | `'ALL'` \| `'YES'` \| `'NO'` |
| `hasGrades` | `'ALL'` \| `'YES'` \| `'NO'` |
| `sortBy` | `'maSV'` \| `'ten'` \| `'maLop'` \| `'lastLogin'` \| `'gpa'` \| `'createdAt'` |
| `sortDir` | `'asc'` \| `'desc'` |
| `page`, `limit` | `page >= 1`, `limit` in `{20, 50, 100, 200}` (mặc định `50`) |

## 4. Validation & State Transition Rules

- **Mã sinh viên (`maSV`)**: Bắt buộc khi tạo mới, tự động `trim().toUpperCase()`, khớp `^[A-Z0-9._-]{3,30}$`, duy nhất trong bảng `Student`.
- **Liên hệ**: Nếu nhập `soDienThoai` phải chứa 8–15 chữ số (cho phép ký tự phân cách nhẹ, làm sạch trước khi lưu); nếu nhập `email1` / `email2` phải hợp lệ định dạng email; chuỗi rỗng hoặc giá trị rác (`"null"`, `"undefined"`, `"N/A"`) chuyển về `null`.
- **Vai trò (`roles`)**: Hỗ trợ tập hợp con hợp lệ từ `['sinh_vien', 'lop_truong', 'admin']` (luôn ngầm hiểu có `'sinh_vien'`, chuẩn hóa chuỗi lưu theo quy ước dự án `'admin'`, `'lop_truong'`, `'admin,lop_truong'`, `'sinh_vien'`).
- **Tự bảo vệ Admin**:
  - `targetMaSV === currentAdmin.username` → cấm `isActive = false`, cấm gỡ vai trò `'admin'`, cấm `DELETE`.
- **Xóa vĩnh viễn**:
  - Bắt buộc `confirmMaSV.trim().toUpperCase() === targetMaSV`.
  - Bắt buộc `examRecordCount === 0 && envelopeCount === 0 && !isSelf`.
