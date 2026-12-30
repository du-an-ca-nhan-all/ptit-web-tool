import { prisma } from '@/src/lib/prisma';
import {
  getOrFetchStudentLmsOverview,
  type LmsCourseOverviewItem,
  type LmsDashboardOverview,
} from '@/src/features/external-portal/server/lmsServerService';
import { CHATBOT_CALLBACK, CHATBOT_RATE_LIMITS } from './constants';
import { buildStudentLookupQuickNavButtons } from './roleMenuService';
import {
  checkPortalRefreshCooldown,
  formatRemainingWaitText,
  recordPortalRefreshAttempt,
} from './refreshCooldown';
import { escapeHtml, formatSyncTimeVn } from './vietnamDateUtils';
import type { ChatbotButton, ChatbotLmsFilter, ChatbotReply } from './types';

export interface LoadedLmsData {
  isConfigured: boolean;
  hasSyncedData: boolean;
  overview: LmsDashboardOverview | null;
}

export interface LmsFormatterDeps {
  loadCachedLms: (username: string) => Promise<LoadedLmsData>;
  refreshLmsLive: (
    username: string
  ) => Promise<LmsDashboardOverview & { isConfigured: boolean; hasLinkedAccount: boolean }>;
  hasStudentProfile: (username: string) => Promise<boolean>;
  now: () => Date;
}

const DEFAULT_LMS_DEPS: LmsFormatterDeps = {
  loadCachedLms: async (username) => {
    const clean = username.trim().toUpperCase();
    const [extAccount, cachedDb] = await Promise.all([
      prisma.externalAccount.findFirst({
        where: {
          username: clean,
          OR: [{ systemKey: 'LMS_PTTC1' }, { systemUrl: { contains: 'lms.pttc1.edu.vn' } }],
        },
        select: { id: true, extPassword: true, token: true },
      }),
      prisma.studentLmsRecord.findUnique({ where: { username: clean } }),
    ]);

    const isConfigured = Boolean(extAccount && (extAccount.extPassword || extAccount.token));
    if (!cachedDb?.rawData) {
      return { isConfigured, hasSyncedData: false, overview: null };
    }

    try {
      const parsed = JSON.parse(cachedDb.rawData);
      const courses: LmsCourseOverviewItem[] = Array.isArray(parsed?.courses) ? parsed.courses : [];
      const syncTime =
        parsed?.lastSyncAt ||
        cachedDb.lastPulledAt?.toISOString() ||
        cachedDb.updatedAt?.toISOString() ||
        null;

      return {
        isConfigured,
        hasSyncedData: true,
        overview: {
          userFullName: parsed?.userFullName || cachedDb.userFullName || clean,
          username: clean,
          stats: {
            enrolledCourses: parsed?.stats?.enrolledCourses ?? cachedDb.totalEnrolled ?? courses.length,
            completedCourses: parsed?.stats?.completedCourses ?? cachedDb.totalCompleted ?? 0,
            completedActivities:
              parsed?.stats?.completedActivities ?? cachedDb.completedActivities ?? 0,
            dueActivities: parsed?.stats?.dueActivities ?? cachedDb.dueActivities ?? 0,
          },
          courses,
          lastSyncAt: syncTime || new Date().toISOString(),
          isCachedDb: true,
          isLiveSync: false,
        },
      };
    } catch {
      return { isConfigured, hasSyncedData: false, overview: null };
    }
  },
  refreshLmsLive: (username) => getOrFetchStudentLmsOverview(username, { forceRefresh: true }),
  hasStudentProfile: async (username) => {
    const st = await prisma.student.findUnique({
      where: { maSV: username.trim().toUpperCase() },
      select: { id: true },
    });
    return Boolean(st);
  },
  now: () => new Date(),
};

export function isLmsCourseIncomplete(course: LmsCourseOverviewItem): boolean {
  if (course.isCompleted) return false;
  if (course.progressPercent < 100) return true;
  if (course.totalActivities > 0 && course.completedActivities < course.totalActivities) return true;
  return false;
}

