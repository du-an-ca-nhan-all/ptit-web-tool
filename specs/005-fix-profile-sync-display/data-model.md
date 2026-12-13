# Data Model: Sửa Lỗi Đồng Bộ Và Hiển Thị Thông Tin Hồ Sơ Người Dùng

**Feature**: `005-fix-profile-sync-display`  
**Date**: 2026-12-13  
**Database Schema Impact**: Không thay đổi schema PostgreSQL / Prisma (không cần migration). Toàn bộ sửa đổi nằm ở chuẩn hóa dữ liệu, quy tắc hợp nhất, truy vấn/tạo bản ghi `Student`, và payload phiên làm việc.

---

## 1. Entities & Fields

### 1.1 `Student` (Prisma model hiện có — `prisma/schema.prisma`)

| Field | Type | Nullable | Source | Sanitization & Merge Rule |
|-------|------|----------|--------|---------------------------|
| `maSV` | `String` (unique) | No | Định danh sinh viên (in hoa, trimmed) | Khóa đối chiếu `equals(..., mode: 'insensitive')`; khi tạo mới dùng `normalizedUsername` |
| `hoTen` | `String?` | Yes | Import / QLHT (`ten_day_du`, `ho_ten`, `hoTen`) | Chỉ điền khi tạo mới hoặc khi trường hiện tại đang trống |
| `maLop` | `String?` | Yes | Import / QLHT (`lop`, `ma_lop`, `maLop`) | Chỉ điền khi tạo mới hoặc khi trường hiện tại đang trống |
| `trangThai` | `String?` | Yes | Hệ thống (default `"DANG_HOC"`) | Trả kèm trong session payload để banner hồ sơ hiển thị đúng trạng thái |
| `ngaySinh` | `String?` | Yes | QLHT (`ngay_sinh`, `ngaysinh`, `ngaySinh`) | `mergeProfileField(incoming, existing)` |
| `gioiTinh` | `String?` | Yes | QLHT (`gioi_tinh`, `gioitinh`, `gioiTinh`, `phai`) | `mergeProfileField(normalizeGender(incoming), normalizeGender(existing))` |
| `soDienThoai` | `String?` | Yes | Người dùng sửa (`PUT /api/auth/me`) hoặc QLHT (`dien_thoai`, `so_dien_thoai`, `dienthoai`, `soDienThoai`, `sdt`) | `PUT /api/auth/me`: `cleanProfileString(input)` (cho phép xóa thành `null`). Sync QLHT: `mergeProfileField(incoming, existing)` |
| `soCMND` | `String?` | Yes | QLHT (`so_cmnd`, `cmnd`, `so_cccd`, `cccd`, `soCmnd`, `so_cmt`) | `mergeProfileField(incoming, existing)` |
| `email1` | `String?` | Yes | QLHT (`email`, `email1`, `email_1`) | `mergeProfileField(incoming, existing)` |
| `email2` | `String?` | Yes | QLHT (`email2`, `email_2`) | `mergeProfileField(incoming, existing)` |
| `noiSinh` | `String?` | Yes | QLHT (`noi_sinh`, `noisinh`, `noiSinh`) | `mergeProfileField(incoming, existing)` |
| `quocTich` | `String?` | Yes | QLHT (`quoc_tich`, `quoctich`, `quocTich`) | `mergeProfileField(incoming, existing)` |
| `ghiChu` | `String?` | Yes | Người dùng sửa (`PUT /api/auth/me`) hoặc quản lý | `PUT /api/auth/me`: `cleanProfileString(input)` (cho phép xóa thành `null`) |

### 1.2 `ExternalAccount` (Prisma model hiện có — `systemKey = 'QLDTTX_PTTC1'`)

| Field | Role trong luồng đồng bộ hồ sơ |
|-------|--------------------------------|
| `username` | Khóa đối chiếu (case-insensitive) với `User.username` / `Student.maSV` |
| `systemKey` | `'QLDTTX_PTTC1'` |
| `extUsername` | Tên đăng nhập cổng QLHT (fallback về `normalizedUsername`) |
| `extPassword` | Mật khẩu QLHT đã lưu — luôn được nạp dự phòng khi cần tự làm mới token hết hạn |
| `token` | Access token gần nhất; bị bỏ qua nếu rỗng hoặc bắt đầu bằng `ERROR`; được cập nhật lại kèm `status = 'CONNECTED'` & `lastSyncAt = now()` mỗi khi auto-refresh thành công |

### 1.3 `UserSessionStudentProfile` (DTO trả về trong JSON của mọi auth endpoint)

