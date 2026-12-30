import test from 'node:test';
import assert from 'node:assert/strict';
import { CHATBOT_CALLBACK, CHATBOT_RATE_LIMITS } from '../../src/features/chatbot/server/constants';
import { buildMainMenuButtons } from '../../src/features/chatbot/server/menuRenderer';
import {
  clearPendingLookup,
  getPendingLookup,
  resetAllPendingLookupsForTest,
  setPendingLookup,
} from '../../src/features/chatbot/server/pendingLookupStore';
import {
  buildAdminMenuReply,
  buildMonitorClassMembersReply,
  buildMonitorMenuReply,
  buildMonitorSelectedStudentReply,
  buildPendingSearchSuggestionsReply,
  buildStudentLookupQuickNavButtons,
  searchStudentsForPendingLookup,
  type RoleStudentCandidate,
} from '../../src/features/chatbot/server/roleMenuService';
import { buildAdminStudentProfileReply } from '../../src/features/chatbot/server/profileFormatter';
import { buildLookupStudentExamReply } from '../../src/features/chatbot/server/examScheduleFormatter';
import { buildLookupStudentTimetableReply } from '../../src/features/chatbot/server/timetableFormatter';
import { buildLookupStudentLmsReply } from '../../src/features/chatbot/server/lmsProgressFormatter';
import type { ResolvedChatbotUser } from '../../src/features/chatbot/server/types';

function makeUser(overrides: Partial<ResolvedChatbotUser>): ResolvedChatbotUser {
  return {
    id: 1,
    username: 'B25DTCN001',
    role: 'sinh_vien',
    isAdmin: false,
    isMonitor: false,
    maLop: 'D25TXCN11-K',
    isActive: true,
    linkId: 1,
    apiKeyId: 1,
    ...overrides,
  };
}

test('US1: buildMainMenuButtons dynamically matches all 4 role combinations without unauthorized leaks', () => {
  const flatCallbacks = (buttons: ReturnType<typeof buildMainMenuButtons>) =>
    buttons.flat().map((b) => b.callbackData);

  // 1. Student only -> 5 student buttons + Help + Unlink (7 total, no role menus)
  const studentBtns = buildMainMenuButtons({ isAdmin: false, isMonitor: false });
  const studentCbs = flatCallbacks(studentBtns);
  assert.equal(studentCbs.length, 7);
  assert.equal(studentCbs.includes(CHATBOT_CALLBACK.ROLE_MONITOR_MENU), false);
  assert.equal(studentCbs.includes(CHATBOT_CALLBACK.ROLE_ADMIN_MENU), false);

  // 2. Student + Monitor -> adds Monitor sub-menu button with class name, no Admin
  const monitorBtns = buildMainMenuButtons({ isAdmin: false, isMonitor: true, maLop: 'D25TXCN11-K' });
  const monitorCbs = flatCallbacks(monitorBtns);
  assert.equal(monitorCbs.includes(CHATBOT_CALLBACK.ROLE_MONITOR_MENU), true);
  assert.equal(monitorCbs.includes(CHATBOT_CALLBACK.ROLE_ADMIN_MENU), false);
  assert.ok(monitorBtns.flat().some((b) => b.label.includes('Menu Lớp trưởng (D25TXCN11-K)')));

  // 3. Student + Admin -> adds Admin sub-menu button, no Monitor
  const adminBtns = buildMainMenuButtons({ isAdmin: true, isMonitor: false });
  const adminCbs = flatCallbacks(adminBtns);
  assert.equal(adminCbs.includes(CHATBOT_CALLBACK.ROLE_MONITOR_MENU), false);
  assert.equal(adminCbs.includes(CHATBOT_CALLBACK.ROLE_ADMIN_MENU), true);

  // 4. All 3 roles -> shows BOTH Monitor and Admin sub-menu buttons alongside Student buttons
  const superBtns = buildMainMenuButtons({ isAdmin: true, isMonitor: true, maLop: 'D25TXCN11-K' });
  const superCbs = flatCallbacks(superBtns);
  assert.equal(superCbs.includes(CHATBOT_CALLBACK.ROLE_MONITOR_MENU), true);
  assert.equal(superCbs.includes(CHATBOT_CALLBACK.ROLE_ADMIN_MENU), true);
  assert.equal(superCbs.length, 9);
});

