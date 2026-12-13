# Research & Root-Cause Findings: Sửa Lỗi Đồng Bộ Và Hiển Thị Thông Tin Hồ Sơ Người Dùng

**Feature**: `005-fix-profile-sync-display`  
**Date**: 2026-12-13

## Overview

Phân tích toàn bộ luồng đồng bộ và hiển thị thông tin cá nhân sinh viên (`soCMND`, `email1`, `email2`, `soDienThoai`, `noiSinh`, `quocTich`, `gioiTinh`, `ngaySinh`, `ghiChu`) từ cổng QLHT (`qldttx.pttc1.edu.vn/api/dkmh/w-locsinhvieninfo`) qua tầng dịch vụ máy chủ, API xác thực/hồ sơ và giao diện React cho thấy **9 nguyên nhân kỹ thuật gốc** gây ra tình trạng không hiển thị dữ liệu hoặc không đồng bộ được.

---

## Decision 1: Chuẩn hóa dữ liệu `student` trả về từ mọi API phiên đăng nhập (`login`, `impersonate`, `revert-impersonate`, `me`)

- **Decision**: Tạo helper dùng chung `src/features/auth/server/userSessionPayload.ts` (`formatStudentSessionProfile`) và gắn `student` (đã làm sạch giá trị rỗng/placeholder, kèm `trangThai`, `exams` khi có) vào JSON response `user` của `POST /api/auth/login`, `POST /api/auth/impersonate`, `POST /api/auth/revert-impersonate` và `GET /api/auth/me`, trong khi giữ payload JWT cookie (`createAuthToken`) gọn nhẹ không chứa `student`.
- **Rationale**:
  - `POST /api/auth/login` (`src/app/api/auth/login/route.ts:117-156`), `POST /api/auth/impersonate` (`src/app/api/auth/impersonate/route.ts:72-110`) và `POST /api/auth/revert-impersonate` (`src/app/api/auth/revert-impersonate/route.ts:38-75`) đều đã query `include: { student: true }` nhưng lại trả về `user: authPayload` không chứa `student` (và `impersonate`/`revert-impersonate` còn thiếu cả `roles`).
  - Trong `src/app/page.tsx:36-37`, `onLogin` ghi thẳng `user` đó vào `currentUser` và `localStorage`, còn `useAuth.ts:52-86` chỉ gọi `GET /api/auth/me` đúng một lần khi mount. Vì vậy người dùng vừa đăng nhập hoặc chuyển tài khoản luôn thấy `student = {}` (*"Chưa cập nhật"*) cho đến khi F5.
  - Giữ JWT cookie không nhúng `student` đảm bảo kích thước cookie `auth_token` nhỏ hơn giới hạn 4KB của trình duyệt.
- **Alternatives considered**:
  - *Chỉ gọi thêm `GET /api/auth/me` trên client sau khi login*: vẫn có khoảng nhấp nháy *"Chưa cập nhật"* ngay sau đăng nhập/impersonate và tốn thêm một round-trip bắt buộc. Kết hợp cả hai (trả sẵn `student` ở API login/impersonate/revert + làm mới nhẹ ở `UserProfileScreen`) giải quyết triệt để cả tức thì lẫn đồng bộ nền sau đăng nhập.

---

## Decision 2: Tự động phát hiện lỗi hết phiên "soft 401/403", bỏ qua token lỗi và thêm timeout trong `httpClient.ts`

- **Decision**: Cập nhật `src/features/external-portal/server/qldttx-server-service/httpClient.ts` với:
  1. Hàm `isUsableQldttxToken(token)`: trả `false` cho chuỗi rỗng, chỉ khoảng trắng, hoặc bắt đầu bằng `ERROR` (không phân biệt hoa thường), buộc `resolveInitialToken` đăng nhập lại nếu có mật khẩu.
  2. Parse body response trước khi kiểm tra lỗi xác thực, bổ sung `isQldttxAuthError(response, parsed)` kiểm tra cả HTTP status `401`/`403` lẫn JSON soft-auth error `{ result: false, code: 401 | 403 }` (hoặc `Number(parsed.code) === 401 | 403` khi không có `parsed.data`).
  3. Khi phát hiện lỗi xác thực và có `options.account.password`, gọi `loginAndGetToken` và retry tối đa đúng **1 lần**, parse lại response mới, trả về `newToken` để caller lưu vào `ExternalAccount`.
  4. Gắn timeout (`AbortSignal.timeout(20000)`) cho các request `fetch` tới cổng QLHT để tránh treo khi cổng trường chậm/gián đoạn.
