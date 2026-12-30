import { prisma } from '@/src/lib/prisma';
import {
  getStudentTimetableCalendar,
  type StudentTimetableCalendarResult,
  type TimetableCalendarEvent,
  type TimetableSubjectSummary,
} from '@/src/features/external-portal/server/studentTimetableServerService';
import {
  findCachedTimetableRecord,
  findQldttxExternalAccount,
  tryBuildFromCachedRecord,
  tryBuildFromCourseRegistrationFallback,
} from '@/src/features/external-portal/server/student-timetable-server-service/timetableCacheRepo';
import { getRemindersForUser, type ReminderItemDto } from '@/src/features/reminders';
import { CHATBOT_CALLBACK, CHATBOT_RATE_LIMITS } from './constants';
import { buildStudentLookupQuickNavButtons } from './roleMenuService';
import {
  checkPortalRefreshCooldown,
  formatRemainingWaitText,
  recordPortalRefreshAttempt,
} from './refreshCooldown';
import {
  escapeHtml,
  formatIsoTimestampToVnDateAndTime,
  formatIsoToDisplayDate,
  formatSyncTimeVn,
  getVietnamDayOfWeekLabel,
  getVietnamNowParts,
  getVietnamWeekRange,
} from './vietnamDateUtils';
import type { ChatbotButton, ChatbotReply, ChatbotTimetableView } from './types';

export interface LoadedTimetableData {
  isConfigured: boolean;
  hasSyncedData: boolean;
  semesterName: string;
  lastSyncAt: string | null;
  totalCredits?: number;
  totalEvents: number;
  subjects: TimetableSubjectSummary[];
  events: TimetableCalendarEvent[];
  reminders: ReminderItemDto[];
  isFromCourseRegFallback?: boolean;
}

export interface TimetableFormatterDeps {
  loadCachedTimetable: (username: string) => Promise<LoadedTimetableData>;
  refreshTimetableLive: (username: string) => Promise<StudentTimetableCalendarResult>;
  hasStudentProfile: (username: string) => Promise<boolean>;
  now: () => Date;
}

function sortEventsChronologically(events: TimetableCalendarEvent[]): TimetableCalendarEvent[] {
  return [...events].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return (a.startMinutes || 0) - (b.startMinutes || 0);
  });
}

const DEFAULT_TIMETABLE_DEPS: TimetableFormatterDeps = {
  loadCachedTimetable: async (username) => {
    const clean = username.trim().toUpperCase();
    const [extAccount, cachedRecord, reminders] = await Promise.all([
      findQldttxExternalAccount(clean),
      findCachedTimetableRecord(clean),
      getRemindersForUser(clean, { status: 'ACTIVE' }).catch(() => [] as ReminderItemDto[]),
    ]);

    const isConfigured = Boolean(extAccount && (extAccount.token || extAccount.extPassword));

    if (cachedRecord?.rawData) {
      const lastPulled = cachedRecord.lastPulledAt || cachedRecord.updatedAt;
      const built = tryBuildFromCachedRecord({
        cleanUsername: clean,
        cachedRecord,
        currentSemester: cachedRecord.semesterId || 20261,
        lastPulled,
        mode: 'cache',
      });
      if (built) {
        return {
          isConfigured,
          hasSyncedData: true,
          semesterName: built.semesterName || cachedRecord.semesterName || 'Học kỳ hiện tại',
          lastSyncAt: built.lastSyncAt,
          totalCredits: built.totalCredits,
          totalEvents: built.totalEvents,
          subjects: built.subjects || [],
          events: sortEventsChronologically(built.events || []),
          reminders,
        };
      }
    }

    const fallback = await tryBuildFromCourseRegistrationFallback(clean, 20261);
    if (fallback) {
      return {
        isConfigured,
        hasSyncedData: true,
        semesterName: fallback.semesterName || 'Học kỳ hiện tại',
        lastSyncAt: fallback.lastSyncAt,
        totalCredits: fallback.totalCredits,
        totalEvents: fallback.totalEvents,
        subjects: fallback.subjects || [],
        events: sortEventsChronologically(fallback.events || []),
        reminders,
        isFromCourseRegFallback: true,
      };
    }

    return {
      isConfigured,
      hasSyncedData: false,
      semesterName: 'Học kỳ hiện tại',
      lastSyncAt: null,
      totalEvents: 0,
      subjects: [],
      events: [],
      reminders,
    };
  },
  refreshTimetableLive: (username) =>
    getStudentTimetableCalendar(username, { forceRefresh: true }),
  hasStudentProfile: async (username) => {
    const st = await prisma.student.findUnique({
      where: { maSV: username.trim().toUpperCase() },
      select: { id: true },
    });
    return Boolean(st);
  },
  now: () => new Date(),
};