test('US2 & US3: Admin and Monitor sub-menus expose exact role-permitted buttons and stay under 64-byte callback limit', () => {
  const adminReply = buildAdminMenuReply(makeUser({ role: 'admin', isAdmin: true, maLop: null }));
  const adminButtons = (adminReply.buttons || []).flat();
  const adminCbs = adminButtons.map((b) => b.callbackData);

  assert.ok(adminCbs.includes(`${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:profile`));
  assert.ok(adminCbs.includes(`${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:grades`));
  assert.ok(adminCbs.includes(`${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:exam`));
  assert.ok(adminCbs.includes(`${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:tkb`));
  assert.ok(adminCbs.includes(`${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:lms`));
  assert.ok(adminCbs.includes(CHATBOT_CALLBACK.MENU));
  for (const cb of adminCbs) {
    assert.ok(Buffer.byteLength(cb, 'utf8') <= 64, `Callback too long: ${cb}`);
  }

  // Class Monitor with managed class -> 4 Monitor actions + Back; NEVER Profile/Grades
  const monitorReply = buildMonitorMenuReply(
    makeUser({ role: 'lop_truong', isMonitor: true, maLop: 'D25TXCN11-K' })
  );
  const monButtons = (monitorReply.buttons || []).flat();
  const monCbs = monButtons.map((b) => b.callbackData);
  assert.ok(monitorReply.text.includes('D25TXCN11-K'));
  assert.ok(monCbs.includes(`${CHATBOT_CALLBACK.MONITOR_CLASS_PAGE_PREFIX}1`));
  assert.ok(monCbs.includes(`${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}mon:exam`));
  assert.ok(monCbs.includes(`${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}mon:tkb`));
  assert.ok(monCbs.includes(`${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}mon:lms`));
  assert.equal(monCbs.some((c) => c.includes('profile') || c.includes('grades')), false);

  // Edge case: Class Monitor without managed maLop gets clear Admin contact guidance
  const noClassMonitor = buildMonitorMenuReply(
    makeUser({ role: 'lop_truong', isMonitor: true, maLop: null })
  );
  assert.ok(noClassMonitor.text.includes('chưa được gắn Mã lớp quản lý'));
  assert.equal((noClassMonitor.buttons || []).flat().length, 1);
});