- **Rationale**:
  - `studentInfo.ts:39` xác nhận cổng QLHT trả HTTP 200 kèm `{ result: false, code: 401 }` khi token hết hạn, nhưng `httpClient.ts:79` chỉ kiểm tra `response.status === 401 || response.status === 403`. Hậu quả là mọi lần đồng bộ với token cũ hết hạn đều thất bại ngay lập tức dù đã lưu đúng mật khẩu QLHT trong `ExternalAccount`.
  - Áp dụng sửa đổi ở `httpClient.ts` giúp đồng loạt các API QLHT (`w-locsinhvieninfo`, lịch học, điểm, lịch thi) đều hưởng cơ chế auto-refresh nhất quán.
- **Alternatives considered**:
  - *Chỉ xử lý retry riêng bên trong `studentInfo.ts`*: gây lặp code và bỏ sót các luồng QLHT khác dùng chung `postQldttxWithAuth`.

---

## Decision 3: Chặn báo thành công giả và chuẩn hóa dữ liệu/giới tính trong `studentInfo.ts`

- **Decision**: Tách helper thuần `src/features/external-portal/server/qldttx-server-service/profileSanitizer.ts` (dùng chung cho cả `studentInfo.ts`, `studentProfileSyncService.ts` và `api/auth/me/route.ts`) và siết chặt kiểm tra phản hồi trong `src/features/external-portal/server/qldttx-server-service/studentInfo.ts`:
  1. `cleanProfileString(value)`: cắt khoảng trắng, trả `null` nếu `null`/`undefined`/rỗng hoặc khớp không phân biệt hoa thường với tập placeholder vô nghĩa (`"null"`, `"undefined"`, `"n/a"`, `"na"`, `"none"`).
  2. `normalizeGenderValue(value)`: không bao giờ chuyển boolean thành chuỗi `"true"`/`"false"`; chuẩn hóa `"nam"`, `"male"`, `"1"` → `"Nam"`; `"nữ"`, `"nu"`, `"female"`, `"0"` → `"Nữ"`; giữ nguyên chuỗi hợp lệ khác sau khi lọc placeholder.
  3. Trong `fetchStudentInfoFromQLDTTX`:
     - Ném lỗi rõ ràng nếu `!response.ok`, hoặc `!parsed || typeof parsed !== 'object'` (HTML/string lỗi), hoặc `parsed.result === false` (bất kỳ `code` nào, không chỉ 401), hoặc `parsed.data === null` khi `'data' in parsed`, hoặc `dataObj` không chứa bất kỳ trường nhận diện hồ sơ sinh viên nào (`Object.keys(dataObj).length === 0` hoặc không khớp danh sách key hồ sơ/định danh sinh viên).
     - Bổ sung trích xuất tùy chọn `hoTen` (`ten_day_du`, `ho_ten`, `hoTen`) và `maLop` (`lop`, `ma_lop`, `maLop`) để hỗ trợ khởi tạo bản ghi `Student` khi chưa có.
- **Rationale**:
  - Hiện tại `studentInfo.ts:39-52` chỉ ném lỗi khi `code === 401`, còn các phản hồi `{ result: false, code: 500, message: ... }` hoặc trang HTML bảo trì sẽ rơi vào `dataObj = {}`, trả 8 trường `null` và khiến `syncStudentProfileFromQLDTTX` trả `{ synced: true }` (báo thành công giả).
  - Việc tách `profileSanitizer.ts` giúp dễ dàng kiểm thử đơn vị thuần túy bằng `tsx` mà không cần DB hay mạng.
- **Alternatives considered**:
  - *Vẫn cho phép response rỗng thành công nếu không lỗi mạng*: vi phạm trực tiếp `FR-007` và `SC-003` (báo thành công giả khi cổng trường lỗi).

---

## Decision 4: Nạp đủ thông tin dự phòng, hợp nhất an toàn và tự tạo bản ghi `Student` trong `studentProfileSyncService.ts`

- **Decision**: Cập nhật `src/features/external-portal/server/studentProfileSyncService.ts`:
  1. Truy vấn `prisma.externalAccount` mỗi khi thiếu token hợp lệ (`!isUsableQldttxToken(token)`) **hoặc** thiếu `extPassword` (thay vì `if (!token && !extPassword)`), nhờ đó ngay cả khi caller chỉ truyền `token` cũ, service vẫn có mật khẩu dự phòng từ DB để tự refresh khi gặp 401.
  2. Khi cập nhật/hợp nhất vào `Student`, dùng `mergeProfileField(incoming, existing)` = `cleanProfileString(incoming) ?? cleanProfileString(existing) ?? null` — đảm bảo giá trị rỗng/rác từ cổng trường không ghi đè dữ liệu hợp lệ hiện có, đồng thời chuỗi rỗng `""` hay `"null"` cũ trong DB sẽ bị thay thế bởi dữ liệu hợp lệ mới.
  3. Nếu chưa có bản ghi `Student` tương ứng `maSV` (tìm theo `mode: 'insensitive'`), tự tạo bản ghi `Student` bằng `prisma.student.create` (với `maSV: normalizedUsername`, `hoTen`, `maLop` và 8 trường vừa đồng bộ) thay vì trả `{ synced: false, reason: 'STUDENT_NOT_FOUND' }`.
  4. Làm sạch `PUT /api/auth/me` (`src/app/api/auth/me/route.ts:123-129`): dùng `cleanProfileString` cho `soDienThoai` và `ghiChu` (khi xóa trống hoặc truyền `null` sẽ lưu `null` thay vì `String(null)` → `"null"`), và dùng `upsert` để tài khoản chưa có bản ghi `Student` cũng lưu được.