function formatClassSession(ev: TimetableCalendarEvent): string {
  const timePart = [ev.startTime, ev.endTime].filter(Boolean).join('–');
  const periodPart = ev.periodStr ? ` (${ev.periodStr})` : '';
  const codePart = ev.subjectCode ? ` (<code>${escapeHtml(ev.subjectCode)}</code>)` : '';
  const groupPart = ev.group ? ` • Nhóm ${escapeHtml(ev.group)}` : '';

  const lines: string[] = [
    `• <b>${escapeHtml(ev.subjectName)}</b>${codePart}${groupPart}`,
    `  🕒 ${escapeHtml(timePart || 'Chưa rõ giờ')}${escapeHtml(periodPart)}`,
  ];

  const placeParts: string[] = [];
  if (ev.room) placeParts.push(`Phòng: <b>${escapeHtml(ev.room)}</b>`);
  if (ev.lecturer) placeParts.push(`GV: ${escapeHtml(ev.lecturer)}`);
  if (placeParts.length > 0) lines.push(`  📍 ${placeParts.join(' • ')}`);
  if (ev.onlineLink) lines.push(`  🔗 Học trực tuyến: ${escapeHtml(ev.onlineLink)}`);

  return lines.join('\n');
}

function formatActiveRemindersSection(
  reminders: ReminderItemDto[],
  fromIso: string,
  toIso: string,
  limit = 6
): string[] {
  const filtered = reminders
    .filter((r) => r.status === 'ACTIVE' && !r.isCompleted)
    .map((r) => ({ r, vn: formatIsoTimestampToVnDateAndTime(r.eventTime) }))
    .filter((item): item is { r: ReminderItemDto; vn: NonNullable<typeof item.vn> } =>
      Boolean(item.vn && item.vn.dateIso >= fromIso && item.vn.dateIso <= toIso)
    )
    .sort((a, b) => a.r.eventTime.localeCompare(b.r.eventTime))
    .slice(0, limit);

  if (filtered.length === 0) return [];

  const lines: string[] = ['', `🔔 <b>Nhắc hẹn học tập đang hoạt động (${filtered.length})</b>`];
  for (const { r, vn } of filtered) {
    const subjectTag = r.tenMon ? ` [${escapeHtml(r.tenMon)}]` : '';
    const locTag = r.location ? ` • 📍 ${escapeHtml(r.location)}` : '';
    lines.push(
      `• <b>${escapeHtml(r.title)}</b>${subjectTag}`,
      `  ⏰ ${vn.timeStr} ngày ${vn.displayDate}${locTag}`
    );
  }
  return lines;
}

function findNextUpcomingSessions(
  events: TimetableCalendarEvent[],
  afterDateIso: string,
  maxItems = 5
): TimetableCalendarEvent[] {
  return sortEventsChronologically(events)
    .filter((e) => e.date > afterDateIso)
    .slice(0, maxItems);
}

function renderGroupedByDay(events: TimetableCalendarEvent[]): string[] {
  const byDate = new Map<string, TimetableCalendarEvent[]>();
  for (const ev of sortEventsChronologically(events)) {
    const list = byDate.get(ev.date) || [];
    list.push(ev);
    byDate.set(ev.date, list);
  }

  const lines: string[] = [];
  for (const [dateIso, dayEvents] of byDate.entries()) {
    const dow = dayEvents[0]?.dayOfWeekStr || getVietnamDayOfWeekLabel(dateIso);
    lines.push(`📌 <b>${escapeHtml(dow)} (${formatIsoToDisplayDate(dateIso)})</b>`);
    for (const ev of dayEvents) {
      lines.push(formatClassSession(ev));
    }
    lines.push('');
  }
  return lines;
}

