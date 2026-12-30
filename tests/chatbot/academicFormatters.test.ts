import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLookupStudentExamReply,
  buildSelfExamScheduleReply,
  type LoadedExamSourceData,
} from '@/src/features/chatbot/server/examScheduleFormatter';
import {
  buildLookupStudentTimetableReply,
  buildSelfTimetableReply,
  type LoadedTimetableData,
} from '@/src/features/chatbot/server/timetableFormatter';
import {
  buildLookupStudentLmsReply,
  buildSelfLmsProgressReply,
  type LoadedLmsData,
} from '@/src/features/chatbot/server/lmsProgressFormatter';
import { resetPortalRefreshCooldowns } from '@/src/features/chatbot/server/refreshCooldown';

// Fixed reference time: 2026-06-15 10:00 GMT+7 (Monday)
const FIXED_NOW = new Date('2026-06-15T03:00:00.000Z');

test('US1 Exam Schedule: highlights nearest multi-session same-day exam, skips passed & postponed, supports separate source toggle', async () => {
  const qldttxData: LoadedExamSourceData = {
    source: 'QLDTTX',
    isConfigured: true,
    label: 'Lịch thi cá nhân (QLDTTX)',
    periodName: 'Học kỳ 2 Năm học 2025-2026',
    lastSyncAt: '2026-06-15T01:00:00.000Z',
    noticeNoTuitionFee: 'Vui lòng hoàn thành học phí trước ngày thi',
    entries: [
      {
        source: 'QLDTTX',
        maMon: 'INT1301',
        tenMon: 'Môn Đã Qua Giờ Hôm Nay',
        ngayThi: '15/06/2026',
        dateIso: '2026-06-15',
        gioBatDau: '08:00',
        startMinutes: 480,
        soPhut: '60 phút',
        hinhThucThi: 'Trắc nghiệm',
        phongThi: 'P101',
        diaDiem: 'Cơ sở Hà Đông',
        nhomThi: '01',
        toThi: '01',
        camThi: '',
        ghiChu: '',
        isPostponed: false,
        daysUntil: 0,
        isPassedToday: true,
      },
      {
        source: 'QLDTTX',
        maMon: 'INT1302',
        tenMon: 'Môn Hoãn Thi',
        ngayThi: '15/06/2026',
        dateIso: '2026-06-15',
        gioBatDau: '13:30',
        startMinutes: 810,
        soPhut: '60 phút',
        hinhThucThi: 'Trắc nghiệm',
        phongThi: 'P102',
        diaDiem: '',
        nhomThi: '01',
        toThi: '01',
        camThi: '',
        ghiChu: '',
        isPostponed: true,
        daysUntil: 0,
        isPassedToday: false,
      },
      {
        source: 'QLDTTX',
        maMon: 'INT1306',
        tenMon: 'Cấu trúc dữ liệu',
        ngayThi: '15/06/2026',
        dateIso: '2026-06-15',
        gioBatDau: '14:00',
        startMinutes: 840,
        soPhut: '90 phút',
        hinhThucThi: 'Tự luận',
        phongThi: 'A2-201',
        diaDiem: 'Hà Đông',
        nhomThi: '02',
        toThi: '01',
        camThi: '',
        ghiChu: 'Mang thẻ SV',
        isPostponed: false,
        daysUntil: 0,
        isPassedToday: false,
      },
      {
        source: 'QLDTTX',
        maMon: 'INT1313',
        tenMon: 'Cơ sở dữ liệu',
        ngayThi: '15/06/2026',
        dateIso: '2026-06-15',
        gioBatDau: '16:30',
        startMinutes: 990,
        soPhut: '60 phút',
        hinhThucThi: 'Trắc nghiệm',
        phongThi: 'A2-205',
        diaDiem: 'Hà Đông',
        nhomThi: '01',
        toThi: '02',
        camThi: 'Thiếu điểm chuyên cần',
        ghiChu: '',
        isPostponed: false,
        daysUntil: 0,
        isPassedToday: false,
      },
    ],
  };

  const systemData: LoadedExamSourceData = {
    source: 'SYSTEM',
    isConfigured: true,
    label: 'Đợt thi hiện hành (Hệ thống)',
    periodName: 'ĐHTX HK2 2025-2026',
    lastSyncAt: '2026-06-14T12:00:00.000Z',
    entries: [
      {
        source: 'SYSTEM',
        maMon: 'BAS1201',
        tenMon: 'Đại số',
        ngayThi: '20/06/2026',
        dateIso: '2026-06-20',
        gioBatDau: '08:00',
        startMinutes: 480,
        soPhut: '90 phút',
        hinhThucThi: 'TL',
        phongThi: 'B1-101',
        diaDiem: '',
        nhomThi: '01',
        toThi: '01',
        camThi: '',
        ghiChu: '',
        isPostponed: false,
        daysUntil: 5,
        isPassedToday: false,
      },
    ],
  };

  const res = await buildSelfExamScheduleReply({
    username: 'B25DTCN001',
    view: 'NEAREST',
    source: 'AUTO',
    deps: {
      loadCachedQldttxExams: async () => qldttxData,
      loadSystemBatchExams: async () => systemData,
      now: () => FIXED_NOW,
    },
  });

  assert.equal(res.resolvedSource, 'QLDTTX');
  assert.match(res.reply.text, /LỊCH THI SẮP TỚI GẦN NHẤT/);
  assert.match(res.reply.text, /2 ca trong ngày/);
  assert.match(res.reply.text, /Cấu trúc dữ liệu/);
  assert.match(res.reply.text, /Cơ sở dữ liệu/);
  assert.match(res.reply.text, /Cảnh báo cấm thi/);
  assert.match(res.reply.text, /Lưu ý học phí/);
  assert.doesNotMatch(res.reply.text, /Môn Hoãn Thi/);
  assert.doesNotMatch(res.reply.text, /Môn Đã Qua Giờ Hôm Nay/);
  // Must NOT mix system batch exam into QLDTTX view (Q1)
  assert.doesNotMatch(res.reply.text, /Đại số/);
  // Must expose switch button to system source & full view button
  const callbacks = (res.reply.buttons || []).flat().map((b) => b.callbackData);
  assert.ok(callbacks.includes('cb:exam:all:qldttx'));
  assert.ok(callbacks.includes('cb:exam:nearest:system'));
  assert.ok(callbacks.includes('cb:refresh:exam'));

  // Full current view shows upcoming, postponed, and past clearly
  const fullRes = await buildSelfExamScheduleReply({
    username: 'B25DTCN001',
    view: 'ALL',
    source: 'QLDTTX',
    deps: {
      loadCachedQldttxExams: async () => qldttxData,
      loadSystemBatchExams: async () => systemData,
      now: () => FIXED_NOW,
    },
  });
  assert.match(fullRes.reply.text, /TOÀN BỘ LỊCH THI HIỆN TẠI/);
  assert.match(fullRes.reply.text, /Môn Hoãn Thi/);
  assert.match(fullRes.reply.text, /Môn Đã Qua Giờ Hôm Nay/);
});

