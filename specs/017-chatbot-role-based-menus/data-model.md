# Data Model: Menu Nút Bấm Chatbot Theo Vai Trò (`017-chatbot-role-based-menus`)

**Feature**: `017-chatbot-role-based-menus`  
**Date**: 2026-12-30  
**Prisma Migration Required**: **No** (tái sử dụng bảng `Student` hiện có; trạng thái chờ nhập lưu in-memory ngắn hạn TTL 5 phút).

---

## 1. Existing Persistent Entities Reused (Read-Only)

### `Student` (`prisma/schema.prisma`)
Được truy vấn read-only cho Bộ chọn thành viên lớp (`👥 Chọn sinh viên trong lớp`) và Tìm kiếm nhanh sinh viên khi ở trạng thái chờ nhập:

| Field | Type | Usage in `017` |
|-------|------|----------------|
| `maSV` | `String @id` | Mã sinh viên chính xác, khóa callback nút chọn sinh viên |
| `hoTen` | `String?` | Tên hiển thị trên nút bấm và so khớp tìm kiếm không dấu tiếng Việt |
| `maLop` | `String?` | Ranh giới phân quyền bắt buộc của Lớp trưởng (`maLop === caller.maLop`) và nhãn hiển thị cho Admin |
| `trangThai` | `String?` | Bộ lọc `DANG_HOC` cho danh sách thành viên lớp của Lớp trưởng |

---

## 2. Runtime Domain Types & State Models

### 2.1 `ChatbotPendingLookupAction` & `ChatbotLookupScope`

```ts
export type ChatbotPendingLookupAction =
  | 'PROFILE'
  | 'GRADES'
  | 'EXAM'
  | 'TIMETABLE'
  | 'LMS';

export type ChatbotLookupScope = 'ADMIN' | 'MONITOR';
```

### 2.2 `PendingLookupSession` (In-Memory Store: `pendingLookupStore.ts`)

Lưu theo khóa duy nhất `${platform}:${externalUserId}` (chỉ trong chat riêng 1-1).

| Field | Type | Validation / Rules |
|-------|------|--------------------|
| `action` | `ChatbotPendingLookupAction` | `PROFILE` & `GRADES` chỉ hợp lệ khi `scope === 'ADMIN'` và `user.isAdmin === true` |
| `scope` | `ChatbotLookupScope` | `'ADMIN'` (toàn hệ thống) hoặc `'MONITOR'` (chỉ trong `user.maLop`) |
| `createdAt` | `number` | Epoch ms thời điểm tạo |
| `expiresAt` | `number` | `createdAt + 5 * 60 * 1000` (TTL mặc định 5 phút) |

#### State Transitions

```text
[IDLE]
  │
  ├─(User bấm nút tra cứu / gửi lệnh /tim_*)──► [PENDING_LOOKUP(action, scope, expiresAt)]
  │                                                │
  │                                                ├─(Bấm nút tra cứu khác)──► [PENDING_LOOKUP(newAction, newScope, newExpiresAt)]
  │                                                ├─(Bấm ❌ Hủy / gửi /huy)──► [IDLE]
  │                                                ├─(Gửi lệnh/callback hợp lệ khác)──► [IDLE] + thực thi lệnh mới
  │                                                ├─(Hủy liên kết / thu hồi key / khóa TK)──► [IDLE]
  │                                                ├─(Quá 5 phút không tương tác)──► [EXPIRED -> IDLE]
  │                                                ├─(Nhập từ khóa khớp 1 SV trong phạm vi)──► [IDLE] + trả kết quả tra cứu
  │                                                ├─(Nhập từ khóa khớp >1 SV trong phạm vi)──► Giữ PENDING + trả tối đa 8 nút SV
  │                                                └─(Nhập <2 ký tự hoặc 0 SV khớp)──► Giữ PENDING + nhắc nhập lại / Hủy
```

### 2.3 `RoleMenuContext` & `ChatbotTelegramCommandSync`

```ts
export interface ChatbotRoleContext {
  isAdmin: boolean;
  isMonitor: boolean;
  maLop?: string | null;
}

export type ChatbotTelegramCommandSync =
  | { mode: 'SYNC'; isAdmin: boolean; isMonitor: boolean }
  | { mode: 'RESET' };
```

Mở rộng `ChatbotReply`:
```ts
export interface ChatbotReply {
  text: string;
  buttons?: ChatbotButton[][];
  parseMode?: 'HTML' | 'PLAIN';
  suppressInGroup?: boolean;
  callbackNotice?: string;
  telegramCommandSync?: ChatbotTelegramCommandSync;
}
```

### 2.4 `PaginatedClassMembersPage`

| Field | Type | Validation / Rules |
|-------|------|--------------------|
| `maLop` | `string` | Mã lớp quản lý của Lớp trưởng (bắt buộc không rỗng) |
| `page` | `number` | 1-indexed, tự động clamp trong `[1, totalPages]` |
| `pageSize` | `number` | Mặc định `8` sinh viên / trang |
| `totalCount` | `number` | Tổng số sinh viên `DANG_HOC` thuộc `maLop` |
| `totalPages` | `number` | `Math.max(1, Math.ceil(totalCount / pageSize))` |
| `items` | `Array<{ maSV: string; hoTen: string | null; maLop: string | null }>` | Sắp xếp A→Z theo tên tiếng Việt (`vi`), fallback theo `maSV` |

### 2.5 `StudentSearchMatchResult`

| Field | Type | Validation / Rules |
|-------|------|--------------------|
| `kind` | `'EXACT' \| 'SINGLE' \| 'MULTIPLE' \| 'EMPTY' \| 'TOO_SHORT'` | Kết quả phân loại sau khi chuẩn hóa từ khóa |
| `matches` | `Array<{ maSV: string; hoTen: string | null; maLop: string | null }>` | Tối đa `8` phần tử khi `kind === 'MULTIPLE'` |
| `totalMatches` | `number` | Tổng số bản ghi khớp trong phạm vi quyền (để hiển thị chú thích nếu > 8) |

---

## 3. Validation & Security Invariants

1. **RBAC Re-verification on Every Interaction (FR-007)**:
   - Không bao giờ tin tưởng `callbackData` hay `PendingLookupSession.scope` một cách mù quáng: mỗi lần bấm nút hoặc nộp từ khóa đều kiểm tra lại `user.isAdmin`, `user.isMonitor`, `user.maLop` hiện hành từ `resolveLinkedChatbotUser`.
   - Nếu tài khoản không còn quyền tương ứng: xóa ngay `PendingLookupSession`, từ chối truy cập, trả về Menu chính theo đúng vai trò hiện tại và kèm `telegramCommandSync: { mode: 'SYNC', isAdmin: user.isAdmin, isMonitor: user.isMonitor }` để hạ quyền nút Menu `/` trên Telegram ngay lập tức.
2. **Zero Existence Leakage for Class Monitors**:
   - Với Lớp trưởng không phải Admin, mọi truy vấn tìm kiếm nhanh đều gắn cứng điều kiện `maLop === monitorClass`. Nếu nhập tên hoặc Mã SV của lớp khác, kết quả trả về y hệt như không tìm thấy trong lớp quản lý.
3. **Telegram `callback_data` Size Cap (≤ 64 bytes)**:
   - Tất cả callback prefix và tham số được thiết kế ngắn gọn (tối đa ~42 byte), tuyệt đối không nhồi họ tên hay dữ liệu tự do vào `callback_data`.
