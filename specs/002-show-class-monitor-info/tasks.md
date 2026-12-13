---

description: "Task list for displaying class monitor info when clicking a monitored class in Co cau sinh vien"
---

# Tasks: Hiển Thị Thông Tin Lớp Trưởng Từ Mục Cơ Cấu Sinh Viên

**Input**: Design documents from `/specs/002-show-class-monitor-info/`

**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/ui-contracts.md`, `quickstart.md`

**Tests**: Dự án chưa cài đặt framework unit test; kiểm chứng được thực hiện bằng kiểm tra kiểu tĩnh (`npm run lint`), production build (`npm run build`), kiểm thử logic thuần qua `tsx` và xác minh các kịch bản trong `quickstart.md`.

**Organization**: Tasks được phân nhóm theo User Story (`US1`, `US2`, `US3`) để triển khai tuần tự từ MVP đến đầy đủ các tình huống biên.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Có thể chạy song song (khác tệp, không phụ thuộc vào task chưa hoàn tất)
- **[Story]**: Nhãn User Story tương ứng (`[US1]`, `[US2]`, `[US3]`)
- Mỗi task đều nêu rõ đường dẫn tệp chính xác tính từ thư mục gốc dự án

## Path Conventions

- Next.js App Router feature module: `src/features/envelope-settlement/components/`

---

## Phase 1: Setup (Baseline Verification)

**Purpose**: Xác nhận trạng thái biên dịch sạch và các helper dùng chung trước khi triển khai

- [X] T001 Run baseline TypeScript check (`npm run lint`) and confirm `LoginUser`, `isUserMonitor`, and `isUserAdmin` exports in `src/types/domain.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Chuẩn bị hàm tra cứu lớp trưởng chuẩn hóa và cập nhật interface props dùng chung cho toàn bộ các User Story

- [X] T002 Add `normalizeClassKey`, `buildMonitorClassKeys`, and `findMonitorsForClass` pure helpers (case-insensitive trim matching, username deduplication, stable Vietnamese sort) in `src/features/envelope-settlement/components/room-students-modal/utils.ts`
- [X] T003 [P] Add optional `loginUsers?: LoginUser[]` prop to `RoomStudentsModalProps` in `src/features/envelope-settlement/components/room-students-modal/types.ts`

**Checkpoint**: Nền tảng hàm tra cứu và kiểu dữ liệu đã sẵn sàng — bắt đầu triển khai các User Story.

---

## Phase 3: User Story 1 - Xem thông tin lớp trưởng khi chọn một lớp đã có lớp trưởng trong Cơ cấu sinh viên (Priority: P1) 🎯 MVP

**Goal**: Khi nhấn vào nhãn lớp đã có lớp trưởng trong mục **Cơ cấu sinh viên** (Desktop & Mobile), hộp thoại Danh Sách Sinh Viên Trong Phòng mở ra ở trạng thái đã lọc đúng lớp đó và hiển thị nổi bật thẻ **Thông tin lớp trưởng** ngay phía trên bảng sinh viên kèm thao tác gọi nhanh/sao chép SĐT.

**Independent Test**: Mở `/monitor/envelope-all`, nhấn vào nhãn lớp có lớp trưởng ở mục Cơ cấu sinh viên và xác nhận thẻ Thông tin lớp trưởng hiển thị đầy đủ (họ tên, MSSV, lớp, vai trò, SĐT kèm link `tel:` và nút sao chép nhanh) ngay phía trên danh sách sinh viên của lớp đó.

### Implementation for User Story 1

- [X] T004 [US1] Extend `useRoomStudentsModal` to accept `loginUsers` and return memoized `monitorClassKeys` and `selectedClassMonitors` reactive to `selectedClass` in `src/features/envelope-settlement/components/room-students-modal/useRoomStudentsModal.ts` (depends on T002)
- [X] T005 [P] [US1] Create responsive `ClassMonitorInfoBanner` component displaying monitor full name, student ID, class, role badge, clickable `tel:` phone link, and copy-phone action with 2-second confirmation feedback in `src/features/envelope-settlement/components/room-students-modal/ClassMonitorInfoBanner.tsx`
- [X] T006 [US1] Wire `loginUsers`, `selectedClassMonitors`, and `ClassMonitorInfoBanner` inside `src/features/envelope-settlement/components/RoomStudentsModal.tsx` (depends on T003, T004, T005)
- [X] T007 [US1] Pass `loginUsers={loginUsers}` from `AllMonitorsEnvelopes` to `RoomStudentsModal` in `src/features/envelope-settlement/components/AllMonitorsEnvelopes.tsx` (depends on T006)