test('US3 & SC-003: Monitor paginated class member picker handles >100 students cleanly with A->Z Vietnamese sort and strict class isolation', async () => {
  const monitor = makeUser({ role: 'lop_truong', isMonitor: true, maLop: 'D25TXCN11-K' });
  const bigClass: RoleStudentCandidate[] = Array.from({ length: 105 }, (_, idx) => {
    const num = String(idx + 1).padStart(3, '0');
    return {
      maSV: `B25TX${num}`,
      hoTen: idx === 0 ? 'Vũ Thị Z' : idx === 1 ? 'An Văn A' : `Nguyễn Văn SV ${num}`,
      maLop: 'D25TXCN11-K',
      trangThai: 'DANG_HOC',
    };
  });

  // Page 1: 8 students, sorted A->Z (An Văn A first), Next button only
  const page1 = await buildMonitorClassMembersReply({
    user: monitor,
    page: 1,
    deps: { findActiveClassMembers: async () => bigClass },
  });
  assert.ok(page1.text.includes('Trang <b>1/14</b>'));
  assert.ok(page1.text.includes('Tổng <b>105</b>'));
  const p1Btns = (page1.buttons || []).flat();
  const p1StudentBtns = p1Btns.filter((b) => b.callbackData.startsWith(CHATBOT_CALLBACK.MONITOR_PICK_SV_PREFIX));
  assert.equal(p1StudentBtns.length, 8);
  assert.ok(p1StudentBtns[0].label.includes('An Văn A'));
  assert.equal(p1Btns.some((b) => b.label.includes('Trang trước')), false);
  assert.equal(p1Btns.some((b) => b.label.includes('Trang sau')), true);
  assert.ok(p1Btns.length <= 15, 'Total buttons per page must stay compact for Telegram');

  // Page 2: both Prev and Next
  const page2 = await buildMonitorClassMembersReply({
    user: monitor,
    page: 2,
    deps: { findActiveClassMembers: async () => bigClass },
  });
  const p2Btns = (page2.buttons || []).flat();
  assert.equal(p2Btns.some((b) => b.label.includes('Trang trước')), true);
  assert.equal(p2Btns.some((b) => b.label.includes('Trang sau')), true);

  // Page 14 (last page): 105 - 13*8 = 1 student, Prev only
  const page14 = await buildMonitorClassMembersReply({
    user: monitor,
    page: 14,
    deps: { findActiveClassMembers: async () => bigClass },
  });
  const p14Btns = (page14.buttons || []).flat();
  assert.equal(
    p14Btns.filter((b) => b.callbackData.startsWith(CHATBOT_CALLBACK.MONITOR_PICK_SV_PREFIX)).length,
    1
  );
  assert.equal(p14Btns.some((b) => b.label.includes('Trang trước')), true);
  assert.equal(p14Btns.some((b) => b.label.includes('Trang sau')), false);

  // Selecting same-class student as Monitor-only -> 3 buttons (Exam, TKB, LMS), NO Profile/Grades
  const selectedMonitor = await buildMonitorSelectedStudentReply({
    user: monitor,
    targetMaSV: 'B25TX002',
    returnPage: 1,
    deps: {
      findStudentByMaSV: async () => ({ maSV: 'B25TX002', hoTen: 'An Văn A', maLop: 'D25TXCN11-K' }),
    },
  });
  const selCbs = (selectedMonitor.buttons || []).flat().map((b) => b.callbackData);
  assert.ok(selCbs.includes(`${CHATBOT_CALLBACK.LOOKUP_EXAM_PREFIX}B25TX002:nearest:auto`));
  assert.ok(selCbs.includes(`${CHATBOT_CALLBACK.LOOKUP_TKB_PREFIX}B25TX002:default`));
  assert.ok(selCbs.includes(`${CHATBOT_CALLBACK.LOOKUP_LMS_PREFIX}B25TX002:all`));
  assert.equal(selCbs.some((c) => c.startsWith(CHATBOT_CALLBACK.ADMIN_SV_PREFIX)), false);

  // Selecting same-class student as Admin+Monitor -> also includes Admin Profile & Grades
  const selectedSuper = await buildMonitorSelectedStudentReply({
    user: makeUser({ role: 'admin,lop_truong', isAdmin: true, isMonitor: true, maLop: 'D25TXCN11-K' }),
    targetMaSV: 'B25TX002',
    returnPage: 1,
    deps: {
      findStudentByMaSV: async () => ({ maSV: 'B25TX002', hoTen: 'An Văn A', maLop: 'D25TXCN11-K' }),
    },
  });
  const superSelCbs = (selectedSuper.buttons || []).flat().map((b) => b.callbackData);
  assert.ok(superSelCbs.includes(`${CHATBOT_CALLBACK.ADMIN_SV_PREFIX}B25TX002`));
  assert.ok(superSelCbs.includes(`${CHATBOT_CALLBACK.ADMIN_GRADES_PREFIX}B25TX002`));

  // Selecting out-of-class student as Monitor-only -> blocked without leaking existence
  const deniedOutOfClass = await buildMonitorSelectedStudentReply({
    user: monitor,
    targetMaSV: 'B25OTHER',
    returnPage: 1,
    deps: {
      findStudentByMaSV: async () => ({ maSV: 'B25OTHER', hoTen: 'Secret Student', maLop: 'D25OTHER' }),
    },
  });
  assert.ok(deniedOutOfClass.text.includes('chỉ được chọn và tra cứu sinh viên thuộc lớp quản lý'));
  assert.equal(deniedOutOfClass.text.includes('Secret Student'), false);
});

