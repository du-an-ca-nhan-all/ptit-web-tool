# Implementation Plan: Sửa Lỗi Đồng Bộ Và Hiển Thị Thông Tin Hồ Sơ Người Dùng

**Branch**: `005-fix-profile-sync-display` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/005-fix-profile-sync-display/spec.md`

## Summary

Khắc phục toàn diện 9 lỗi kỹ thuật khiến thông tin cá nhân sinh viên (Số CMND / CCCD, Email 1, Email 2, Số điện thoại, Nơi sinh, Quốc tịch, Giới tính, Ngày sinh, Ghi chú) đôi khi không hiển thị hoặc không đồng bộ được từ cổng QLHT (`qldttx.pttc1.edu.vn`). Giải pháp gồm 3 lớp thống nhất:
1. **Lớp đồng bộ QLHT & làm sạch dữ liệu**: Tự động phát hiện lỗi hết phiên kể cả dạng HTTP 200 `{ result: false, code: 401/403 }`, bỏ qua token lỗi `ERROR...`, thêm timeout 20s trong `httpClient.ts`, chặn báo thành công giả ở `studentInfo.ts`, nạp đủ mật khẩu dự phòng + hợp nhất trường an toàn + tự tạo bản ghi `Student` khi chưa có trong `studentProfileSyncService.ts`, và không lưu chuỗi `"null"` trong `PUT /api/auth/me`.
2. **Lớp phiên xác thực (Auth APIs)**: Tạo helper `formatStudentSessionProfile` trả nhất quán đầy đủ trường `student` (và `roles`) trong phản hồi JSON của `POST /api/auth/login`, `POST /api/auth/impersonate`, `POST /api/auth/revert-impersonate` và `GET /api/auth/me` trong khi giữ JWT cookie gọn nhẹ.
3. **Lớp giao diện Hồ sơ cá nhân**: Hiển thị banner phản hồi thành công/lỗi trên `UserProfileScreen`, tự làm mới hồ sơ từ `GET /api/auth/me` khi mở trang/đổi tài khoản/sau khi liên kết QLHT, đồng bộ lại state `phone`/`note`/`externalAccounts` khi đổi người dùng, và lọc chuỗi placeholder trên `ProfileInfoGrid`.

## Technical Context

**Language/Version**: TypeScript 5.8, Node.js (Next.js 16.3.1 App Router, React 19)  
**Primary Dependencies**: Next.js 16.3.1, React 19, Prisma Client 6.19.3, Zod, Lucide React, Tailwind CSS  
**Storage**: PostgreSQL 16 (qua Prisma ORM; giữ nguyên schema hiện có, không migration)  
**Testing**: Kiểm thử đơn vị/hợp đồng tự động bằng `npx tsx` (mock `fetch` + unit assertions), `npm run lint`, `npm run build`  
**Target Platform**: Web application (Desktop & Mobile responsive browsers) + Next.js Node.js server runtime  
**Project Type**: Full-stack Next.js App Router web application (`src/app/api/*` + `src/features/*`)  
**Performance Goals**: Phản hồi giao diện hiển thị hồ sơ tức thì sau đăng nhập/chuyển tài khoản (< 100ms client render); đồng bộ QLHT có timeout tối đa 20s mỗi lần gọi, hiển thị thông báo kết quả trong < 1s sau khi API trả về  
**Constraints**: Không thay đổi DB schema; không nhúng `student` vào JWT cookie (giữ cookie < 4KB); tuân thủ giới hạn độ dài file (~250–300 dòng/file); không làm vỡ các caller hiện có của `postQldttxWithAuth` và `syncStudentProfileFromQLDTTX`  
**Scale/Scope**: Toàn bộ người dùng/sinh viên trong hệ thống (~vài trăm đến vài nghìn tài khoản), bao phủ 4 luồng đồng bộ (thủ công, sau đăng nhập, sau liên kết QLHT, hàng đợi đồng bộ ban đêm) và 4 API phiên đăng nhập

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- Tệp `.specify/memory/constitution.md` hiện vẫn là template mặc định chưa có nguyên tắc dự án riêng. Do đó áp dụng các chuẩn mực kỹ thuật đang duy trì xuyên suốt kho mã nguồn:
  - **Modular & Small Files**: Tách helper thuần (`profileSanitizer.ts`, `userSessionPayload.ts`, `ProfileFeedbackBanner.tsx`) để tránh phình to các file hiện có (`UserProfileScreen.tsx`, `httpClient.ts`, `studentProfileSyncService.ts`). → **PASS** (trước & sau Phase 1).
  - **Zero Breaking Changes**: Giữ tương thích ngược 100% với mọi caller hiện có của `postQldttxWithAuth`, `fetchStudentInfoFromQLDTTX`, `syncStudentProfileFromQLDTTX`, `GET/PUT/POST /api/auth/me`. → **PASS** (trước & sau Phase 1).
  - **Verification Gate**: Kiểm chứng mọi helper & mock HTTP flow qua `npx tsx`, vượt qua `npm run lint` và `npm run build`. → **PASS** (trước & sau Phase 1).

## Project Structure

### Documentation (this feature)

```text
specs/005-fix-profile-sync-display/
├── plan.md                        # Kế hoạch kỹ thuật (/speckit-plan)
├── research.md                    # Phase 0: 9 lỗi gốc & quyết định thiết kế
├── data-model.md                  # Phase 1: Quy tắc làm sạch, hợp nhất & vòng đời trạng thái
├── quickstart.md                  # Phase 1: Hướng dẫn kiểm chứng tự động & thủ công
├── contracts/
│   └── profile-sync-api.md        # Phase 1: Hợp đồng API, service & UI hooks
├── checklists/
│   └── requirements.md            # Checklist chất lượng đặc tả (16/16 PASS)
└── tasks.md                       # Phase 2 (/speckit-tasks - chưa tạo ở bước này)
```

### Source Code (repository root)

```text
src/
├── app/api/auth/
│   ├── login/route.ts                                            # [MODIFY] Gắn student đã chuẩn hóa vào response.user
│   ├── impersonate/route.ts                                      # [MODIFY] Gắn roles & student đã chuẩn hóa vào response.user
│   ├── revert-impersonate/route.ts                               # [MODIFY] Gắn roles & student đã chuẩn hóa vào response.user
│   └── me/route.ts                                               # [MODIFY] Dùng formatStudentSessionProfile, làm sạch PUT & upsert Student, trả lỗi chi tiết hơn ở POST
├── features/
│   ├── auth/
│   │   ├── server/
│   │   │   └── userSessionPayload.ts                             # [NEW] Helper chuẩn hóa student profile cho mọi auth response
│   │   └── components/
│   │       ├── UserProfileScreen.tsx                             # [MODIFY] Render ProfileFeedbackBanner, tự nạp GET /api/auth/me theo username, truyền refresh xuống useExternalAccounts
│   │       ├── user-profile-screen/
│   │       │   ├── ProfileFeedbackBanner.tsx                     # [NEW] Banner thông báo thành công / lỗi có nút đóng
│   │       │   ├── useProfileEditor.ts                           # [MODIFY] Đồng bộ phone/note theo currentUser/student, reset edit khi đổi user, xử lý giá trị rỗng/null sạch
│   │       │   └── useExternalAccounts.ts                        # [MODIFY] Re-fetch theo [currentUsername], gọi refresh profile sau khi lưu QLDTTX_PTTC1
│   │       └── Profile/profile-overview-tab/
│   │           └── ProfileInfoGrid.tsx                           # [MODIFY] Bảo vệ hiển thị trường rỗng/placeholder thành "Chưa cập nhật"
│   └── external-portal/
│       └── server/
│           ├── studentProfileSyncService.ts                      # [MODIFY] Luôn nạp ExternalAccount khi thiếu token/password, merge sạch, tự tạo Student nếu chưa có
│           ├── global-sync-queue-server-service/
│           │   └── jobExecutors.ts                               # [MODIFY] Cập nhật thông báo chi tiết hơn khi executeProfileSync lỗi/thành công
│           └── qldttx-server-service/
│               ├── types.ts                                      # [MODIFY] Bổ sung hoTen?, maLop? vào QldttxStudentProfileInfo
│               ├── profileSanitizer.ts                           # [NEW] cleanProfileString, normalizeGenderValue, mergeProfileField, isUsableQldttxToken
│               ├── httpClient.ts                                 # [MODIFY] Soft 401/403 detection, bỏ qua token ERROR..., timeout 20s, retry 1 lần
│               └── studentInfo.ts                                # [MODIFY] Chặn thành công giả (result:false / non-object / empty), chuẩn hóa giới tính & trường hồ sơ
```

**Structure Decision**: Giữ nguyên kiến trúc Feature-First hiện có của dự án Next.js App Router (`src/app/api/*` cho route handlers, `src/features/auth/*` cho phiên & giao diện hồ sơ, `src/features/external-portal/server/*` cho tích hợp QLHT). Chỉ thêm đúng 3 file helper/component nhỏ gọn (`profileSanitizer.ts`, `userSessionPayload.ts`, `ProfileFeedbackBanner.tsx`) để tách bạch trách nhiệm và giữ mọi file dưới 250 dòng.

## Complexity Tracking

Không có vi phạm kiến trúc hoặc ngoại lệ phức tạp nào cần giải trình.