function formatCourseProgressItem(course: LmsCourseOverviewItem, index: number): string {
  const incomplete = isLmsCourseIncomplete(course);
  const icon = incomplete ? '⏳' : '✅';
  const statusLabel = incomplete ? 'Đang học' : 'Hoàn thành';
  const pct = Math.round(Number(course.progressPercent || 0));
  const codeSuffix = course.courseCode ? ` (<code>${escapeHtml(course.courseCode)}</code>)` : '';
  const remaining = Math.max(0, (course.totalActivities || 0) - (course.completedActivities || 0));

  const lines: string[] = [
    `${index}. ${icon} <b>${escapeHtml(course.courseName || course.fullName)}</b>${codeSuffix}`,
    `   📊 Tiến độ: <b>${pct}%</b> (${course.completedActivities}/${course.totalActivities} hoạt động` +
      (remaining > 0 ? ` • còn ${remaining}` : '') +
      `) — ${statusLabel}`,
  ];

  const metaParts: string[] = [];
  if (course.grade) metaParts.push(`Điểm QT: <b>${escapeHtml(String(course.grade))}</b>`);
  if (course.instructor) metaParts.push(`GV: ${escapeHtml(course.instructor)}`);
  if (metaParts.length > 0) lines.push(`   📝 ${metaParts.join(' • ')}`);
  if (course.url) lines.push(`   🔗 ${escapeHtml(course.url)}`);

  return lines.join('\n');
}

function renderLmsProgressText(params: {
  title: string;
  overview: LmsDashboardOverview;
  filter: ChatbotLmsFilter;
  noticeBanner?: string;
}): string {
  const { title, overview, filter, noticeBanner } = params;
  const s = overview.stats;
  const lines: string[] = [];

  if (noticeBanner) lines.push(noticeBanner, '');

  lines.push(
    `🎓 <b>${escapeHtml(title)}</b>`,
    `• Cập nhật gần nhất: ${formatSyncTimeVn(overview.lastSyncAt)}`,
    '',
    '📊 <b>Tổng quan tiến độ LMS</b>',
    `• Tổng môn ghi danh: <b>${s.enrolledCourses}</b> (✅ <b>${s.completedCourses}</b> môn đạt 100%)`,
    `• Hoạt động đã hoàn thành: <b>${s.completedActivities}</b> • Còn lại: <b>${s.dueActivities}</b>`,
    ''
  );

  if (!overview.courses || overview.courses.length === 0) {
    lines.push('ℹ️ Hiện chưa có khóa học nào trên tài khoản LMS PTTC1.');
    return lines.join('\n');
  }

  const incompleteCourses = overview.courses
    .filter(isLmsCourseIncomplete)
    .sort((a, b) => {
      if (a.progressPercent !== b.progressPercent) return a.progressPercent - b.progressPercent;
      const remA = Math.max(0, (a.totalActivities || 0) - (a.completedActivities || 0));
      const remB = Math.max(0, (b.totalActivities || 0) - (b.completedActivities || 0));
      return remB - remA;
    });

  if (filter === 'INCOMPLETE') {
    if (incompleteCourses.length === 0) {
      lines.push('🎉 <b>Chúc mừng!</b> Tất cả các môn học và hoạt động trên LMS đều đã đạt <b>100%</b>!');
      return lines.join('\n');
    }
    lines.push(`⏳ <b>Các môn chưa hoàn thành (${incompleteCourses.length}/${overview.courses.length})</b>`, '');
    incompleteCourses.forEach((course, idx) => {
      lines.push(formatCourseProgressItem(course, idx + 1));
    });
    return lines.join('\n').trim();
  }

  if (incompleteCourses.length === 0) {
    lines.push('🎉 <b>Chúc mừng!</b> Bạn đã hoàn thành <b>100%</b> toàn bộ các môn học trên LMS!', '');
  }

  lines.push(`📚 <b>Danh sách môn học LMS (${overview.courses.length} môn)</b>`, '');
  overview.courses.forEach((course, idx) => {
    lines.push(formatCourseProgressItem(course, idx + 1));
  });

  return lines.join('\n').trim();
}