test('Q3 & FR-004: quick student search supports exact MaSV, Vietnamese accent-insensitive names, 8-button cap, and zero out-of-class leakage', async () => {
  const allStudents: RoleStudentCandidate[] = [
    ...Array.from({ length: 10 }, (_, idx) => ({
      maSV: `B25DTCN00${idx}`,
      hoTen: `Nguyễn Minh Đức ${idx + 1}`,
      maLop: idx < 5 ? 'D25TXCN11-K' : 'D25TXCN99-K',
    })),
    { maSV: 'B25UNIQUE1', hoTen: 'Đặng Hoàng Yến', maLop: 'D25TXCN11-K' },
    { maSV: 'B25SECRET9', hoTen: 'Trần Bí Mật', maLop: 'D25TXCN99-K' },
  ];

  const deps = {
    listStudentsInScope: async ({ scope, monitorClass }: { scope: 'ADMIN' | 'MONITOR'; monitorClass?: string | null }) =>
      scope === 'MONITOR'
        ? allStudents.filter((s) => s.maLop === monitorClass)
        : allStudents,
  };

  // 1. Too short (<2 chars)
  const shortRes = await searchStudentsForPendingLookup({ query: 'a', scope: 'ADMIN', deps });
  assert.equal(shortRes.kind, 'TOO_SHORT');

  // 2. Exact MaSV (case-insensitive)
  const exactRes = await searchStudentsForPendingLookup({ query: 'b25unique1', scope: 'ADMIN', deps });
  assert.equal(exactRes.kind, 'EXACT');
  assert.equal(exactRes.matches[0].maSV, 'B25UNIQUE1');

  // 3. Vietnamese accent-insensitive single match ("dang hoang yen" matches "Đặng Hoàng Yến")
  const singleRes = await searchStudentsForPendingLookup({ query: 'dang hoang yen', scope: 'ADMIN', deps });
  assert.equal(singleRes.kind, 'SINGLE');
  assert.equal(singleRes.matches[0].maSV, 'B25UNIQUE1');

  // 4. Multiple matches capped at 8 clickable buttons for Admin with maLop shown
  const multiAdmin = await searchStudentsForPendingLookup({ query: 'nguyen minh duc', scope: 'ADMIN', deps });
  assert.equal(multiAdmin.kind, 'MULTIPLE');
  assert.equal(multiAdmin.totalMatches, 10);
  assert.equal(multiAdmin.matches.length, 8);

  const suggestions = buildPendingSearchSuggestionsReply({
    query: 'nguyen minh duc',
    action: 'GRADES',
    scope: 'ADMIN',
    matches: multiAdmin.matches,
    totalMatches: multiAdmin.totalMatches,
  });
  const suggestionBtns = (suggestions.buttons || [])
    .flat()
    .filter((b) => b.callbackData.startsWith(CHATBOT_CALLBACK.ADMIN_GRADES_PREFIX));
  assert.equal(suggestionBtns.length, 8);
  assert.ok(suggestionBtns[0].label.includes('D25TXCN'));

  // 5. Monitor searching out-of-class exact MaSV or name returns EMPTY (zero existence leak!)
  const monitorLeakExact = await searchStudentsForPendingLookup({
    query: 'B25SECRET9',
    scope: 'MONITOR',
    monitorClass: 'D25TXCN11-K',
    deps,
  });
  assert.equal(monitorLeakExact.kind, 'EMPTY');

  const monitorLeakName = await searchStudentsForPendingLookup({
    query: 'tran bi mat',
    scope: 'MONITOR',
    monitorClass: 'D25TXCN11-K',
    deps,
  });
  assert.equal(monitorLeakName.kind, 'EMPTY');

  // 6. Monitor searching shared name only sees students inside their class (5 out of 10)
  const monitorScoped = await searchStudentsForPendingLookup({
    query: 'nguyen minh duc',
    scope: 'MONITOR',
    monitorClass: 'D25TXCN11-K',
    deps,
  });
  assert.equal(monitorScoped.kind, 'MULTIPLE');
  assert.equal(monitorScoped.totalMatches, 5);
  assert.ok(monitorScoped.matches.every((m) => m.maLop === 'D25TXCN11-K'));
});