function renderTimetableText(params: {
  title: string;
  data: LoadedTimetableData;
  view: ChatbotTimetableView;
  now: Date;
  noticeBanner?: string;
}): string {
  const { title, data, view, now, noticeBanner } = params;
  const vnNow = getVietnamNowParts(now);
  const thisWeek = getVietnamWeekRange(now, 0);
  const nextWeek = getVietnamWeekRange(now, 1);

  const lines: string[] = [];
  if (noticeBanner) lines.push(noticeBanner, '');

  lines.push(
    `📅 <b>${escapeHtml(title)}</b>`,
    `• Học kỳ: <b>${escapeHtml(data.semesterName)}</b>`,
    `• Cập nhật gần nhất: ${formatSyncTimeVn(data.lastSyncAt)}`
  );

  if (data.isFromCourseRegFallback) {
    lines.push('• <i>Nguồn bổ sung từ dữ liệu Đăng ký môn học (bấm Cập nhật để lấy TKB đầy đủ).</i>');
  }

  lines.push('');

  if (data.events.length === 0 && data.subjects.length === 0) {
    lines.push(
      'ℹ️ Hiện chưa có lịch học nào trong học kỳ hiện tại.',
      'Hãy bấm <b>Cập nhật từ cổng trường</b> nếu trường vừa công bố thời khóa biểu mới.'
    );
    return lines.join('\n');
  }

  if (view === 'SUBJECTS') {
    const creditNote =
      typeof data.totalCredits === 'number' && data.totalCredits > 0
        ? ` • <b>${data.totalCredits}</b> tín chỉ`
        : '';
    lines.push(
      `📚 <b>DANH SÁCH MÔN HỌC KỲ (${data.subjects.length} môn${creditNote} • ${data.totalEvents} buổi)</b>`,
      ''
    );
    data.subjects.forEach((s, idx) => {
      const creditsStr = s.credits ? ` • ${s.credits} TC` : '';
      const groupStr = s.group ? ` • Nhóm ${escapeHtml(s.group)}` : '';
      lines.push(
        `${idx + 1}. <b>${escapeHtml(s.subjectName)}</b> (<code>${escapeHtml(s.subjectCode)}</code>${creditsStr}${groupStr})`,
        `   🗓️ ${escapeHtml(s.dayOfWeekStr || 'Theo lịch')} ${escapeHtml(s.periodStr || '')} • 📍 ${escapeHtml(s.room || 'Chưa rõ phòng')}`,
        `   📆 ${formatIsoToDisplayDate(s.startDate)} → ${formatIsoToDisplayDate(s.endDate)} (${s.totalSessions} buổi)`
      );
    });
    return lines.join('\n').trim();
  }

  if (view === 'TODAY') {
    const todayEvents = data.events.filter((e) => e.date === vnNow.dateIso);
    const todayDow = getVietnamDayOfWeekLabel(vnNow.dateIso);
    lines.push(`☀️ <b>LỊCH HỌC HÔM NAY — ${todayDow} (${vnNow.displayDate})</b>`, '');

    if (todayEvents.length > 0) {
      todayEvents.forEach((ev) => lines.push(formatClassSession(ev)));
    } else {
      lines.push('✨ Hôm nay bạn <b>không có buổi học chính khóa</b> nào.');
      const nextSessions = findNextUpcomingSessions(data.events, vnNow.dateIso, 3);
      if (nextSessions.length > 0) {
        lines.push('', '⏭️ <b>Buổi học sắp tới gần nhất:</b>');
        lines.push(...renderGroupedByDay(nextSessions));
      } else {
        lines.push('ℹ️ Tất cả các buổi học trong học kỳ hiện tại đã kết thúc.');
      }
    }

    lines.push(...formatActiveRemindersSection(data.reminders, vnNow.dateIso, vnNow.dateIso));
    return lines.join('\n').trim();
  }

  if (view === 'WEEK' || view === 'NEXT_WEEK') {
    const range = view === 'WEEK' ? thisWeek : nextWeek;
    const heading =
      view === 'WEEK'
        ? `📆 <b>LỊCH HỌC TUẦN NÀY (${formatIsoToDisplayDate(range.startIso)} – ${formatIsoToDisplayDate(range.endIso)})</b>`
        : `📆 <b>LỊCH HỌC TUẦN SAU (${formatIsoToDisplayDate(range.startIso)} – ${formatIsoToDisplayDate(range.endIso)})</b>`;
    const weekEvents = data.events.filter((e) => e.date >= range.startIso && e.date <= range.endIso);

    lines.push(heading, '');
    if (weekEvents.length > 0) {
      lines.push(...renderGroupedByDay(weekEvents));
    } else {
      lines.push(
        `✨ ${view === 'WEEK' ? 'Tuần này' : 'Tuần sau'} bạn <b>không có buổi học chính khóa</b> nào.`
      );
      const nextSessions = findNextUpcomingSessions(data.events, range.endIso, 3);
      if (nextSessions.length > 0) {
        lines.push('', '⏭️ <b>Buổi học sắp tới gần nhất:</b>');
        lines.push(...renderGroupedByDay(nextSessions));
      } else {
        lines.push('ℹ️ Các buổi học trong học kỳ hiện tại đã kết thúc.');
      }
    }

    if (view === 'WEEK') {
      lines.push(...formatActiveRemindersSection(data.reminders, range.startIso, range.endIso));
    }
    return lines.join('\n').trim();
  }

  // DEFAULT view: Today & Nearest Upcoming + Active Reminders in current week (Q3)
  const todayEvents = data.events.filter((e) => e.date === vnNow.dateIso);
  const todayDow = getVietnamDayOfWeekLabel(vnNow.dateIso);

  lines.push(`☀️ <b>HÔM NAY — ${todayDow} (${vnNow.displayDate})</b>`);
  if (todayEvents.length > 0) {
    todayEvents.forEach((ev) => lines.push(formatClassSession(ev)));
  } else {
    lines.push('✨ Hôm nay bạn không có buổi học chính khóa.');
  }

  const upcoming = findNextUpcomingSessions(data.events, vnNow.dateIso, 5);
  lines.push('');
  if (upcoming.length > 0) {
    lines.push('⏭️ <b>CÁC BUỔI HỌC SẮP TỚI GẦN NHẤT</b>');
    lines.push(...renderGroupedByDay(upcoming));
  } else {
    lines.push('ℹ️ Không còn buổi học sắp tới nào trong học kỳ hiện tại.');
  }

  lines.push(...formatActiveRemindersSection(data.reminders, vnNow.dateIso, thisWeek.endIso));
  return lines.join('\n').trim();
}

