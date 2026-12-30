# Implementation Plan: Menu Nút Bấm Chatbot Theo Vai Trò (Sinh Viên, Lớp Trưởng, Quản Trị Viên)

**Branch**: `017-chatbot-role-based-menus` | **Date**: 2026-12-30 | **Spec**: [specs/017-chatbot-role-based-menus/spec.md](./spec.md)

**Input**: Feature specification from `/specs/017-chatbot-role-based-menus/spec.md`

## Summary

Nâng cấp hệ thống menu tương tác trên Telegram Bot và Zalo Bot để hiển thị nút bấm động theo đúng tổ hợp vai trò thực tế của người dùng (**Sinh viên**, **Lớp trưởng**, **Quản trị viên**, hoặc kết hợp cả 3 vai trò):
1. **Menu chính + Menu con theo vai trò**: Giữ gọn 5 nút Sinh viên trên Menu chính và bổ sung động nút **📋 Menu Lớp trưởng** (kèm mã lớp) và/hoặc **🛡️ Menu Quản trị viên**; đồng bộ tự động nút Menu lệnh (`/`) riêng cho từng cuộc trò chuyện trên Telegram (`setMyCommands` / `deleteMyCommands` theo `scope: { type: 'chat', chat_id }`).
2. **Luồng bấm nút tra cứu không cần gõ cú pháp lệnh**: Bổ sung trạng thái chờ nhập ngắn hạn (`PendingLookupSession`, TTL 5 phút, tự hủy khi bấm Hủy / gửi lệnh khác / hủy liên kết) hỗ trợ nhập trực tiếp **Mã SV chính xác** hoặc **tìm nhanh theo Họ tên (có dấu/không dấu) / một phần Mã SV**, trả về tối đa **8 nút sinh viên khớp** trong đúng phạm vi quyền.
3. **Bộ chọn thành viên lớp cho Lớp trưởng**: Bổ sung danh sách nút bấm sinh viên đang học thuộc lớp quản lý (`DANG_HOC`, sắp xếp A→Z, phân trang 8 SV/trang) để Lớp trưởng chọn bạn cùng lớp và xem Lịch thi / TKB / Tiến độ LMS trong 2–3 lần chạm.
4. **Thanh chuyển nhanh 1-chạm giữa các mục của cùng 1 sinh viên** trên mọi kết quả tra cứu (5 mục cho Admin, 3 mục cho Lớp trưởng), kiểm tra lại RBAC phía máy chủ cho mọi thao tác, giữ 100% tương thích lệnh gõ tay và Zalo Bot parity.

## Technical Context

**Language/Version**: TypeScript ~5.8.2 (Next.js 16.3.1 App Router, React 19.0.1, Node.js 20+)  
**Primary Dependencies**: Prisma 6.19.3 (SQLite), Telegram Bot API (`sendMessage`, `answerCallbackQuery`, `setMyCommands`, `deleteMyCommands`), Zalo Bot Platform API (`bot-api.zapps.me`)  
**Storage**: SQLite qua Prisma (tái sử dụng read-only model `Student`; không cần schema migration mới); trạng thái chờ nhập ngắn hạn lưu in-memory (`Map` có TTL 5 phút) tương đồng kiến trúc `linkFailureTimestamps` và `portalRefreshCooldownMap`.  
**Testing**: Node built-in test runner (`npx tsx --test tests/chatbot/*.test.ts` và `npx tsx --test tests/**/*.test.ts`), kiểm tra kiểu bằng `npm run lint` (`tsc --noEmit`), build kiểm chứng bằng `npm run build`.  
**Target Platform**: Linux / macOS server (Next.js Route Handlers webhook cho Telegram Bot và Zalo Bot).  
**Project Type**: Full-stack Next.js web application + multi-platform chatbot engine (`src/features/chatbot/server/`).  
**Performance Goals**: Phản hồi menu và tìm kiếm sinh viên trong < 200ms; mọi `callback_data` < 64 byte; mỗi tin nhắn bộ chọn lớp có tối đa 8 nút sinh viên/trang (< 15 nút tổng/tin nhắn).  
**Constraints**: Bảo mật RBAC phía máy chủ cho mọi callback & pending submission; không tiết lộ tồn tại sinh viên ngoài lớp với Lớp trưởng; 0% hồi quy các lệnh gõ tay và 84 bài test hiện có; tương thích quy tắc TypeScript narrowing hiện tại của `tsconfig.json` (`if (x.ok === false)` + `Extract<...>`).  
**Scale/Scope**: Hỗ trợ lớp quản lý >100 sinh viên (phân trang gọn) và danh mục vài nghìn sinh viên toàn trường cho tìm kiếm nhanh Admin.