test('FR-006: 1-tap cross-navigation buttons attach correctly on all 5 student lookup formatters according to role', async () => {
  // Admin cross-nav from PROFILE -> includes GRADES, EXAM, TIMETABLE, LMS + Tra cứu SV khác + Menu Admin
  const adminProfile = await buildAdminStudentProfileReply('B25DTCN001', {
    loadStudentByMaSV: async () => ({
      user: null,
      student: {
        maSV: 'B25DTCN001',
        hoTen: 'Nguyễn Văn A',
        ngaySinh: null,
        gioiTinh: 'Nam',
        maLop: 'D25TXCN11-K',
        trangThai: 'DANG_HOC',
        soDienThoai: null,
        soCMND: null,
        email1: null,
        email2: null,
        noiSinh: null,
        quocTich: null,
      },
    }),
  });
  const profCbs = (adminProfile.reply.buttons || []).flat().map((b) => b.callbackData);
  assert.ok(profCbs.includes(`${CHATBOT_CALLBACK.ADMIN_GRADES_PREFIX}B25DTCN001`));
  assert.ok(profCbs.includes(`${CHATBOT_CALLBACK.LOOKUP_EXAM_PREFIX}B25DTCN001:nearest:auto`));
  assert.ok(profCbs.includes(`${CHATBOT_CALLBACK.LOOKUP_TKB_PREFIX}B25DTCN001:default`));
  assert.ok(profCbs.includes(`${CHATBOT_CALLBACK.LOOKUP_LMS_PREFIX}B25DTCN001:all`));
  assert.ok(profCbs.includes(CHATBOT_CALLBACK.ROLE_ADMIN_MENU));

  // Monitor cross-nav from EXAM -> includes TKB + LMS + Menu Lớp trưởng, NEVER Hồ sơ / Điểm
  const monExam = await buildLookupStudentExamReply({
    targetMaSV: 'B25DTCN001',
    targetName: 'Nguyễn Văn A',
    targetClass: 'D25TXCN11-K',
    view: 'NEAREST',
    source: 'AUTO',
    callerRoles: { isAdmin: false, isMonitor: true },
    deps: {
      loadCachedQldttxExams: async () => ({
        source: 'QLDTTX',
        label: 'QLDTTX',
        periodName: 'HK1',
        lastSyncAt: null,
        isConfigured: true,
        entries: [],
      }),
      loadSystemBatchExams: async () => ({
        source: 'SYSTEM',
        label: 'Hệ thống',
        periodName: 'Đợt 1',
        lastSyncAt: null,
        isConfigured: true,
        entries: [],
      }),
    },
  });
  const monExamCbs = (monExam.reply.buttons || []).flat().map((b) => b.callbackData);
  assert.ok(monExamCbs.includes(`${CHATBOT_CALLBACK.LOOKUP_TKB_PREFIX}B25DTCN001:default`));
  assert.ok(monExamCbs.includes(`${CHATBOT_CALLBACK.LOOKUP_LMS_PREFIX}B25DTCN001:all`));
  assert.ok(monExamCbs.includes(CHATBOT_CALLBACK.ROLE_MONITOR_MENU));
  assert.equal(monExamCbs.some((c) => c.startsWith(CHATBOT_CALLBACK.ADMIN_SV_PREFIX)), false);
  assert.equal(monExamCbs.some((c) => c.startsWith(CHATBOT_CALLBACK.ADMIN_GRADES_PREFIX)), false);

  // Admin cross-nav from TKB & LMS -> includes all other 4 sections
  const adminTkb = await buildLookupStudentTimetableReply({
    targetMaSV: 'B25DTCN001',
    view: 'DEFAULT',
    callerRoles: { isAdmin: true, isMonitor: false },
    deps: {
      loadCachedTimetable: async () => ({
        isConfigured: false,
        hasSyncedData: false,
        semesterName: null,
        lastSyncAt: null,
        totalEvents: 0,
        events: [],
        subjects: [],
        reminders: [],
      }),
    },
  });
  const tkbCbs = (adminTkb.reply.buttons || []).flat().map((b) => b.callbackData);
  assert.ok(tkbCbs.includes(`${CHATBOT_CALLBACK.ADMIN_SV_PREFIX}B25DTCN001`));
  assert.ok(tkbCbs.includes(`${CHATBOT_CALLBACK.ADMIN_GRADES_PREFIX}B25DTCN001`));
  assert.ok(tkbCbs.includes(`${CHATBOT_CALLBACK.LOOKUP_EXAM_PREFIX}B25DTCN001:nearest:auto`));
  assert.ok(tkbCbs.includes(`${CHATBOT_CALLBACK.LOOKUP_LMS_PREFIX}B25DTCN001:all`));

  const adminLms = await buildLookupStudentLmsReply({
    targetMaSV: 'B25DTCN001',
    filter: 'ALL',
    callerRoles: { isAdmin: true, isMonitor: true },
    deps: {
      loadCachedLms: async () => ({ isConfigured: false, hasSyncedData: false, overview: null }),
    },
  });
  const lmsCbs = (adminLms.reply.buttons || []).flat().map((b) => b.callbackData);
  assert.ok(lmsCbs.includes(`${CHATBOT_CALLBACK.ADMIN_SV_PREFIX}B25DTCN001`));
  assert.ok(lmsCbs.includes(`${CHATBOT_CALLBACK.LOOKUP_TKB_PREFIX}B25DTCN001:default`));

  // Helper direct check
  const helperBtns = buildStudentLookupQuickNavButtons({
    targetMaSV: 'B25DTCN001',
    isAdmin: false,
    isMonitor: true,
    activeSection: 'LMS',
  }).flat();
  assert.ok(helperBtns.some((b) => b.label.includes('Tra cứu SV khác')));
});