test('US1 Exam Schedule: unlinked QLDTTX auto-falls back to System Active Batch & cooldown blocks rapid refresh', async () => {
  resetPortalRefreshCooldowns();
  const emptyUnlinked: LoadedExamSourceData = {
    source: 'QLDTTX',
    isConfigured: false,
    label: 'Lịch thi cá nhân (QLDTTX)',
    periodName: 'Học kỳ hiện tại',
    lastSyncAt: null,
    entries: [],
  };
  const systemData: LoadedExamSourceData = {
    source: 'SYSTEM',
    isConfigured: true,
    label: 'Đợt thi hiện hành (Hệ thống)',
    periodName: 'ĐHTX HK2',
    lastSyncAt: '2026-06-14T12:00:00.000Z',
    entries: [
      {
        source: 'SYSTEM',
        maMon: 'BAS1201',
        tenMon: 'Đại số',
        ngayThi: '20/06/2026',
        dateIso: '2026-06-20',
        gioBatDau: '08:00',
        startMinutes: 480,
        soPhut: '90 phút',
        hinhThucThi: 'TL',
        phongThi: 'B1-101',
        diaDiem: '',
        nhomThi: '01',
        toThi: '01',
        camThi: '',
        ghiChu: '',
        isPostponed: false,
        daysUntil: 5,
        isPassedToday: false,
      },
    ],
  };

  const fallbackRes = await buildSelfExamScheduleReply({
    username: 'B25DTCN002',
    view: 'NEAREST',
    source: 'AUTO',
    deps: {
      loadCachedQldttxExams: async () => emptyUnlinked,
      loadSystemBatchExams: async () => systemData,
      now: () => FIXED_NOW,
    },
  });
  assert.equal(fallbackRes.resolvedSource, 'SYSTEM');
  assert.match(fallbackRes.reply.text, /Đại số/);
  assert.match(fallbackRes.reply.text, /liên kết cổng QLDTTX/);

  // Test cooldown + error preservation on linked QLDTTX refresh
  const linkedCached: LoadedExamSourceData = {
    ...emptyUnlinked,
    isConfigured: true,
    entries: systemData.entries.map((e) => ({ ...e, source: 'QLDTTX' })),
  };
  let progressCalled = 0;
  const errRefresh = await buildSelfExamScheduleReply({
    username: 'B25DTCN003',
    view: 'NEAREST',
    source: 'QLDTTX',
    forceRefresh: true,
    cooldownMinutes: 5,
    onProgress: async () => {
      progressCalled++;
    },
    deps: {
      loadCachedQldttxExams: async () => linkedCached,
      loadSystemBatchExams: async () => ({ ...systemData, entries: [] }),
      refreshQldttxExamsLive: async () => {
        throw new Error('Portal timeout');
      },
      now: () => FIXED_NOW,
    },
  });
  assert.equal(progressCalled, 1);
  assert.equal(errRefresh.refreshed, false);
  assert.match(errRefresh.reply.text, /giữ nguyên/);
  assert.match(errRefresh.reply.text, /Đại số/);

  // Second immediate refresh hits cooldown
  const cooldownRes = await buildSelfExamScheduleReply({
    username: 'B25DTCN003',
    view: 'NEAREST',
    source: 'QLDTTX',
    forceRefresh: true,
    cooldownMinutes: 5,
    deps: {
      loadCachedQldttxExams: async () => linkedCached,
      loadSystemBatchExams: async () => ({ ...systemData, entries: [] }),
      now: () => new Date(FIXED_NOW.getTime() + 60_000),
    },
  });
  assert.match(cooldownRes.reply.text, /Vui lòng chờ thêm/);
  resetPortalRefreshCooldowns();
});

