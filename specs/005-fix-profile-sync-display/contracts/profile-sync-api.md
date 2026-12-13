# Interface Contracts: Sửa Lỗi Đồng Bộ Và Hiển Thị Thông Tin Hồ Sơ Người Dùng

**Feature**: `005-fix-profile-sync-display`  
**Date**: 2026-12-13

---

## 1. Auth Session HTTP Endpoints

### 1.1 `POST /api/auth/login`
- **Cookie (`auth_token`)**: Giữ nguyên JWT payload gọn nhẹ (`id`, `username`, `role`, `roles`, `isAdmin`, `isMonitor`, `fullName`, `phoneNumber`, `lop`) — **không** nhúng `student` vào JWT.
- **Response `200 OK`**:
  ```json
  {
    "success": true,
    "token": "<jwt>",
    "user": {
      "id": 1,
      "username": "B25TXCN001",
      "role": "sinh_vien",
      "roles": ["sinh_vien"],
      "isAdmin": false,
      "isMonitor": false,
      "fullName": "Nguyễn Văn A",
      "phoneNumber": "0901234567",
      "lop": "D25TXCN01-K",
      "student": {
        "maSV": "B25TXCN001",
        "hoLot": "Nguyễn Văn",
        "ten": "A",
        "hoTen": "Nguyễn Văn A",
        "gioiTinh": "Nam",
        "ngaySinh": "01/01/2000",
        "maLop": "D25TXCN01-K",
        "trangThai": "DANG_HOC",
        "soDienThoai": "0901234567",
        "soCMND": "001200012345",
        "email1": "a@example.com",
        "email2": "a@ptit.edu.vn",
        "noiSinh": "Hà Nội",
        "quocTich": "Việt Nam",
        "ghiChu": ""
      }
    }
  }
  ```

### 1.2 `POST /api/auth/impersonate` & `POST /api/auth/revert-impersonate`
- **Response `200 OK`**: Bổ sung đầy đủ `roles` và `student` (dùng chung `formatStudentSessionProfile`) trong `user`, tương đồng với `POST /api/auth/login` và `GET /api/auth/me`.

### 1.3 `GET /api/auth/me`
- **Response `200 OK`**: Giữ nguyên hợp đồng hiện có, chuẩn hóa toàn bộ trường chuỗi qua `cleanProfileString` (không trả `"null"`/`"undefined"`) và bổ sung `trangThai` trong `user.student`.

### 1.4 `PUT /api/auth/me`
- **Request Body**:
  ```json
  {
    "soDienThoai": "0901234567" | "" | null,
    "ghiChu": "Ghi chú..." | "" | null
  }
  ```
- **Behavior**:
  - Làm sạch `soDienThoai` và `ghiChu` bằng `cleanProfileString` (giá trị rỗng/`null`/`"null"` → lưu `null` vào DB).
  - Nếu tài khoản chưa có bản ghi `Student`, thực hiện `upsert` theo `maSV: authUser.username` để không lỗi 500.
- **Response `200 OK`**:
  ```json
  {
    "success": true,
    "message": "Cập nhật thông tin thành công",
    "student": { "...cleaned student record..." }
  }
  ```

### 1.5 `POST /api/auth/me` (Manual Sync QLHT)
- **Behavior**: Gọi `syncStudentProfileFromQLDTTX({ username: authUser.username, skipIfNoAccount: false })`.
- **Response `200 OK`**:
  ```json
  {
    "success": true,
    "message": "Đã đồng bộ thông tin cá nhân từ Cổng QLHT thành công!",
    "student": {
      "maSV": "B25TXCN001",
      "hoTen": "Nguyễn Văn A",
      "maLop": "D25TXCN01-K",
      "ngaySinh": "01/01/2000",
      "gioiTinh": "Nam",
      "soDienThoai": "0901234567",
      "soCMND": "001200012345",
      "email1": "a@example.com",
      "email2": "a@ptit.edu.vn",
      "noiSinh": "Hà Nội",
      "quocTich": "Việt Nam"
    }
  }
  ```