test('US4: pendingLookupStore enforces 5-minute TTL, overwrite, per-platform isolation, and explicit clear', () => {
  resetAllPendingLookupsForTest();
  const t0 = 1_700_000_000_000;

  setPendingLookup({
    platform: 'TELEGRAM',
    externalUserId: 'u-1',
    action: 'GRADES',
    scope: 'ADMIN',
    nowMs: t0,
  });

  // Active within 5 minutes
  const active = getPendingLookup('TELEGRAM', 'u-1', t0 + 4 * 60 * 1000);
  assert.equal(active?.action, 'GRADES');

  // Isolated from Zalo / other user
  assert.equal(getPendingLookup('ZALO', 'u-1', t0 + 1000), null);
  assert.equal(getPendingLookup('TELEGRAM', 'u-2', t0 + 1000), null);

  // Overwrite action
  setPendingLookup({
    platform: 'TELEGRAM',
    externalUserId: 'u-1',
    action: 'EXAM',
    scope: 'ADMIN',
    nowMs: t0 + 1000,
  });
  assert.equal(getPendingLookup('TELEGRAM', 'u-1', t0 + 2000)?.action, 'EXAM');

  // Expires after 5 minutes
  assert.equal(
    getPendingLookup('TELEGRAM', 'u-1', t0 + 1000 + CHATBOT_RATE_LIMITS.PENDING_LOOKUP_TTL_MS),
    null
  );

  // Explicit clear
  setPendingLookup({ platform: 'ZALO', externalUserId: 'u-9', action: 'LMS', scope: 'MONITOR', nowMs: t0 });
  assert.equal(clearPendingLookup('ZALO', 'u-9'), true);
  assert.equal(getPendingLookup('ZALO', 'u-9', t0 + 1000), null);
});