function buildTimetableButtons(params: {
  activeView: ChatbotTimetableView;
  canRefresh: boolean;
  lookupMaSV?: string;
  callerRoles?: { isAdmin: boolean; isMonitor: boolean };
}): ChatbotButton[][] {
  const { activeView, canRefresh, lookupMaSV, callerRoles } = params;
  const makeCb = (view: ChatbotTimetableView) => {
    const slug =
      view === 'TODAY'
        ? 'today'
        : view === 'WEEK'
          ? 'week'
          : view === 'NEXT_WEEK'
            ? 'next_week'
            : view === 'SUBJECTS'
              ? 'subjects'
              : 'default';
    return lookupMaSV
      ? `${CHATBOT_CALLBACK.LOOKUP_TKB_PREFIX}${lookupMaSV}:${slug}`
      : `${CHATBOT_CALLBACK.TKB_PREFIX}${slug}`;
  };

  const makeHint = (suffix: string) =>
    lookupMaSV ? `/tkbsv ${lookupMaSV}${suffix ? ` ${suffix}` : ''}` : `/tkb${suffix ? ` ${suffix}` : ''}`;

  const rows: ChatbotButton[][] = [
    [
      {
        label: activeView === 'TODAY' ? '• Hôm nay' : '☀️ Hôm nay',
        callbackData: makeCb('TODAY'),
        commandHint: makeHint('homnay'),
      },
      {
        label: activeView === 'WEEK' ? '• Tuần này' : '📆 Tuần này',
        callbackData: makeCb('WEEK'),
        commandHint: makeHint('tuannay'),
      },
    ],
    [
      {
        label: activeView === 'NEXT_WEEK' ? '• Tuần sau' : '➡️ Tuần sau',
        callbackData: makeCb('NEXT_WEEK'),
        commandHint: makeHint('tuansau'),
      },
      {
        label: activeView === 'SUBJECTS' ? '• Danh sách môn' : '📚 Danh sách môn',
        callbackData: makeCb('SUBJECTS'),
        commandHint: makeHint('mon'),
      },
    ],
  ];

  if (lookupMaSV) {
    rows.push(
      ...buildStudentLookupQuickNavButtons({
        targetMaSV: lookupMaSV,
        isAdmin: Boolean(callerRoles?.isAdmin),
        isMonitor: Boolean(callerRoles?.isMonitor ?? !callerRoles?.isAdmin),
        activeSection: 'TIMETABLE',
      })
    );
  } else if (canRefresh) {
    rows.push([
      {
        label: '🔄 Cập nhật từ cổng trường',
        callbackData: CHATBOT_CALLBACK.REFRESH_TKB,
        commandHint: '/capnhat_tkb',
      },
      { label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' },
    ]);
  } else {
    rows.push([
      { label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' },
    ]);
  }

  return rows;
}

/**
 * Self Timetable & Class Schedule formatter (Today & Nearest Upcoming + Reminders,
 * Today, This Week, Next Week, Semester Subjects, and throttled QLDTTX live refresh).
 */
export async function buildSelfTimetableReply(params: {
  username: string;
  view: ChatbotTimetableView;
  isAdmin?: boolean;
  forceRefresh?: boolean;
  cooldownMinutes?: number;
  onProgress?: (text: string) => Promise<void>;
  deps?: Partial<TimetableFormatterDeps>;
}): Promise<{ refreshed: boolean; reply: ChatbotReply }> {
  const d: TimetableFormatterDeps = { ...DEFAULT_TIMETABLE_DEPS, ...(params.deps || {}) };
  const cleanUsername = params.username.trim().toUpperCase();
  const now = d.now();
  const cooldownMinutes =
    params.cooldownMinutes ?? CHATBOT_RATE_LIMITS.DEFAULT_REFRESH_COOLDOWN_MINUTES;

  let data = await d.loadCachedTimetable(cleanUsername);

  if (!data.isConfigured) {
    if (params.isAdmin && !(await d.hasStudentProfile(cleanUsername))) {
      return {
        refreshed: false,
        reply: {
          text:
            'ℹ️ Tài khoản Quản trị viên hiện tại không gắn hồ sơ sinh viên nên không có thời khóa biểu cá nhân.\n' +
            '🛡️ Bạn có thể dùng <code>/tkbsv &lt;MãSV&gt;</code> để tra cứu thời khóa biểu đã đồng bộ của sinh viên.',
          buttons: [[{ label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' }]],
        },
      };
    }

    return {
      refreshed: false,
      reply: {
        text:
          '⚠️ Bạn chưa liên kết tài khoản cổng <b>QLDTTX PTTC1</b>.\n' +
          'Vui lòng đăng nhập trang web → <b>Hồ sơ cá nhân → Liên Kết Cổng Trường</b> để liên kết cổng QLDTTX và đồng bộ Thời khóa biểu & Lịch học.',
        buttons: [[{ label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' }]],
      },
    };
  }

  let noticeBanner: string | undefined;
  let refreshed = false;

  if (params.forceRefresh) {
    const cooldown = checkPortalRefreshCooldown(
      cleanUsername,
      'TIMETABLE_QLDTTX',
      cooldownMinutes,
      now.getTime()
    );
    if (!cooldown.allowed) {
      const waitText = formatRemainingWaitText(cooldown.remainingSeconds);
      return {
        refreshed: false,
        reply: {
          text:
            `⏳ Bạn vừa cập nhật Thời khóa biểu từ cổng <b>QLDTTX</b> gần đây.\n` +
            `Vui lòng chờ thêm <b>${waitText}</b> trước khi bấm cập nhật lại để tránh gây quá tải cổng trường.`,
          callbackNotice: `Vui lòng chờ ${waitText}`,
          buttons: [
            [
              {
                label: '📅 Xem thời khóa biểu hiện có',
                callbackData: CHATBOT_CALLBACK.TKB_DEFAULT,
                commandHint: '/tkb',
              },
            ],
          ],
        },
      };
    }

    recordPortalRefreshAttempt(cleanUsername, 'TIMETABLE_QLDTTX', now.getTime());
    if (params.onProgress) {
      await params
        .onProgress('⏳ Đang cập nhật Thời khóa biểu mới nhất từ cổng <b>QLDTTX PTTC1</b>, vui lòng chờ...')
        .catch(() => undefined);
    }

    try {
      const liveRes = await d.refreshTimetableLive(cleanUsername);
      if (liveRes.isLiveSync && !liveRes.errorType) {
        refreshed = true;
        data = {
          isConfigured: true,
          hasSyncedData: true,
          semesterName: liveRes.semesterName || data.semesterName,
          lastSyncAt: liveRes.lastSyncAt || now.toISOString(),
          totalCredits: liveRes.totalCredits,
          totalEvents: liveRes.totalEvents,
          subjects: liveRes.subjects || [],
          events: sortEventsChronologically(liveRes.events || []),
          reminders: data.reminders,
          isFromCourseRegFallback: false,
        };
        noticeBanner = '✅ Đã cập nhật Thời khóa biểu mới nhất từ cổng <b>QLDTTX PTTC1</b>!';
      } else if (liveRes.errorType === 'INVALID_CREDENTIALS') {
        noticeBanner =
          '⚠️ Không thể làm mới từ cổng <b>QLDTTX PTTC1</b> do thông tin đăng nhập đã hết hạn hoặc thay đổi. ' +
          'Vui lòng cập nhật lại tài khoản cổng trường trên trang web. Dưới đây là dữ liệu đã đồng bộ trước đó:';
      } else {
        noticeBanner =
          '⚠️ Cổng <b>QLDTTX PTTC1</b> hiện đang chậm hoặc tạm lỗi nên chưa thể làm mới ngay. ' +
          'Dữ liệu đã đồng bộ trước đó vẫn được giữ nguyên:';
      }
    } catch {
      noticeBanner =
        '⚠️ Không thể kết nối tới cổng <b>QLDTTX PTTC1</b> vào lúc này. ' +
        'Dữ liệu đã đồng bộ trước đó vẫn được giữ nguyên:';
    }
  }

  return {
    refreshed,
    reply: {
      text: renderTimetableText({
        title: `THỜI KHÓA BIỂU & LỊCH HỌC — ${cleanUsername}`,
        data,
        view: params.view,
        now,
        noticeBanner,
      }),
      buttons: buildTimetableButtons({
        activeView: params.view,
        canRefresh: true,
      }),
    },
  };
}

/**
 * Read-only Admin/Class Monitor lookup formatter for another student's synced timetable.
 */
export async function buildLookupStudentTimetableReply(params: {
  targetMaSV: string;
  targetName?: string | null;
  targetClass?: string | null;
  view: ChatbotTimetableView;
  callerRoles?: { isAdmin: boolean; isMonitor: boolean };
  deps?: Partial<TimetableFormatterDeps>;
}): Promise<{ foundData: boolean; reply: ChatbotReply }> {
  const d: TimetableFormatterDeps = { ...DEFAULT_TIMETABLE_DEPS, ...(params.deps || {}) };
  const cleanTarget = params.targetMaSV.trim().toUpperCase();
  const now = d.now();
  const data = await d.loadCachedTimetable(cleanTarget);

  const labelStudent = [
    params.targetName || cleanTarget,
    cleanTarget,
    params.targetClass ? `Lớp ${params.targetClass}` : null,
  ]
    .filter(Boolean)
    .join(' • ');

  if (!data.hasSyncedData || (data.events.length === 0 && data.subjects.length === 0)) {
    return {
      foundData: false,
      reply: {
        text:
          `📅 <b>THỜI KHÓA BIỂU — ${escapeHtml(labelStudent)}</b>\n\n` +
          'ℹ️ Sinh viên này hiện chưa có dữ liệu thời khóa biểu đã đồng bộ trên hệ thống.',
        buttons: buildStudentLookupQuickNavButtons({
          targetMaSV: cleanTarget,
          isAdmin: Boolean(params.callerRoles?.isAdmin),
          isMonitor: Boolean(params.callerRoles?.isMonitor ?? !params.callerRoles?.isAdmin),
          activeSection: 'TIMETABLE',
        }),
      },
    };
  }

  return {
    foundData: true,
    reply: {
      text: renderTimetableText({
        title: `THỜI KHÓA BIỂU — ${labelStudent}`,
        data,
        view: params.view,
        now,
      }),
      buttons: buildTimetableButtons({
        activeView: params.view,
        canRefresh: false,
        lookupMaSV: cleanTarget,
        callerRoles: params.callerRoles,
      }),
    },
  };
}