**Checkpoint**: User Story 1 hoàn tất (MVP) — nhấn vào bất kỳ lớp nào có lớp trưởng ở Cơ cấu sinh viên sẽ hiển thị ngay thẻ thông tin lớp trưởng cùng danh sách sinh viên của lớp đó.

---

## Phase 4: User Story 2 - Giữ nguyên trải nghiệm xem danh sách sinh viên và xử lý lớp chưa có lớp trưởng (Priority: P2)

**Goal**: Chuẩn hóa nhận diện lớp có lớp trưởng không phân biệt hoa/thường và khoảng trắng thừa trên toàn màn hình `/monitor/envelope-all`, bổ sung tooltip gợi ý và chỉ báo vương miện nhỏ trên chip lọc lớp trong hộp thoại, đồng thời giữ nguyên trải nghiệm khi chọn `"Tất cả"` hoặc lớp chưa có lớp trưởng.

**Independent Test**: Nhấn lớp chưa có lớp trưởng xác nhận vẫn mở đúng danh sách SV và không hiện thẻ lớp trưởng; đổi chip lọc lớp bên trong modal xác nhận thẻ lớp trưởng tự cập nhật hoặc tự ẩn khi chuyển sang `"Tất cả"` / lớp chưa có lớp trưởng; kiểm tra tooltip trên Desktop & Mobile.

### Implementation for User Story 2

- [X] T008 [P] [US2] Normalize `monitorClasses` keys using `trim().toUpperCase()` and update `monitoredClassesInRoom` check in `src/features/envelope-settlement/components/all-monitors-envelopes/useAllMonitorsEnvelopes.ts`
- [X] T009 [P] [US2] Use normalized `monitorClasses` lookup and update monitored-class button tooltip text in `src/features/envelope-settlement/components/all-monitors-envelopes/DesktopEnvelopeTable.tsx` (depends on T008)
- [X] T010 [P] [US2] Use normalized `monitorClasses` lookup and update monitored-class button tooltip text in `src/features/envelope-settlement/components/all-monitors-envelopes/MobileEnvelopeList.tsx` (depends on T008)
- [X] T011 [US2] Add optional `monitorClassKeys?: Set<string>` prop with subtle Crown indicator on monitored class chips in `src/features/envelope-settlement/components/room-students-modal/RoomStudentsToolbar.tsx` and pass `monitorClassKeys` from `src/features/envelope-settlement/components/RoomStudentsModal.tsx` (depends on T004, T006)

**Checkpoint**: User Story 1 và User Story 2 hoàn tất — đồng bộ nhận diện lớp có lớp trưởng trên bảng máy tính, thẻ di động và chip lọc trong hộp thoại.

---

## Phase 5: User Story 3 - Xử lý rõ ràng các trường hợp lớp có nhiều lớp trưởng hoặc thiếu thông tin liên hệ (Priority: P3)

**Goal**: Đảm bảo hiển thị đầy đủ, rõ ràng và không lỗi khi một lớp có từ 2 lớp trưởng trở lên hoặc khi hồ sơ lớp trưởng thiếu họ tên/số điện thoại, và kiểm chứng tự động mọi tình huống biên của logic tra cứu.

**Independent Test**: Chạy kiểm chứng tự động qua `tsx` với dữ liệu mẫu (nhiều lớp trưởng, trùng username, khác hoa/thường + khoảng trắng, thiếu SĐT/họ tên, user thường, `'ALL'`) và rà soát hiển thị responsive trong `ClassMonitorInfoBanner.tsx`.

### Implementation for User Story 3