test('US2 Timetable: DEFAULT view includes Today, Upcoming, and Active Reminders; TODAY empty suggests next session', async () => {
  const sampleData: LoadedTimetableData = {
    isConfigured: true,
    hasSyncedData: true,
    semesterName: 'Học kỳ 2 Năm học 2025-2026',
    lastSyncAt: '2026-06-15T01:00:00.000Z',
    totalCredits: 15,
    totalEvents: 2,
    subjects: [
      {
        subjectCode: 'INT1306',
        subjectName: 'Cấu trúc dữ liệu',
        group: '03',
        classCode: 'D25TXCN11-K',
        room: 'P.online01',
        credits: 3,
        totalSessions: 12,
        startDate: '2026-06-01',
        endDate: '2026-08-30',
        dayOfWeekStr: 'Thứ 2',
        periodStr: 'Tiết 11-13',
        colorIndex: 0,
      },
    ],
    events: [
      {
        id: 'ev1',
        date: '2026-06-15', // Monday (today)
        dayOfWeekStr: 'Thứ 2',
        dayOfWeekNum: 2,
        subjectName: 'Cấu trúc dữ liệu',
        subjectCode: 'INT1306',
        group: '03',
        classCode: 'D25TXCN11-K',
        periodStr: 'Tiết 11-13',
        startPeriod: 11,
        endPeriod: 13,
        startTime: '19:00',
        endTime: '21:50',
        startMinutes: 1140,
        room: 'P.online01',
        onlineLink: 'https://meet.google.com/abc-defg',
        lecturer: 'TS. Nguyễn Văn X',
        shift: 'EVENING',
        colorIndex: 0,
      },
      {
        id: 'ev2',
        date: '2026-06-17', // Wednesday (upcoming this week)
        dayOfWeekStr: 'Thứ 4',
        dayOfWeekNum: 4,
        subjectName: 'Mạng máy tính',
        subjectCode: 'INT1336',
        group: '01',
        classCode: 'D25TXCN11-K',
        periodStr: 'Tiết 11-13',
        startPeriod: 11,
        endPeriod: 13,
        startTime: '19:00',
        endTime: '21:50',
        startMinutes: 1140,
        room: 'A2-301',
        shift: 'EVENING',
        colorIndex: 1,
      },
    ],
    reminders: [
      {
        id: 10,
        title: 'Nộp bài tập lớn CTDL',
        type: 'COURSE',
        tenMon: 'Cấu trúc dữ liệu',
        location: 'LMS PTTC1',
        eventTime: '2026-06-16T13:00:00.000Z', // 20:00 16/06/2026 GMT+7 (within this week)
        creatorUsername: 'B25DTCN001',
        status: 'ACTIVE',
        isCompleted: false,
        alerts: [],
        participants: [],
        createdAt: '2026-06-10T00:00:00.000Z',
        updatedAt: '2026-06-10T00:00:00.000Z',
      },
    ],
  };

  const defaultRes = await buildSelfTimetableReply({
    username: 'B25DTCN001',
    view: 'DEFAULT',
    deps: {
      loadCachedTimetable: async () => sampleData,
      now: () => FIXED_NOW,
    },
  });
  assert.match(defaultRes.reply.text, /Cấu trúc dữ liệu/);
  assert.match(defaultRes.reply.text, /https:\/\/meet\.google\.com\/abc-defg/);
  assert.match(defaultRes.reply.text, /Mạng máy tính/);
  assert.match(defaultRes.reply.text, /Nộp bài tập lớn CTDL/);

  // Subjects view
  const subjectsRes = await buildSelfTimetableReply({
    username: 'B25DTCN001',
    view: 'SUBJECTS',
    deps: {
      loadCachedTimetable: async () => sampleData,
      now: () => FIXED_NOW,
    },
  });
  assert.match(subjectsRes.reply.text, /DANH SÁCH MÔN HỌC KỲ/);
  assert.match(subjectsRes.reply.text, /15<\/b> tín chỉ/);

  // Empty today (Tuesday 2026-06-16) suggests Wednesday session
  const tuesdayNow = new Date('2026-06-16T03:00:00.000Z');
  const emptyTodayRes = await buildSelfTimetableReply({
    username: 'B25DTCN001',
    view: 'TODAY',
    deps: {
      loadCachedTimetable: async () => sampleData,
      now: () => tuesdayNow,
    },
  });
  assert.match(emptyTodayRes.reply.text, /không có buổi học chính khóa/);
  assert.match(emptyTodayRes.reply.text, /Mạng máy tính/);

  // Unlinked QLDTTX notice
  const unlinkedRes = await buildSelfTimetableReply({
    username: 'B25DTCN009',
    view: 'DEFAULT',
    deps: {
      loadCachedTimetable: async () => ({ ...sampleData, isConfigured: false, hasSyncedData: false }),
      now: () => FIXED_NOW,
    },
  });
  assert.match(unlinkedRes.reply.text, /chưa liên kết tài khoản cổng/);
});