- **Rationale**:
  - Giải quyết trọn vẹn `FR-005`, `FR-008`, `FR-009`, `FR-010`, `FR-011` cho cả 4 luồng gọi (`POST /api/auth/me`, `POST /api/auth/login`, `saveAction.ts`, `batchAction.ts` và `executeProfileSync` trong hàng đợi ban đêm).
- **Alternatives considered**:
  - *Bắt buộc Admin phải import `Student` thủ công trước khi sync*: làm hỏng trải nghiệm với tài khoản tạo mới chưa có dòng `Student` (trái `FR-010`).

---

## Decision 5: Hiển thị thông báo phản hồi, đồng bộ state cục bộ và tự nạp lại hồ sơ trên giao diện `UserProfileScreen`

- **Decision**:
  1. Tạo component nhỏ `src/features/auth/components/user-profile-screen/ProfileFeedbackBanner.tsx` (hoặc render trực tiếp trong `UserProfileScreen.tsx` nếu file vẫn < 250 dòng) để hiển thị rõ ràng `successMsg` (xanh lá) và `errorMsg` (đỏ) kèm nút đóng, đặt ngay phía trên nội dung các sub-tab để mọi tab (Tổng quan & Tài khoản liên kết) đều thấy rõ phản hồi.
  2. Trong `UserProfileScreen.tsx`: thêm hàm `refreshCurrentProfile` gọi `GET /api/auth/me` (dùng cookie + fallback Bearer token), tự động chạy trong `useEffect` theo `[currentUser.username]` (có guard chống race condition / unmount) để luôn đồng bộ kết quả từ auto-sync nền sau đăng nhập hoặc chuyển tài khoản, và truyền xuống `useExternalAccounts`.
  3. Trong `useProfileEditor.ts`:
     - Thêm `useEffect` đồng bộ lại `phone` và `note` mỗi khi `currentUser.username` thay đổi (đồng thời reset `isEditing = false`) hoặc khi `student?.soDienThoai` / `student?.ghiChu` / `currentUser?.phoneNumber` thay đổi lúc không ở chế độ đang nhập liệu (`!isEditing`).
     - Dùng helper làm sạch chuỗi trên client (`cleanDisplayValue`) để không hiển thị chữ `"null"`/`"undefined"`.
     - Khi `handleSaveProfile` thành công, lưu `null` khi rỗng (không lưu `""` gây lệch kiểu).
     - Khi `handleSyncProfileFromQlht` thành công, cập nhật đầy đủ `student` (bao gồm `soDienThoai`, `soCMND`, `email1`, `email2`, `noiSinh`, `quocTich`, `gioiTinh`, `ngaySinh`) và đồng bộ `phone` ngay lập tức.
  4. Trong `useExternalAccounts.ts`:
     - Đổi dependency `useEffect` từ `[]` sang `[currentUsername]` để tải lại danh sách tài khoản liên kết đúng theo tài khoản hiện hành khi Admin impersonate/revert.
     - Nhận callback `onProfileSyncRefresh?: () => Promise<void>` và gọi ngay sau khi lưu `QLDTTX_PTTC1` thành công để tab Tổng quan có dữ liệu mới ngay lập tức mà không cần tải lại trang.
  5. Trong `ProfileInfoGrid.tsx`: bảo vệ hiển thị tất cả trường qua `cleanDisplayValue` để chắc chắn giá trị rỗng hoặc `"null"` hiển thị *"Chưa cập nhật"*.
- **Rationale**:
  - Khắc phục triệt để `FR-002`, `FR-003`, `FR-004` và giữ mọi file dưới giới hạn 250–300 dòng theo chuẩn mã nguồn dự án.
- **Alternatives considered**:
  - *Dùng `window.location.reload()` sau khi đồng bộ hoặc liên kết QLHT*: gây giật trang, mất ngữ cảnh tab và không đạt tiêu chí trải nghiệm tức thì (`SC-001`, `SC-004`).

---

## Unknowns / Clarifications Resolved

- Không còn mục `NEEDS CLARIFICATION` nào. Mọi đường dẫn, kiểu dữ liệu Prisma (`Student`, `User`, `ExternalAccount`) và 9 điểm lỗi đều đã được xác minh trực tiếp trong mã nguồn.
