import test from 'node:test';
import assert from 'node:assert/strict';
import {
  handleChatbotEvent,
  resetAllLinkFailuresForTest,
  type ChatbotEngineDeps,
} from '../../src/features/chatbot/server/chatbotEngine';
import { CHATBOT_CALLBACK, DEFAULT_CHATBOT_CONFIG } from '../../src/features/chatbot/server/constants';
import { resetAllPendingLookupsForTest } from '../../src/features/chatbot/server/pendingLookupStore';
import {
  buildAdminStudentProfileReply,
  buildSelfProfileReply,
  maskSensitiveIdNumber,
} from '../../src/features/chatbot/server/profileFormatter';
import {
  buildAdminStudentGradesReply,
  buildSelfGradesReply,
  resetGradeRefreshCooldowns,
} from '../../src/features/chatbot/server/gradesFormatter';
import type { StudentGradesResult } from '../../src/features/external-portal/server/studentGradesServerService';
import type { NormalizedChatbotEvent } from '../../src/features/chatbot/server/types';

function makeEvent(overrides: Partial<NormalizedChatbotEvent>): NormalizedChatbotEvent {
  return {
    platform: 'TELEGRAM',
    chatId: 'chat-100',
    externalUserId: 'user-100',
    externalDisplayName: '@student_a',
    isPrivateChat: true,
    messageType: 'TEXT',
    text: '/menu',
    receivedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeSampleGrades(overrides?: Partial<StudentGradesResult>): StudentGradesResult {
  return {
    success: true,
    username: 'B25DTCN001',
    isConfigured: true,
    hasLinkedAccount: true,
    isLiveSync: false,
    isCachedDb: true,
    lastSyncAt: '2026-12-30T08:00:00.000Z',
    summary: {
      gpa10: 8.45,
      gpa4: 3.52,
      totalCreditsAccumulated: 45,
      totalPassedCredits: 45,
      totalCreditsRegistered: 48,
      totalInProgressCredits: 3,
      classification: 'Giỏi',
      totalPassedSubjects: 15,
      totalFailedSubjects: 0,
      totalInProgressSubjects: 1,
      totalSubjects: 16,
      passRate: 100,
      curriculumTargetCredits: 150,
      graduationProgressRate: 30,
    },
    gradeDistribution: { buckets: [], highestGradeCount: 0, averageLetter: 'B+' },
    gpaProgression: [],
    semesters: [
      {
        semesterId: '20251',
        semesterName: 'Học kỳ 1 Năm học 2025-2026',
        gpa10Semester: 8.45,
        gpa4Semester: 3.52,
        gpa10Cumulative: 8.45,
        gpa4Cumulative: 3.52,
        creditsPassedSemester: 15,
        creditsCumulative: 45,
        creditsRegisteredSemester: 15,
        classificationSemester: 'Giỏi',
        courses: [
          {
            id: '1',
            subjectCode: 'INT1306',
            subjectName: 'Cấu trúc dữ liệu và giải thuật',
            group: '01',
            credits: 3,
            examScore: 8.5,
            midtermScore: 9.0,
            finalScore10: 8.7,
            finalScore4: 3.7,
            letterGrade: 'A',
            isPassed: true,
            isCalculatedInGpa: true,
            components: [
              { code: 'K1', name: 'Giữa kỳ', weight: 30, score: 9.0 },
              { code: 'T1', name: 'Điểm thi', weight: 70, score: 8.5 },
            ],
            semesterId: '20251',
            semesterName: 'Học kỳ 1 Năm học 2025-2026',
          },
        ],
      },
    ],
    topCourses: [],
    improvementCourses: [],
    inProgressCourses: [],
    targetGoals: [],
    ...overrides,
  };
}

function makeBaseDeps(overrides?: Partial<ChatbotEngineDeps>): ChatbotEngineDeps {
  const auditEvents: any[] = [];
  return {
    getConfig: async () => ({ ...DEFAULT_CHATBOT_CONFIG }),
    linkChannel: async () => ({ ok: false, reason: 'INVALID_OR_REVOKED_KEY' }),
    resolveUser: async () => ({
      status: 'LINKED',
      user: {
        id: 1,
        username: 'B25DTCN001',
        role: 'sinh_vien',
        isAdmin: false,
        isMonitor: false,
        isActive: true,
        linkId: 1,
        apiKeyId: 1,
      },
    }),
    unlinkByChat: async () => 1,
    buildSelfProfile: async (username) => ({ text: `PROFILE:${username}` }),
    buildAdminProfile: async (maSV) => ({ found: true, reply: { text: `ADMIN_PROFILE:${maSV}` } }),
    buildSelfGrades: async ({ username, source }) => ({
      refreshed: false,
      reply: { text: `GRADES:${username}:${source}` },
    }),
    buildAdminGrades: async ({ targetMaSV }) => ({
      found: true,
      reply: { text: `ADMIN_GRADES:${targetMaSV}` },
    }),
    buildSelfExamSchedule: async ({ username, view, source, forceRefresh }) => ({
      refreshed: Boolean(forceRefresh),
      resolvedSource: source === 'SYSTEM' ? 'SYSTEM' : 'QLDTTX',
      reply: { text: `EXAM:${username}:${view}:${source}:${Boolean(forceRefresh)}` },
    }),
    buildLookupExam: async ({ targetMaSV, view, source }) => ({
      foundData: true,
      reply: { text: `LOOKUP_EXAM:${targetMaSV}:${view}:${source}` },
    }),
    buildSelfTimetable: async ({ username, view, forceRefresh }) => ({
      refreshed: Boolean(forceRefresh),
      reply: { text: `TKB:${username}:${view}:${Boolean(forceRefresh)}` },
    }),
    buildLookupTimetable: async ({ targetMaSV, view }) => ({
      foundData: true,
      reply: { text: `LOOKUP_TKB:${targetMaSV}:${view}` },
    }),
    buildSelfLms: async ({ username, filter, forceRefresh }) => ({
      refreshed: Boolean(forceRefresh),
      reply: { text: `LMS:${username}:${filter}:${Boolean(forceRefresh)}` },
    }),
    buildLookupLms: async ({ targetMaSV, filter }) => ({
      foundData: true,
      reply: { text: `LOOKUP_LMS:${targetMaSV}:${filter}` },
    }),
    buildMonitorClassMembers: async ({ user, page }) => ({
      text: `CLASS_MEMBERS:${user.maLop}:${page}`,
    }),
    buildMonitorSelectedStudent: async ({ targetMaSV, returnPage }) => ({
      text: `SELECTED_SV:${targetMaSV}:${returnPage}`,
    }),
    searchStudentsForLookup: async ({ query, scope, monitorClass }) => {
      const q = query.trim().toUpperCase();
      if (q.length < 2) return { kind: 'TOO_SHORT', matches: [], totalMatches: 0 };
      if (q === 'B25SAMECLASS') {
        return {
          kind: 'EXACT',
          matches: [{ maSV: 'B25SAMECLASS', hoTen: 'Nguyễn Văn Cùng Lớp', maLop: 'D25TXCN11-K' }],
          totalMatches: 1,
        };
      }
      if (q === 'B25TARGET' && scope === 'ADMIN') {
        return {
          kind: 'EXACT',
          matches: [{ maSV: 'B25TARGET', hoTen: 'Trần Văn Mục Tiêu', maLop: 'D25OTHER' }],
          totalMatches: 1,
        };
      }
      if (q === 'NGUYEN') {
        const list =
          scope === 'MONITOR'
            ? [
                { maSV: 'B25SAMECLASS', hoTen: 'Nguyễn Văn Cùng Lớp', maLop: monitorClass || 'D25TXCN11-K' },
                { maSV: 'B25SAME2', hoTen: 'Nguyễn Thị Hai', maLop: monitorClass || 'D25TXCN11-K' },
              ]
            : [
                { maSV: 'B25SAMECLASS', hoTen: 'Nguyễn Văn Cùng Lớp', maLop: 'D25TXCN11-K' },
                { maSV: 'B25TARGET', hoTen: 'Nguyễn Văn Khác Lớp', maLop: 'D25OTHER' },
              ];
        return { kind: 'MULTIPLE', matches: list, totalMatches: list.length };
      }
      return { kind: 'EMPTY', matches: [], totalMatches: 0 };
    },
    nowMs: () => Date.now(),
    authorizeLookup: async ({ caller, targetMaSV }) => {
      if (caller.isAdmin) {
        return {
          allowed: true,
          callerRole: 'ADMIN',
          targetStudent: { maSV: targetMaSV, hoTen: 'Student Target', maLop: 'D25TXCN11-K' },
        };
      }
      if (caller.isMonitor && caller.maLop === 'D25TXCN11-K' && targetMaSV === 'B25SAMECLASS') {
        return {
          allowed: true,
          callerRole: 'MONITOR',
          targetStudent: { maSV: targetMaSV, hoTen: 'Same Class SV', maLop: 'D25TXCN11-K' },
        };
      }
      return {
        allowed: false,
        reason: caller.isMonitor ? 'FORBIDDEN_OUT_OF_CLASS' : 'FORBIDDEN_STUDENT',
        reply: { text: '🚫 Không có quyền tra cứu sinh viên này.' },
      };
    },
    checkBurstLimit: () => ({ success: true, resetSeconds: 60 }),
    auditLog: async (ev) => {
      auditEvents.push(ev);
    },
    ...(overrides || {}),
  };
}

test('US1 & Edge Cases: unlinked guidance, leaked API key warning in group chat, and 5-failure anti-brute-force lockout', async () => {
  resetAllLinkFailuresForTest();
  const auditLogs: any[] = [];
  const sampleKey = 'ptit_cb_11112222333344445555666677778888';

  const deps = makeBaseDeps({
    resolveUser: async () => ({ status: 'UNLINKED' }),
    auditLog: async (ev) => {
      auditLogs.push(ev);
    },
  });

  // 1. Unlinked user in private chat receives linking guide
  const unlinkedRes = await handleChatbotEvent(makeEvent({ text: '/info' }), deps);
  assert.ok(unlinkedRes.text.includes('chưa được liên kết'));
  assert.ok(unlinkedRes.text.includes('/link'));

  // 2. Group chat with leaked API key triggers urgent revocation warning & never logs raw key
  const groupLeak = await handleChatbotEvent(
    makeEvent({ isPrivateChat: false, text: `/link ${sampleKey}` }),
    deps
  );
  assert.ok(groupLeak.text.includes('CẢNH BÁO BẢO MẬT'));
  assert.ok(groupLeak.text.includes('Thu hồi hoặc Tạo lại API key'));
  assert.equal(JSON.stringify(auditLogs).includes(sampleKey), false);

  // 3. Group chat with /info is blocked for privacy
  const groupInfo = await handleChatbotEvent(
    makeEvent({ isPrivateChat: false, text: '/info' }),
    deps
  );
  assert.ok(groupInfo.text.includes('cuộc trò chuyện riêng (1-1)'));

  // 4. Random group chatter is suppressed
  const groupChatter = await handleChatbotEvent(
    makeEvent({ isPrivateChat: false, text: 'hello anh em' }),
    deps
  );
  assert.equal(groupChatter.suppressInGroup, true);

  // 5. 5 failed /link attempts lock out the 6th attempt
  for (let i = 0; i < 5; i++) {
    const res = await handleChatbotEvent(
      makeEvent({ externalUserId: 'brute-user', text: `/link ${sampleKey}` }),
      deps
    );
    assert.ok(res.text.includes('API key không hợp lệ'));
  }
  const lockedRes = await handleChatbotEvent(
    makeEvent({ externalUserId: 'brute-user', text: `/link ${sampleKey}` }),
    deps
  );
  assert.ok(lockedRes.text.includes('quá nhiều lần liên tiếp'));
});

test('US2: profileFormatter masks soCMND, marks missing fields Chưa cập nhật, and handles Admin without Student record', async () => {
  assert.equal(maskSensitiveIdNumber('001200012345'), '••••••••2345');
  assert.equal(maskSensitiveIdNumber(null), 'Chưa cập nhật');

  // Student with full + missing fields
  const studentReply = await buildSelfProfileReply('B25DTCN001', {
    loadUserProfile: async () => ({
      user: {
        id: 1,
        username: 'B25DTCN001',
        role: 'sinh_vien',
        isActive: true,
        externalAccounts: [
          { systemKey: 'QLDTTX_PTTC1', status: 'CONNECTED', extUsername: 'B25DTCN001', extPassword: 'x', token: 't', refreshToken: null },
        ],
      },
      student: {
        maSV: 'B25DTCN001',
        hoTen: 'Trần Minh Quân',
        ngaySinh: '01/02/2003',
        gioiTinh: 'Nam',
        maLop: 'D25TXCN11-K',
        trangThai: 'DANG_HOC',
        soDienThoai: '0987654321',
        soCMND: '001203009999',
        email1: null,
        email2: null,
        noiSinh: null,
        quocTich: 'Việt Nam',
      },
    }),
  });

  assert.ok(studentReply.text.includes('Trần Minh Quân'));
  assert.ok(studentReply.text.includes('••••••••9999'));
  assert.equal(studentReply.text.includes('001203009999'), false);
  assert.ok(studentReply.text.includes('Email: Chưa cập nhật'));
  assert.ok(studentReply.text.includes('QLDTTX: ✅ Đã liên kết'));

  // Admin without Student profile
  const adminReply = await buildSelfProfileReply('ADMIN01', {
    loadUserProfile: async () => ({
      user: { id: 99, username: 'ADMIN01', role: 'admin', isActive: true, externalAccounts: [] },
      student: null,
    }),
  });
  assert.ok(adminReply.text.includes('ADMIN01'));
  assert.ok(adminReply.text.includes('Quản trị viên'));
  assert.ok(adminReply.text.includes('Chưa gắn hồ sơ sinh viên'));
});

test('US3: gradesFormatter enforces Job 7 privacy (allowUnlinkedCachedRead=false), concise semester list, S-Link switch, and throttled live refresh with fallback', async () => {
  resetGradeRefreshCooldowns();
  let capturedAllowUnlinked: boolean | undefined;

  // 1. Unlinked student MUST NOT receive Job 7 cached grades
  const unlinkedRes = await buildSelfGradesReply({
    username: 'B25UNLINKED',
    source: 'QLDTTX',
    deps: {
      getQldttxGrades: async (_u, opts) => {
        capturedAllowUnlinked = opts?.allowUnlinkedCachedRead;
        return makeSampleGrades({
          isConfigured: false,
          hasLinkedAccount: false,
          semesters: [],
          errorType: 'NOT_CONFIGURED',
        });
      },
      getSlinkGrades: async () =>
        makeSampleGrades({ isConfigured: false, semesters: [], errorType: 'NOT_CONFIGURED' }),
    },
  });
  assert.equal(capturedAllowUnlinked, false);
  assert.ok(unlinkedRes.reply.text.includes('chưa liên kết tài khoản cổng'));

  // 2. Linked student sees overview + S-Link switch button when S-Link exists + concise semester detail (NO component scores)
  const overviewRes = await buildSelfGradesReply({
    username: 'B25DTCN001',
    source: 'QLDTTX',
    deps: {
      getQldttxGrades: async () => makeSampleGrades(),
      getSlinkGrades: async () => makeSampleGrades({ isConfigured: true }),
    },
  });
  assert.ok(overviewRes.reply.text.includes('3.52'));
  assert.ok(overviewRes.reply.text.includes('8.45'));
  assert.ok(JSON.stringify(overviewRes.reply.buttons).includes('Xem điểm S-Link'));

  const semRes = await buildSelfGradesReply({
    username: 'B25DTCN001',
    source: 'QLDTTX',
    semesterIndex: 1,
    deps: {
      getQldttxGrades: async () => makeSampleGrades(),
      getSlinkGrades: async () => makeSampleGrades({ isConfigured: false, errorType: 'NOT_CONFIGURED' }),
    },
  });
  assert.ok(semRes.reply.text.includes('INT1306 - Cấu trúc dữ liệu và giải thuật'));
  assert.ok(semRes.reply.text.includes('8.7'));
  assert.equal(semRes.reply.text.includes('Giữa kỳ'), false, 'Component scores must be excluded in v1');

  // 3. Live refresh emits progress notice first, succeeds, then immediate second refresh hits cooldown without progress notice
  const progressMessages: string[] = [];
  const refresh1 = await buildSelfGradesReply({
    username: 'B25DTCN001',
    source: 'QLDTTX',
    forceRefresh: true,
    cooldownMinutes: 5,
    onProgress: async (msg) => {
      progressMessages.push(msg);
    },
    deps: {
      getQldttxGrades: async (_u, opts) =>
        makeSampleGrades({ isLiveSync: Boolean(opts?.forceRefresh) }),
      getSlinkGrades: async () => makeSampleGrades({ isConfigured: false, errorType: 'NOT_CONFIGURED' }),
    },
  });
  assert.equal(refresh1.refreshed, true);
  assert.equal(progressMessages.length, 1);
  assert.ok(progressMessages[0].includes('Đang cập nhật điểm mới nhất'));
  assert.ok(refresh1.reply.text.includes('Đã cập nhật điểm mới nhất'));

  const refreshCooldown = await buildSelfGradesReply({
    username: 'B25DTCN001',
    source: 'QLDTTX',
    forceRefresh: true,
    cooldownMinutes: 5,
    onProgress: async (msg) => {
      progressMessages.push(msg);
    },
    deps: {
      getQldttxGrades: async () => makeSampleGrades(),
      getSlinkGrades: async () => makeSampleGrades({ isConfigured: false, errorType: 'NOT_CONFIGURED' }),
    },
  });
  assert.equal(refreshCooldown.refreshed, false);
  assert.equal(progressMessages.length, 1, 'Progress notice must NOT fire during cooldown');
  assert.ok(refreshCooldown.reply.text.includes('Vui lòng chờ thêm'));

  // 4. Live refresh failure preserves cached grades
  resetGradeRefreshCooldowns();
  const refreshFallback = await buildSelfGradesReply({
    username: 'B25DTCN002',
    source: 'QLDTTX',
    forceRefresh: true,
    cooldownMinutes: 5,
    deps: {
      getQldttxGrades: async (_u, opts) =>
        opts?.forceRefresh
          ? makeSampleGrades({
              isLiveSync: false,
              errorType: 'SERVER_ERROR',
              semesters: [],
            })
          : makeSampleGrades({ username: 'B25DTCN002' }),
      getSlinkGrades: async () => makeSampleGrades({ isConfigured: false, errorType: 'NOT_CONFIGURED' }),
    },
  });
  assert.equal(refreshFallback.refreshed, false);
  assert.ok(refreshFallback.reply.text.includes('vẫn được giữ nguyên'));
  assert.ok(refreshFallback.reply.text.includes('3.52'));
});

test('US5: Admin can look up any student profile & Job 7 unlinked grades in 1-1 chat; Monitor & Student are blocked', async () => {
  // Monitor tries /sv and /diemsv -> BLOCKED
  const monitorDeps = makeBaseDeps({
    resolveUser: async () => ({
      status: 'LINKED',
      user: {
        id: 2,
        username: 'B25MON01',
        role: 'lop_truong',
        isAdmin: false,
        isMonitor: true,
        isActive: true,
        linkId: 2,
        apiKeyId: 2,
      },
    }),
  });

  const monitorProfileTry = await handleChatbotEvent(
    makeEvent({ text: '/sv B25TARGET' }),
    monitorDeps
  );
  assert.ok(monitorProfileTry.text.includes('Chỉ Quản trị viên'));

  const monitorGradeTry = await handleChatbotEvent(
    makeEvent({ text: '/diemsv B25TARGET' }),
    monitorDeps
  );
  assert.ok(monitorGradeTry.text.includes('Chỉ Quản trị viên'));

  // Admin tries /sv and /diemsv in group chat -> BLOCKED
  const adminDeps = makeBaseDeps({
    resolveUser: async () => ({
      status: 'LINKED',
      user: {
        id: 99,
        username: 'ADMIN01',
        role: 'admin',
        isAdmin: true,
        isMonitor: false,
        isActive: true,
        linkId: 9,
        apiKeyId: 9,
      },
    }),
  });
  const adminGroupTry = await handleChatbotEvent(
    makeEvent({ isPrivateChat: false, text: '/sv B25TARGET' }),
    adminDeps
  );
  assert.ok(adminGroupTry.text.includes('cuộc trò chuyện riêng (1-1)'));

  // Admin in 1-1 chat can view unlinked Job 7 student grades (allowUnlinkedCachedRead=true)
  let adminAllowUnlinked: boolean | undefined;
  const adminGradesRes = await buildAdminStudentGradesReply({
    targetMaSV: 'B25JOB7',
    deps: {
      studentExists: async () => ({ maSV: 'B25JOB7', hoTen: 'Lê Văn C' }),
      getQldttxGrades: async (_u, opts) => {
        adminAllowUnlinked = opts?.allowUnlinkedCachedRead;
        return makeSampleGrades({
          username: 'B25JOB7',
          isConfigured: false,
          hasLinkedAccount: false,
        });
      },
      getSlinkGrades: async () => makeSampleGrades(),
    },
  });
  assert.equal(adminAllowUnlinked, true);
  assert.equal(adminGradesRes.found, true);
  assert.ok(adminGradesRes.reply.text.includes('Lê Văn C'));
  assert.ok(adminGradesRes.reply.text.includes('chỉ hiển thị cho Quản trị viên'));

  // Admin lookup non-existent Mã SV -> clear not found message
  const missingStudent = await buildAdminStudentProfileReply('B99NOTFOUND', {
    loadStudentByMaSV: async () => ({ user: null, student: null }),
  });
  assert.equal(missingStudent.found, false);
  assert.ok(missingStudent.reply.text.includes('Không tìm thấy hồ sơ sinh viên'));
});

test('US6: maintenance mode, disabled channel isolation, and cross-platform parity between Telegram and Zalo', async () => {
  // Maintenance mode blocks replies politely
  const maintReply = await handleChatbotEvent(
    makeEvent({ platform: 'ZALO', text: '/info' }),
    makeBaseDeps({
      getConfig: async () => ({
        ...DEFAULT_CHATBOT_CONFIG,
        maintenanceMode: true,
        maintenanceMessage: 'Đang bảo trì hệ thống chatbot.',
      }),
    })
  );
  assert.equal(maintReply.text, 'Đang bảo trì hệ thống chatbot.');

  // Disabling Zalo does not affect Telegram
  const zaloDisabledConfig = { ...DEFAULT_CHATBOT_CONFIG, zaloEnabled: false, telegramEnabled: true };
  const zaloReply = await handleChatbotEvent(
    makeEvent({ platform: 'ZALO', text: '/info' }),
    makeBaseDeps({ getConfig: async () => zaloDisabledConfig })
  );
  const tgReply = await handleChatbotEvent(
    makeEvent({ platform: 'TELEGRAM', text: '/info' }),
    makeBaseDeps({ getConfig: async () => zaloDisabledConfig })
  );
  assert.ok(zaloReply.text.includes('tạm tắt'));
  assert.equal(tgReply.text, 'PROFILE:B25DTCN001');

  // Same account produces 100% identical data across Telegram & Zalo
  const sharedDeps = makeBaseDeps();
  const tgData = await handleChatbotEvent(makeEvent({ platform: 'TELEGRAM', text: '/diem' }), sharedDeps);
  const zaloData = await handleChatbotEvent(makeEvent({ platform: 'ZALO', text: '/diem' }), sharedDeps);
  assert.equal(tgData.text, zaloData.text);
});

test('015 US1-US5 E2E: Exam, Timetable, LMS self queries, 5-button Menu, Monitor same-class & Admin lookups, and group privacy', async () => {
  const auditLogs: any[] = [];
  const studentDeps = makeBaseDeps({
    auditLog: async (ev) => {
      auditLogs.push(ev);
    },
  });

  // 1. Main Menu displays all 5 core capabilities
  const menu = await handleChatbotEvent(makeEvent({ text: '/menu' }), studentDeps);
  assert.ok(menu.text.includes('/lichthi'));
  assert.ok(menu.text.includes('/tkb'));
  assert.ok(menu.text.includes('/lms'));
  assert.equal((menu.buttons || []).flat().filter((b) => ['/info', '/diem', '/lichthi', '/tkb', '/lms'].includes(b.commandHint)).length, 5);

  // 2. Self queries & live refreshes dispatch and log audit events on both Telegram & Zalo
  const examTg = await handleChatbotEvent(makeEvent({ platform: 'TELEGRAM', text: '/lichthi' }), studentDeps);
  const examZalo = await handleChatbotEvent(makeEvent({ platform: 'ZALO', text: '3' }), studentDeps);
  assert.equal(examTg.text, 'EXAM:B25DTCN001:NEAREST:AUTO:false');
  assert.equal(examTg.text, examZalo.text);

  const tkbRes = await handleChatbotEvent(makeEvent({ text: '/tkb tuannay' }), studentDeps);
  assert.equal(tkbRes.text, 'TKB:B25DTCN001:WEEK:false');

  const lmsRes = await handleChatbotEvent(makeEvent({ text: '/lms chuaxong' }), studentDeps);
  assert.equal(lmsRes.text, 'LMS:B25DTCN001:INCOMPLETE:false');

  const refreshLms = await handleChatbotEvent(makeEvent({ text: '/capnhat_lms' }), studentDeps);
  assert.equal(refreshLms.text, 'LMS:B25DTCN001:ALL:true');

  assert.ok(auditLogs.some((l) => l.action === 'CHATBOT_QUERY_EXAM_SCHEDULE'));
  assert.ok(auditLogs.some((l) => l.action === 'CHATBOT_QUERY_TIMETABLE'));
  assert.ok(auditLogs.some((l) => l.action === 'CHATBOT_QUERY_LMS_PROGRESS'));
  assert.ok(auditLogs.some((l) => l.action === 'CHATBOT_REFRESH_LMS_PROGRESS'));

  // 3. Regular Student blocked from /lichthisv, /tkbsv, /lmssv
  const studentLookupBlocked = await handleChatbotEvent(
    makeEvent({ text: '/lmssv B25SAMECLASS' }),
    studentDeps
  );
  assert.ok(studentLookupBlocked.text.includes('Không có quyền'));

  // 4. Class Monitor allowed for same-class Exam, Timetable, AND LMS; blocked for out-of-class
  const monitorAudit: any[] = [];
  const monitorDeps = makeBaseDeps({
    resolveUser: async () => ({
      status: 'LINKED',
      user: {
        id: 2,
        username: 'B25MON01',
        role: 'lop_truong',
        isAdmin: false,
        isMonitor: true,
        maLop: 'D25TXCN11-K',
        isActive: true,
        linkId: 2,
        apiKeyId: 2,
      },
    }),
    auditLog: async (ev) => {
      monitorAudit.push(ev);
    },
  });

  const monitorMenu = await handleChatbotEvent(makeEvent({ text: '/help' }), monitorDeps);
  assert.ok(monitorMenu.text.includes('Lệnh Lớp trưởng'));
  assert.ok(monitorMenu.text.includes('/lmssv'));

  const monExam = await handleChatbotEvent(makeEvent({ text: '/lichthisv B25SAMECLASS all' }), monitorDeps);
  assert.equal(monExam.text, 'LOOKUP_EXAM:B25SAMECLASS:ALL:AUTO');
  const monTkb = await handleChatbotEvent(makeEvent({ text: '/tkbsv B25SAMECLASS homnay' }), monitorDeps);
  assert.equal(monTkb.text, 'LOOKUP_TKB:B25SAMECLASS:TODAY');
  const monLms = await handleChatbotEvent(makeEvent({ text: '/lmssv B25SAMECLASS chuaxong' }), monitorDeps);
  assert.equal(monLms.text, 'LOOKUP_LMS:B25SAMECLASS:INCOMPLETE');
  assert.equal(monitorAudit.filter((a) => a.action === 'CHATBOT_LOOKUP_STUDENT_ACADEMIC').length, 3);

  const monOutOfClass = await handleChatbotEvent(makeEvent({ text: '/lmssv B25OTHERCLASS' }), monitorDeps);
  assert.ok(monOutOfClass.text.includes('Không có quyền'));

  // 5. Admin allowed for any student in private 1-1 chat; blocked in group chat
  const adminDeps = makeBaseDeps({
    resolveUser: async () => ({
      status: 'LINKED',
      user: {
        id: 99,
        username: 'ADMIN01',
        role: 'admin',
        isAdmin: true,
        isMonitor: false,
        maLop: null,
        isActive: true,
        linkId: 9,
        apiKeyId: 9,
      },
    }),
  });
  const adminLms = await handleChatbotEvent(makeEvent({ text: '/lmssv B25ANYCLASS' }), adminDeps);
  assert.equal(adminLms.text, 'LOOKUP_LMS:B25ANYCLASS:ALL');

  const groupExamBlocked = await handleChatbotEvent(
    makeEvent({ isPrivateChat: false, text: '/lichthi' }),
    adminDeps
  );
  assert.ok(groupExamBlocked.text.includes('cuộc trò chuyện riêng (1-1)'));
});

test('Menu separates commands clearly by role (Student, Class Monitor, Admin) and shows all 3 sections for combined role', async () => {
  // 1. Student only -> Section 1 (Student) only
  const studentMenu = await handleChatbotEvent(makeEvent({ text: '/menu' }), makeBaseDeps());
  assert.ok(studentMenu.text.includes('1. Lệnh Sinh viên'));
  assert.equal(studentMenu.text.includes('Lệnh Lớp trưởng'), false);
  assert.equal(studentMenu.text.includes('Lệnh Quản trị viên / Admin'), false);

  // 2. Student + Class Monitor -> Section 1 (Student) + Section 2 (Monitor)
  const monitorMenu = await handleChatbotEvent(
    makeEvent({ text: '/menu' }),
    makeBaseDeps({
      resolveUser: async () => ({
        status: 'LINKED',
        user: {
          id: 2,
          username: 'B25MON01',
          role: 'lop_truong',
          isAdmin: false,
          isMonitor: true,
          maLop: 'D25TXCN11-K',
          isActive: true,
          linkId: 2,
          apiKeyId: 2,
        },
      }),
    })
  );
  assert.ok(monitorMenu.text.includes('1. Lệnh Sinh viên'));
  assert.ok(monitorMenu.text.includes('2. Lệnh Lớp trưởng — lớp D25TXCN11-K'));
  assert.equal(monitorMenu.text.includes('Lệnh Quản trị viên / Admin'), false);

  // 3. Student + Admin -> Section 1 (Student) + Section 2 (Admin)
  const adminOnlyMenu = await handleChatbotEvent(
    makeEvent({ text: '/menu' }),
    makeBaseDeps({
      resolveUser: async () => ({
        status: 'LINKED',
        user: {
          id: 3,
          username: 'ADMIN01',
          role: 'admin',
          isAdmin: true,
          isMonitor: false,
          maLop: null,
          isActive: true,
          linkId: 3,
          apiKeyId: 3,
        },
      }),
    })
  );
  assert.ok(adminOnlyMenu.text.includes('1. Lệnh Sinh viên'));
  assert.equal(adminOnlyMenu.text.includes('Lệnh Lớp trưởng'), false);
  assert.ok(adminOnlyMenu.text.includes('2. Lệnh Quản trị viên / Admin'));

  // 4. All 3 roles (admin,lop_truong + sinh_vien) -> Shows ALL 3 sections clearly separated!
  const allThreeMenu = await handleChatbotEvent(
    makeEvent({ text: '/menu' }),
    makeBaseDeps({
      resolveUser: async () => ({
        status: 'LINKED',
        user: {
          id: 4,
          username: 'B25SUPER01',
          role: 'admin,lop_truong',
          isAdmin: true,
          isMonitor: true,
          maLop: 'D25TXCN11-K',
          isActive: true,
          linkId: 4,
          apiKeyId: 4,
        },
      }),
    })
  );
  assert.ok(allThreeMenu.text.includes('Sinh viên • Lớp trưởng (D25TXCN11-K) • Quản trị viên (Admin)'));
  assert.ok(allThreeMenu.text.includes('1. Lệnh Sinh viên'));
  assert.ok(allThreeMenu.text.includes('2. Lệnh Lớp trưởng — lớp D25TXCN11-K'));
  assert.ok(allThreeMenu.text.includes('3. Lệnh Quản trị viên / Admin'));
  const allThreeCbs = (allThreeMenu.buttons || []).flat().map((b) => b.callbackData);
  assert.ok(allThreeCbs.includes(CHATBOT_CALLBACK.ROLE_MONITOR_MENU));
  assert.ok(allThreeCbs.includes(CHATBOT_CALLBACK.ROLE_ADMIN_MENU));
  assert.deepEqual(allThreeMenu.telegramCommandSync, {
    mode: 'SYNC',
    isAdmin: true,
    isMonitor: true,
  });
});

test('017 E2E: Admin & Monitor role sub-menus, pending lookup (exact/name/TTL/cancel/override), RBAC re-check, and Telegram command reset', async () => {
  resetAllPendingLookupsForTest();
  let fakeNow = 1_700_000_000_000;

  // 1. Admin flow: open Admin sub-menu -> click Grades -> type MaSV directly (no /diemsv)
  const adminDeps = makeBaseDeps({
    nowMs: () => fakeNow,
    resolveUser: async () => ({
      status: 'LINKED',
      user: {
        id: 99,
        username: 'ADMIN01',
        role: 'admin',
        isAdmin: true,
        isMonitor: false,
        maLop: null,
        isActive: true,
        linkId: 9,
        apiKeyId: 9,
      },
    }),
  });

  const adminSubMenu = await handleChatbotEvent(
    makeEvent({ messageType: 'CALLBACK', callbackData: CHATBOT_CALLBACK.ROLE_ADMIN_MENU }),
    adminDeps
  );
  assert.ok(adminSubMenu.text.includes('MENU QUẢN TRỊ VIÊN'));

  const promptGrades = await handleChatbotEvent(
    makeEvent({ messageType: 'CALLBACK', callbackData: `${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:grades` }),
    adminDeps
  );
  assert.ok(promptGrades.text.includes('ĐIỂM HỌC TẬP SINH VIÊN'));

  // Edge Case 5: clicking another lookup overwrites pending action to PROFILE
  await handleChatbotEvent(
    makeEvent({ messageType: 'CALLBACK', callbackData: `${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:profile` }),
    adminDeps
  );
  const directProfile = await handleChatbotEvent(makeEvent({ text: 'B25TARGET' }), adminDeps);
  assert.equal(directProfile.text, 'ADMIN_PROFILE:B25TARGET');

  // Pending state cleared after execution -> next plain text is treated as UNKNOWN
  const afterClear = await handleChatbotEvent(makeEvent({ text: 'B25TARGET' }), adminDeps);
  assert.ok(afterClear.text.includes('chưa nhận diện được'));

  // Quick search by name -> returns clickable student buttons
  await handleChatbotEvent(
    makeEvent({ messageType: 'CALLBACK', callbackData: `${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:exam` }),
    adminDeps
  );
  const multiSuggestions = await handleChatbotEvent(makeEvent({ text: 'nguyen' }), adminDeps);
  assert.ok(multiSuggestions.text.includes('TÌM THẤY 2 SINH VIÊN'));
  assert.ok(
    (multiSuggestions.buttons || [])
      .flat()
      .some((b) => b.callbackData === `${CHATBOT_CALLBACK.LOOKUP_EXAM_PREFIX}B25TARGET:nearest:auto`)
  );

  // Explicit command (/info) clears pending state and executes /info immediately
  const overrideInfo = await handleChatbotEvent(makeEvent({ text: '/info' }), adminDeps);
  assert.equal(overrideInfo.text, 'PROFILE:ADMIN01');

  // Pending TTL expires after 5 minutes
  await handleChatbotEvent(
    makeEvent({ messageType: 'CALLBACK', callbackData: `${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:grades` }),
    adminDeps
  );
  fakeNow += 5 * 60 * 1000 + 1;
  const expiredRes = await handleChatbotEvent(makeEvent({ text: 'B25TARGET' }), adminDeps);
  assert.ok(expiredRes.text.includes('chưa nhận diện được'));

  // Cancel button clears pending lookup cleanly
  await handleChatbotEvent(
    makeEvent({ messageType: 'CALLBACK', callbackData: `${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:lms` }),
    adminDeps
  );
  const cancelledRes = await handleChatbotEvent(
    makeEvent({ messageType: 'CALLBACK', callbackData: CHATBOT_CALLBACK.CANCEL_PENDING }),
    adminDeps
  );
  assert.ok(cancelledRes.text.includes('Đã hủy thao tác chờ nhập'));

  // 2. Class Monitor flow (Telegram & Zalo parity): class picker + scoped pending lookup
  const monitorDeps = makeBaseDeps({
    nowMs: () => fakeNow,
    resolveUser: async () => ({
      status: 'LINKED',
      user: {
        id: 2,
        username: 'B25MON01',
        role: 'lop_truong',
        isAdmin: false,
        isMonitor: true,
        maLop: 'D25TXCN11-K',
        isActive: true,
        linkId: 2,
        apiKeyId: 2,
      },
    }),
  });

  const classList = await handleChatbotEvent(
    makeEvent({ platform: 'ZALO', externalUserId: 'mon-zalo', text: '/lop_sv 1' }),
    monitorDeps
  );
  assert.equal(classList.text, 'CLASS_MEMBERS:D25TXCN11-K:1');

  await handleChatbotEvent(
    makeEvent({ platform: 'ZALO', externalUserId: 'mon-zalo', text: '/tim_lms' }),
    monitorDeps
  );
  const monDirectLms = await handleChatbotEvent(
    makeEvent({ platform: 'ZALO', externalUserId: 'mon-zalo', text: 'B25SAMECLASS' }),
    monitorDeps
  );
  assert.equal(monDirectLms.text, 'LOOKUP_LMS:B25SAMECLASS:ALL');

  // Monitor cannot look up out-of-class student via pending mode (zero leak)
  await handleChatbotEvent(
    makeEvent({ platform: 'ZALO', externalUserId: 'mon-zalo', text: '/tim_lms' }),
    monitorDeps
  );
  const monOutClass = await handleChatbotEvent(
    makeEvent({ platform: 'ZALO', externalUserId: 'mon-zalo', text: 'B25TARGET' }),
    monitorDeps
  );
  assert.ok(monOutClass.text.includes('Không tìm thấy sinh viên nào thuộc lớp quản lý'));

  // 3. RBAC re-check: Regular Student clicking stale Admin/Monitor callbacks is denied + synced to Student commands
  const studentDeps = makeBaseDeps({ nowMs: () => fakeNow });
  for (const forbiddenCb of [
    CHATBOT_CALLBACK.ROLE_ADMIN_MENU,
    CHATBOT_CALLBACK.ROLE_MONITOR_MENU,
    `${CHATBOT_CALLBACK.MONITOR_CLASS_PAGE_PREFIX}1`,
    `${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:profile`,
  ]) {
    const denied = await handleChatbotEvent(
      makeEvent({ externalUserId: 'stu-1', messageType: 'CALLBACK', callbackData: forbiddenCb }),
      studentDeps
    );
    assert.ok(denied.text.includes('🚫'));
    assert.deepEqual(denied.telegramCommandSync, {
      mode: 'SYNC',
      isAdmin: false,
      isMonitor: false,
    });
  }

  // 4. Role revocation mid-pending immediately denies and clears pending state
  let roleRevoked = false;
  const revocableDeps = makeBaseDeps({
    nowMs: () => fakeNow,
    resolveUser: async () => ({
      status: 'LINKED',
      user: {
        id: 88,
        username: 'B25REVOKED',
        role: roleRevoked ? 'sinh_vien' : 'admin',
        isAdmin: !roleRevoked,
        isMonitor: false,
        maLop: null,
        isActive: true,
        linkId: 8,
        apiKeyId: 8,
      },
    }),
  });
  await handleChatbotEvent(
    makeEvent({
      externalUserId: 'rev-1',
      messageType: 'CALLBACK',
      callbackData: `${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:profile`,
    }),
    revocableDeps
  );
  roleRevoked = true;
  const revokedSubmit = await handleChatbotEvent(
    makeEvent({ externalUserId: 'rev-1', text: 'B25TARGET' }),
    revocableDeps
  );
  assert.ok(revokedSubmit.text.includes('không còn cho phép'));
  assert.deepEqual(revokedSubmit.telegramCommandSync, {
    mode: 'SYNC',
    isAdmin: false,
    isMonitor: false,
  });

  // 5. Unlink confirm, KEY_REVOKED, and USER_INACTIVE emit telegramCommandSync RESET
  const unlinkedRes = await handleChatbotEvent(
    makeEvent({ externalUserId: 'unlink-1', text: '/unlink confirm' }),
    adminDeps
  );
  assert.deepEqual(unlinkedRes.telegramCommandSync, { mode: 'RESET' });

  const revokedKeyRes = await handleChatbotEvent(
    makeEvent({ text: '/menu' }),
    makeBaseDeps({ resolveUser: async () => ({ status: 'KEY_REVOKED', username: 'B25DTCN001' }) })
  );
  assert.deepEqual(revokedKeyRes.telegramCommandSync, { mode: 'RESET' });

  const inactiveRes = await handleChatbotEvent(
    makeEvent({ text: '/menu' }),
    makeBaseDeps({ resolveUser: async () => ({ status: 'USER_INACTIVE', username: 'B25DTCN001' }) })
  );
  assert.deepEqual(inactiveRes.telegramCommandSync, { mode: 'RESET' });
});