- **Response `400 Bad Request`**: Trả `{ "error": "<thông báo lỗi cụ thể tiếng Việt>" }` khi chưa liên kết QLHT, sai mật khẩu QLHT khi refresh token, hoặc cổng QLHT trả lỗi/dữ liệu không hợp lệ.

---

## 2. Internal Server Service Contracts

### 2.1 `postQldttxWithAuth` (`src/features/external-portal/server/qldttx-server-service/httpClient.ts`)
- **Invariants**:
  - Token bắt đầu bằng `ERROR` hoặc chuỗi rỗng bị coi là không hợp lệ → gọi `getValidTokenOrRefresh` nếu có `account.password`.
  - Mọi yêu cầu `fetch` có giới hạn timeout 20 giây (`AbortSignal.timeout(20000)`).
  - Parse JSON/text trước khi kiểm tra auth; nếu HTTP `401`/`403` **hoặc** `parsed.result === false && (Number(parsed.code) === 401 || Number(parsed.code) === 403)` **hoặc** `(Number(parsed.code) === 401 || Number(parsed.code) === 403) && !parsed.data` và có `account.password` → đăng nhập lại lấy token mới và retry **đúng 1 lần**, trả kèm `newToken`.

### 2.2 `fetchStudentInfoFromQLDTTX` (`src/features/external-portal/server/qldttx-server-service/studentInfo.ts`)
- **Invariants**:
  - Ném `Error` tiếng Việt rõ nguyên nhân khi `!response.ok`, response không phải JSON object, `parsed.result === false`, `parsed.data === null`, hoặc `dataObj` không chứa trường nhận diện hồ sơ sinh viên hợp lệ.
  - Chuẩn hóa mọi trường bằng `cleanProfileString` và `normalizeGenderValue`.
  - Trả về `{ profile: QldttxStudentProfileInfo, newToken?: string }`, bổ sung `hoTen?: string | null` và `maLop?: string | null` trong `QldttxStudentProfileInfo`.

### 2.3 `syncStudentProfileFromQLDTTX` (`src/features/external-portal/server/studentProfileSyncService.ts`)
- **Invariants**:
  - Truy vấn `ExternalAccount` mỗi khi thiếu token hợp lệ **hoặc** thiếu `extPassword`.
  - Lưu lại `newToken` vào `ExternalAccount` khi được refresh.
  - Cập nhật `Student` hiện có bằng `mergeProfileField`; nếu chưa có `Student` cho `normalizedUsername`, tự động tạo mới `Student` với dữ liệu vừa đồng bộ.
  - Không bao giờ trả `{ synced: true }` nếu `fetchStudentInfoFromQLDTTX` thất bại.

---

## 3. UI & Client Hook Contracts

### 3.1 `UserProfileScreen` (`src/features/auth/components/UserProfileScreen.tsx`)
- Render hộp thông báo `ProfileFeedbackBanner` hiển thị `successMsg` và `errorMsg` (kèm nút đóng thủ công) phía trên nội dung các sub-tab.
- Tự động gọi `GET /api/auth/me` khi mount hoặc khi `currentUser.username` thay đổi để cập nhật dữ liệu hồ sơ mới nhất vào `onProfileUpdated`.

### 3.2 `useProfileEditor` (`src/features/auth/components/user-profile-screen/useProfileEditor.ts`)
- Đồng bộ `phone` và `note` theo `currentUser.username` và `student` (khi `!isEditing`), reset `isEditing = false` khi đổi tài khoản.
- Cập nhật đầy đủ `currentUser.student` và `phone` sau khi `POST /api/auth/me` hoặc `PUT /api/auth/me` thành công.

### 3.3 `useExternalAccounts` (`src/features/auth/components/user-profile-screen/useExternalAccounts.ts`)
- Re-fetch `/api/external-accounts` mỗi khi `currentUsername` thay đổi.
- Gọi `onProfileSyncRefresh?.()` ngay sau khi lưu tài khoản `QLDTTX_PTTC1` thành công.