- [X] T012 [US3] Verify multi-monitor count badge, responsive stacked/grid layout for multiple monitors, and `"Chưa cập nhật"` fallback without broken `tel:`/copy actions when `fullName` or `phoneNumber` is blank in `src/features/envelope-settlement/components/room-students-modal/ClassMonitorInfoBanner.tsx` (depends on T005)
- [X] T013 [US3] Run `tsx` assertions validating `findMonitorsForClass` and `buildMonitorClassKeys` across case/whitespace normalization, multiple monitors, duplicate usernames, missing contact fields, non-monitor users, and `'ALL'` / unmonitored classes in `src/features/envelope-settlement/components/room-students-modal/utils.ts` (depends on T002)

**Checkpoint**: Toàn bộ 3 User Story và mọi tình huống biên đã được kiểm chứng đầy đủ.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Kiểm chứng biên dịch tĩnh, production build và rà soát toàn bộ kịch bản trong `quickstart.md`

- [X] T014 Run TypeScript check (`npm run lint`) and production build (`npm run build`) to confirm zero errors across `src/features/envelope-settlement/`
- [X] T015 Review final diff and verify all criteria in `specs/002-show-class-monitor-info/quickstart.md` (including file length hygiene < 250 lines/file)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Bắt đầu ngay (`T001`).
- **Phase 2 (Foundational)**: Phụ thuộc `T001`; `T002` và `T003` chạy song song được.
- **Phase 3 (US1 - P1)**: Phụ thuộc Phase 2 (`T004` + `T005` song song → `T006` → `T007`).
- **Phase 4 (US2 - P2)**: `T008` độc lập với Phase 3; `T009` & `T010` chạy song song sau `T008`; `T011` phụ thuộc `T004`, `T006`.
- **Phase 5 (US3 - P3)**: `T012` phụ thuộc `T005`; `T013` phụ thuộc `T002`.
- **Phase 6 (Polish)**: Phụ thuộc hoàn tất toàn bộ Phase 3, 4 và 5.

### Parallel Opportunities

- **Phase 2**: `T002` và `T003` chạy song song.
- **Phase 3 (US1)**: `T004` và `T005` chạy song song.
- **Phase 4 (US2)**: `T009` và `T010` chạy song song (sau `T008`), và song song với `T011`.

---

## Parallel Example: User Story 1

```bash
Task: "T004 [US1] Extend useRoomStudentsModal in src/features/envelope-settlement/components/room-students-modal/useRoomStudentsModal.ts"
Task: "T005 [P] [US1] Create ClassMonitorInfoBanner in src/features/envelope-settlement/components/room-students-modal/ClassMonitorInfoBanner.tsx"
```

## Parallel Example: User Story 2

```bash
Task: "T009 [P] [US2] Update normalized lookup and tooltip in src/features/envelope-settlement/components/all-monitors-envelopes/DesktopEnvelopeTable.tsx"
Task: "T010 [P] [US2] Update normalized lookup and tooltip in src/features/envelope-settlement/components/all-monitors-envelopes/MobileEnvelopeList.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1 (`T001`) + Phase 2 (`T002`, `T003`).
2. Phase 3 (`T004`–`T007` — User Story 1).
3. **STOP & VALIDATE**: Kiểm chứng nhấn lớp có lớp trưởng hiển thị ngay thẻ thông tin lớp trưởng trong hộp thoại Danh Sách Sinh Viên Trong Phòng.

### Full Incremental Delivery

1. Phase 1 + Phase 2 → Hàm tra cứu thuần và kiểu props sẵn sàng.
2. Phase 3 (US1) → Thẻ `ClassMonitorInfoBanner` hoạt động trong `RoomStudentsModal` (MVP).
3. Phase 4 (US2) → Chuẩn hóa so khớp mã lớp, cập nhật tooltip ngoài bảng/thẻ và icon Crown trên chip lọc trong modal.
4. Phase 5 (US3) → Kiểm chứng đa lớp trưởng, thiếu thông tin liên hệ và chạy `tsx` assertions.
5. Phase 6 (Polish) → `npm run lint`, `npm run build` và đối chiếu `quickstart.md`.