```ts
export interface UserSessionStudentProfile {
  maSV: string;
  hoLot: string;
  ten: string;
  hoTen: string;
  gioiTinh: string | null;
  ngaySinh: string | null;
  maLop: string;
  trangThai: string;
  soDienThoai: string | null;
  soCMND: string | null;
  email1: string | null;
  email2: string | null;
  noiSinh: string | null;
  quocTich: string | null;
  ghiChu: string;
  examCount?: number;
  exams?: Array<{
    id: number;
    MaMH: string;
    TenMH: string;
    MAPTHI: string;
    NgayThi: string;
    GioThi: string;
    MaHTThi: string;
    SoPhutThi: string;
    isPostponed: boolean;
  }>;
}
```

---

## 2. Validation & Sanitization Rules

1. **Placeholder Rejection (`cleanProfileString`)**:
   - Đầu vào `null`, `undefined`, boolean (với các trường chuỗi thường), hoặc chuỗi chỉ gồm khoảng trắng → trả `null`.
   - Sau `.trim()`, nếu giá trị viết thường thuộc tập `{ "null", "undefined", "n/a", "na", "none" }` → trả `null`.
   - Chuỗi hợp lệ còn lại → trả chuỗi đã `.trim()`.
2. **Gender Normalization (`normalizeGenderValue`)**:
   - Nếu `value === null || value === undefined || typeof value === 'boolean'` → trả `null` (tránh biến `phai: false` thành chuỗi `"false"`).
   - Sau `cleanProfileString`, chuẩn hóa:
     - `'nam' | 'male' | '1'` → `'Nam'`
     - `'nữ' | 'nu' | 'female' | '0'` → `'Nữ'`
     - Giá trị chuỗi hợp lệ khác → giữ nguyên sau khi trim.
3. **Safe Field Merge (`mergeProfileField(incoming, existing)`)**:
   - `cleanProfileString(incoming) ?? cleanProfileString(existing) ?? null`
   - Đảm bảo 3 tính chất:
     - Có giá trị mới hợp lệ → cập nhật giá trị mới.
     - Giá trị mới trống/placeholder, giá trị cũ hợp lệ → bảo toàn giá trị cũ.
     - Giá trị cũ rỗng `""` hoặc rác `"null"`, giá trị mới hợp lệ → ghi đè sạch bằng giá trị mới.
4. **QLDTTX Payload Validity (`validateQldttxStudentInfoResponse`)**:
   - Phải có `response.ok === true`.
   - `parsed` phải là object (không phải `null`, `string`, `array`).
   - `parsed.result !== false`.
   - Nếu `parsed` có key `data` và `parsed.data === null` → ném lỗi.
   - `dataObj` phải có ít nhất một thuộc tính nhận diện hồ sơ sinh viên (trong tập key sinh viên/hồ sơ QLHT) → tránh coi `{}` hay phản hồi lỗi lạ là đồng bộ thành công.

---

## 3. State Transitions

### 3.1 Token & Sync Lifecycle
```text
[Stored ExternalAccount]
   ├─ token missing or starts with "ERROR"
   │     └─ has extPassword? ──Yes──> loginAndGetToken() ──> POST w-locsinhvieninfo
   │                          └─No──> Throw clear error (missing credentials)
   └─ token usable
         └─ POST w-locsinhvieninfo
               ├─ HTTP 401/403 OR JSON { result: false, code: 401/403 }
               │     └─ has extPassword? ──Yes──> loginAndGetToken() ──> Retry POST ONCE
               │     │                             ├─ Success ──> Persist newToken + Upsert Student
               │     │                             └─ Fail    ──> Throw clear auth error (preserve existing Student)
               │     └─No──> Throw clear auth error (request re-link)
               ├─ Non-auth error / invalid payload / timeout
               │     └─ Throw clear error (NO false success, preserve existing Student)
               └─ Valid student payload
                     └─ Update existing Student OR Create new Student ──> Return { synced: true, student }
```

### 3.2 Client Profile State Synchronization
```text
[Login / Impersonate / Revert] ──> Response includes user.student ──> Immediate full render
[Open UserProfileScreen / username changes]
   ├─ Reset edit mode + sync phone/note from currentUser.student
   ├─ Fetch GET /api/auth/me ──> Hydrate latest DB/background-sync values into currentUser + phone/note
   └─ Fetch GET /api/external-accounts (re-runs on currentUsername change)
[Save External Account (QLDTTX_PTTC1)] ──> Server auto-syncs profile ──> Client refreshes GET /api/auth/me ──> Overview updated
[Click "Đồng Bộ QLHT"] ──> POST /api/auth/me ──> Update currentUser + phone + show ProfileFeedbackBanner (success or error)
```