## Constitution Check

*GATE: Checked before Phase 0 research and re-checked after Phase 1 design.*

- `.specify/memory/constitution.md` hiện là template chưa cấu hình nguyên tắc tùy biến; áp dụng chuẩn kỹ thuật sẵn có của repository (Feature-First isolation trong `src/features/chatbot/server/`, pure/injectable service functions dễ unit-test, zero-regression, server-side RBAC, TypeScript clean build).
- **Post-Design Gate Status**: **PASS** — Không có vi phạm kiến trúc; không cần migration hay dependency mới.

## Project Structure

### Documentation (this feature)

```text
specs/017-chatbot-role-based-menus/
├── spec.md                            # Feature specification & Q1–Q3 clarifications
├── checklists/requirements.md         # Spec quality checklist (16/16 pass)
├── plan.md                            # This file
├── research.md                        # Phase 0 technical decisions
├── data-model.md                      # Phase 1 runtime models & state transitions
├── quickstart.md                      # Phase 1 validation guide
├── contracts/
│   └── chatbot-role-menus.md          # Callbacks, role menus, Telegram per-chat commands
└── tasks.md                           # Phase 2 output (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── app/api/chatbot/webhook/telegram/
│   └── route.ts                       # [UPDATE] Trigger per-chat Telegram `/` command sync/reset from reply.telegramCommandSync
└── features/chatbot/server/
    ├── types.ts                       # [UPDATE] Add PendingLookupAction, LookupScope, TelegramCommandSync, new ChatbotCommandIntent variants
    ├── constants.ts                   # [UPDATE] Add new CHATBOT_CALLBACK keys & pending lookup / picker limits
    ├── pendingLookupStore.ts          # [NEW] Per-(platform, externalUserId) 5-min TTL pending lookup session store
    ├── roleMenuService.ts             # [NEW] Role sub-menus, Monitor paginated class picker, quick student search (exact/name), 1-tap cross-nav builder
    ├── menuRenderer.ts                # [UPDATE] Role-aware buildMainMenuButtons() + emit telegramCommandSync on linked menu
    ├── commandParser.ts               # [UPDATE] Parse new role-menu, class-picker, prompt-lookup, cancel callbacks & text aliases
    ├── chatbotEngine.ts               # [UPDATE] Wire role sub-menus, pending lookup resolution, RBAC re-verification, pending clear, command sync metadata
    ├── academicHandlers.ts            # [UPDATE] Pass callerRoles into Exam/TKB/LMS lookup formatters for 1-tap cross-nav
    ├── profileFormatter.ts            # [UPDATE] Attach 1-tap cross-nav buttons on buildAdminStudentProfileReply
    ├── gradesFormatter.ts             # [UPDATE] Attach 1-tap cross-nav buttons on buildAdminStudentGradesReply
    ├── examScheduleFormatter.ts       # [UPDATE] Attach 1-tap cross-nav buttons on buildLookupStudentExamReply
    ├── timetableFormatter.ts          # [UPDATE] Attach 1-tap cross-nav buttons on buildLookupStudentTimetableReply
    ├── lmsProgressFormatter.ts        # [UPDATE] Attach 1-tap cross-nav buttons on buildLookupStudentLmsReply
    └── telegramAdapter.ts             # [UPDATE] Add buildTelegramCommandsForRole, syncTelegramChatCommands, resetTelegramChatCommands

tests/chatbot/
├── roleMenusAndPendingLookup.test.ts  # [NEW] Dedicated tests for role menus, class picker (>100 SV), quick search, TTL, RBAC, 1-tap nav
├── commandParserAndChunker.test.ts    # [UPDATE] Tests for new callbacks & text aliases
├── platformAdapters.test.ts           # [UPDATE] Tests for buildTelegramCommandsForRole, per-chat setMyCommands/deleteMyCommands, Zalo role hints
└── chatbotEngine.test.ts              # [UPDATE] E2E integration tests for 4 role combos, pending lookup flows, RBAC denial & Telegram sync flags
```

**Structure Decision**: Toàn bộ tính năng nằm gọn trong feature module `src/features/chatbot/server/` và webhook route Telegram hiện có, tách rõ trách nhiệm giữa lưu trữ trạng thái tạm (`pendingLookupStore.ts`), nghiệp vụ menu/tìm kiếm/chọn lớp (`roleMenuService.ts`), phân tích cú pháp (`commandParser.ts`), điều phối (`chatbotEngine.ts`) và đồng bộ nền tảng (`telegramAdapter.ts`).

## Complexity Tracking

Không có vi phạm kiến trúc hoặc độ phức tạp cần ngoại lệ.