test('US3 LMS Progress: formats summary + per-course links, incomplete filter sorts lowest first, 100% celebrates', async () => {
  const mixedLms: LoadedLmsData = {
    isConfigured: true,
    hasSyncedData: true,
    overview: {
      userFullName: 'Nguyen Van A',
      username: 'B25DTCN001',
      stats: {
        enrolledCourses: 3,
        completedCourses: 1,
        completedActivities: 25,
        dueActivities: 15,
      },
      courses: [
        {
          id: '1',
          courseCode: 'INT1001',
          courseName: 'Tin học cơ sở',
          fullName: 'Tin học cơ sở',
          progressPercent: 100,
          completedActivities: 10,
          totalActivities: 10,
          grade: '9.5',
          url: 'https://lms.pttc1.edu.vn/course/view.php?id=1',
          isCompleted: true,
        },
        {
          id: '2',
          courseCode: 'INT1306',
          courseName: 'Cấu trúc dữ liệu',
          fullName: 'Cấu trúc dữ liệu',
          progressPercent: 60,
          completedActivities: 12,
          totalActivities: 20,
          grade: '8.0',
          url: 'https://lms.pttc1.edu.vn/course/view.php?id=2',
          isCompleted: false,
        },
        {
          id: '3',
          courseCode: 'INT1336',
          courseName: 'Mạng máy tính',
          fullName: 'Mạng máy tính',
          progressPercent: 30,
          completedActivities: 3,
          totalActivities: 10,
          grade: null,
          url: 'https://lms.pttc1.edu.vn/course/view.php?id=3',
          isCompleted: false,
        },
      ],
      lastSyncAt: '2026-06-15T01:00:00.000Z',
    },
  };

  const allRes = await buildSelfLmsProgressReply({
    username: 'B25DTCN001',
    filter: 'ALL',
    deps: { loadCachedLms: async () => mixedLms, now: () => FIXED_NOW },
  });
  assert.match(allRes.reply.text, /Tổng môn ghi danh: <b>3<\/b>/);
  assert.match(allRes.reply.text, /Tin học cơ sở/);
  assert.match(allRes.reply.text, /https:\/\/lms\.pttc1\.edu\.vn\/course\/view\.php\?id=2/);

  const incRes = await buildSelfLmsProgressReply({
    username: 'B25DTCN001',
    filter: 'INCOMPLETE',
    deps: { loadCachedLms: async () => mixedLms, now: () => FIXED_NOW },
  });
  assert.doesNotMatch(incRes.reply.text, /Tin học cơ sở/);
  // Lowest progress (Mạng máy tính 30%) appears before Cấu trúc dữ liệu (60%)
  assert.ok(incRes.reply.text.indexOf('Mạng máy tính') < incRes.reply.text.indexOf('Cấu trúc dữ liệu'));

  // 100% completion celebration
  const allDoneLms: LoadedLmsData = {
    isConfigured: true,
    hasSyncedData: true,
    overview: {
      ...mixedLms.overview!,
      stats: { enrolledCourses: 1, completedCourses: 1, completedActivities: 10, dueActivities: 0 },
      courses: [mixedLms.overview!.courses[0]],
    },
  };
  const doneRes = await buildSelfLmsProgressReply({
    username: 'B25DTCN001',
    filter: 'INCOMPLETE',
    deps: { loadCachedLms: async () => allDoneLms, now: () => FIXED_NOW },
  });
  assert.match(doneRes.reply.text, /Chúc mừng/);

  // Read-only lookup formatters never expose refresh buttons
  const lookupLms = await buildLookupStudentLmsReply({
    targetMaSV: 'B25DTCN001',
    targetName: 'Nguyen Van A',
    targetClass: 'D25TXCN11-K',
    filter: 'ALL',
    deps: { loadCachedLms: async () => mixedLms, now: () => FIXED_NOW },
  });
  assert.equal(lookupLms.foundData, true);
  assert.ok(!(lookupLms.reply.buttons || []).flat().some((b) => b.callbackData.includes('refresh')));

  const lookupExam = await buildLookupStudentExamReply({
    targetMaSV: 'B25DTCN001',
    targetName: 'Nguyen Van A',
    targetClass: 'D25TXCN11-K',
    view: 'NEAREST',
    source: 'AUTO',
    deps: {
      loadCachedQldttxExams: async () => ({
        source: 'QLDTTX',
        isConfigured: false,
        label: 'QLDTTX',
        periodName: 'HK2',
        lastSyncAt: null,
        entries: [],
      }),
      loadSystemBatchExams: async () => ({
        source: 'SYSTEM',
        isConfigured: true,
        label: 'Hệ thống',
        periodName: 'ĐHTX',
        lastSyncAt: null,
        entries: [],
      }),
      now: () => FIXED_NOW,
    },
  });
  assert.equal(lookupExam.foundData, false);

  const lookupTkb = await buildLookupStudentTimetableReply({
    targetMaSV: 'B25DTCN001',
    targetName: 'Nguyen Van A',
    targetClass: 'D25TXCN11-K',
    view: 'DEFAULT',
    deps: {
      loadCachedTimetable: async () => ({
        isConfigured: false,
        hasSyncedData: false,
        semesterName: 'HK2',
        lastSyncAt: null,
        totalEvents: 0,
        subjects: [],
        events: [],
        reminders: [],
      }),
      now: () => FIXED_NOW,
    },
  });
  assert.equal(lookupTkb.foundData, false);
});