function buildLmsButtons(params: {
  activeFilter: ChatbotLmsFilter;
  canRefresh: boolean;
  lookupMaSV?: string;
  callerRoles?: { isAdmin: boolean; isMonitor: boolean };
}): ChatbotButton[][] {
  const { activeFilter, canRefresh, lookupMaSV, callerRoles } = params;
  const rows: ChatbotButton[][] = [
    [
      activeFilter === 'ALL'
        ? {
            label: '⏳ Môn chưa hoàn thành',
            callbackData: lookupMaSV
              ? `${CHATBOT_CALLBACK.LOOKUP_LMS_PREFIX}${lookupMaSV}:incomplete`
              : CHATBOT_CALLBACK.LMS_INCOMPLETE,
            commandHint: lookupMaSV ? `/lmssv ${lookupMaSV} chuaxong` : '/lms chuaxong',
          }
        : {
            label: '📚 Xem tất cả môn',
            callbackData: lookupMaSV
              ? `${CHATBOT_CALLBACK.LOOKUP_LMS_PREFIX}${lookupMaSV}:all`
              : CHATBOT_CALLBACK.LMS_ALL,
            commandHint: lookupMaSV ? `/lmssv ${lookupMaSV}` : '/lms',
          },
    ],
  ];

  if (lookupMaSV) {
    rows.push(
      ...buildStudentLookupQuickNavButtons({
        targetMaSV: lookupMaSV,
        isAdmin: Boolean(callerRoles?.isAdmin),
        isMonitor: Boolean(callerRoles?.isMonitor ?? !callerRoles?.isAdmin),
        activeSection: 'LMS',
      })
    );
  } else if (canRefresh) {
    rows.push([
      {
        label: '🔄 Cập nhật từ LMS',
        callbackData: CHATBOT_CALLBACK.REFRESH_LMS,
        commandHint: '/capnhat_lms',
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
 * Self LMS Learning Progress formatter (instant synced summary + concise per-course list,
 * All vs Incomplete filter, 100% celebration, and throttled live LMS refresh).
 */
export async function buildSelfLmsProgressReply(params: {
  username: string;
  filter: ChatbotLmsFilter;
  isAdmin?: boolean;
  forceRefresh?: boolean;
  cooldownMinutes?: number;
  onProgress?: (text: string) => Promise<void>;
  deps?: Partial<LmsFormatterDeps>;
}): Promise<{ refreshed: boolean; reply: ChatbotReply }> {
  const d: LmsFormatterDeps = { ...DEFAULT_LMS_DEPS, ...(params.deps || {}) };
  const cleanUsername = params.username.trim().toUpperCase();
  const now = d.now();
  const cooldownMinutes =
    params.cooldownMinutes ?? CHATBOT_RATE_LIMITS.DEFAULT_REFRESH_COOLDOWN_MINUTES;

  const cached = await d.loadCachedLms(cleanUsername);

  if (!cached.isConfigured) {
    if (params.isAdmin && !(await d.hasStudentProfile(cleanUsername))) {
      return {
        refreshed: false,
        reply: {
          text:
            'ℹ️ Tài khoản Quản trị viên hiện tại không gắn hồ sơ sinh viên nên không có tiến độ LMS cá nhân.\n' +
            '🛡️ Bạn có thể dùng <code>/lmssv &lt;MãSV&gt;</code> để tra cứu tiến độ LMS đã đồng bộ của sinh viên.',
          buttons: [[{ label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' }]],
        },
      };
    }

    return {
      refreshed: false,
      reply: {
        text:
          '⚠️ Bạn chưa liên kết tài khoản <b>Hệ thống học tập trực tuyến LMS PTTC1</b>.\n' +
          'Vui lòng đăng nhập trang web → <b>Hồ sơ cá nhân → Liên Kết Cổng Trường</b> để cấu hình tài khoản LMS trước khi tra cứu tiến độ học tập.',
        buttons: [[{ label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' }]],
      },
    };
  }

  let overview = cached.overview;
  let noticeBanner: string | undefined;
  let refreshed = false;

  if (params.forceRefresh) {
    const cooldown = checkPortalRefreshCooldown(
      cleanUsername,
      'LMS',
      cooldownMinutes,
      now.getTime()
    );
    if (!cooldown.allowed) {
      const waitText = formatRemainingWaitText(cooldown.remainingSeconds);
      return {
        refreshed: false,
        reply: {
          text:
            `⏳ Bạn vừa cập nhật tiến độ từ cổng <b>LMS PTTC1</b> gần đây.\n` +
            `Vui lòng chờ thêm <b>${waitText}</b> trước khi bấm cập nhật lại để tránh gây quá tải cổng LMS.`,
          callbackNotice: `Vui lòng chờ ${waitText}`,
          buttons: [
            [
              {
                label: '🎓 Xem tiến độ LMS hiện có',
                callbackData: CHATBOT_CALLBACK.LMS_ALL,
                commandHint: '/lms',
              },
            ],
          ],
        },
      };
    }

    recordPortalRefreshAttempt(cleanUsername, 'LMS', now.getTime());
    if (params.onProgress) {
      await params
        .onProgress('⏳ Đang đồng bộ tiến độ học tập mới nhất từ <b>LMS PTTC1</b>, vui lòng chờ...')
        .catch(() => undefined);
    }

    try {
      const liveRes = await d.refreshLmsLive(cleanUsername);
      if (liveRes.isLiveSync && !liveRes.syncWarning) {
        refreshed = true;
        overview = liveRes;
        noticeBanner = '✅ Đã cập nhật tiến độ học tập mới nhất từ cổng <b>LMS PTTC1</b>!';
      } else {
        overview = liveRes.courses?.length ? liveRes : overview;
        noticeBanner =
          `⚠️ ${escapeHtml(liveRes.syncWarning || 'Cổng LMS PTTC1 hiện đang chậm hoặc phiên đăng nhập gặp sự cố. Đang giữ nguyên dữ liệu đã đồng bộ trước đó:')}`;
      }
    } catch {
      noticeBanner =
        '⚠️ Không thể kết nối hoặc xác thực tới cổng <b>LMS PTTC1</b> lúc này. ' +
        'Vui lòng kiểm tra lại thông tin tài khoản LMS trên trang web. Dữ liệu đã đồng bộ trước đó vẫn được giữ nguyên:';
    }
  }

  if (!overview) {
    return {
      refreshed: false,
      reply: {
        text:
          `🎓 <b>TIẾN ĐỘ HỌC TẬP LMS — ${cleanUsername}</b>\n\n` +
          (noticeBanner ? `${noticeBanner}\n\n` : '') +
          'ℹ️ Hiện chưa có dữ liệu tiến độ LMS được lưu trên hệ thống.\n' +
          '👉 Hãy bấm <b>Cập nhật từ LMS</b> bên dưới để đồng bộ lần đầu.',
        buttons: [
          [
            {
              label: '🔄 Cập nhật từ LMS',
              callbackData: CHATBOT_CALLBACK.REFRESH_LMS,
              commandHint: '/capnhat_lms',
            },
            { label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' },
          ],
        ],
      },
    };
  }

  return {
    refreshed,
    reply: {
      text: renderLmsProgressText({
        title: `TIẾN ĐỘ HỌC TẬP LMS — ${cleanUsername}`,
        overview,
        filter: params.filter,
        noticeBanner,
      }),
      buttons: buildLmsButtons({
        activeFilter: params.filter,
        canRefresh: true,
      }),
    },
  };
}

/**
 * Read-only Admin/Class Monitor lookup formatter for another student's synced LMS progress.
 */
export async function buildLookupStudentLmsReply(params: {
  targetMaSV: string;
  targetName?: string | null;
  targetClass?: string | null;
  filter: ChatbotLmsFilter;
  callerRoles?: { isAdmin: boolean; isMonitor: boolean };
  deps?: Partial<LmsFormatterDeps>;
}): Promise<{ foundData: boolean; reply: ChatbotReply }> {
  const d: LmsFormatterDeps = { ...DEFAULT_LMS_DEPS, ...(params.deps || {}) };
  const cleanTarget = params.targetMaSV.trim().toUpperCase();
  const cached = await d.loadCachedLms(cleanTarget);

  const labelStudent = [
    params.targetName || cleanTarget,
    cleanTarget,
    params.targetClass ? `Lớp ${params.targetClass}` : null,
  ]
    .filter(Boolean)
    .join(' • ');

  if (!cached.hasSyncedData || !cached.overview) {
    return {
      foundData: false,
      reply: {
        text:
          `🎓 <b>TIẾN ĐỘ LMS — ${escapeHtml(labelStudent)}</b>\n\n` +
          'ℹ️ Sinh viên này hiện chưa có dữ liệu tiến độ học tập LMS đã đồng bộ trên hệ thống.',
        buttons: buildStudentLookupQuickNavButtons({
          targetMaSV: cleanTarget,
          isAdmin: Boolean(params.callerRoles?.isAdmin),
          isMonitor: Boolean(params.callerRoles?.isMonitor ?? !params.callerRoles?.isAdmin),
          activeSection: 'LMS',
        }),
      },
    };
  }

  return {
    foundData: true,
    reply: {
      text: renderLmsProgressText({
        title: `TIẾN ĐỘ LMS — ${labelStudent}`,
        overview: cached.overview,
        filter: params.filter,
      }),
      buttons: buildLmsButtons({
        activeFilter: params.filter,
        canRefresh: false,
        lookupMaSV: cleanTarget,
        callerRoles: params.callerRoles,
      }),
    },
  };
}
