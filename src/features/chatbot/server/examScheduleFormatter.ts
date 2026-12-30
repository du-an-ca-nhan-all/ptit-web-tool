import { prisma } from '@/src/lib/prisma';
import {
  getStudentQldtExamSchedule,
  type StudentQldtExamItem,
  type StudentQldtExamScheduleResult,
} from '@/src/features/external-portal/server/studentExamScheduleServerService';
import { buildResultFromCachedRawData } from '@/src/features/external-portal/server/student-exam-schedule-server-service/examNormalizer';
import { CHATBOT_CALLBACK, CHATBOT_RATE_LIMITS } from './constants';
import { buildStudentLookupQuickNavButtons } from './roleMenuService';
import {
  checkPortalRefreshCooldown,
  formatRemainingWaitText,
  recordPortalRefreshAttempt,
} from './refreshCooldown';
import {
  calculateDaysBetweenIso,
  escapeHtml,
  formatIsoToDisplayDate,
  formatSyncTimeVn,
  getVietnamDayOfWeekLabel,
  getVietnamNowParts,
  parseFlexibleDateToIso,
  parseTimeToMinutes,
  selectNearestUpcomingExams,
} from './vietnamDateUtils';
import type {
  ChatbotButton,
  ChatbotExamResolvedSource,
  ChatbotExamSource,
  ChatbotExamView,
  ChatbotReply,
} from './types';

export interface NormalizedExamEntry {
  source: ChatbotExamResolvedSource;
  maMon: string;
  tenMon: string;
  ngayThi: string;
  dateIso: string;
  gioBatDau: string;
  startMinutes: number | null;
  soPhut: string;
  hinhThucThi: string;
  phongThi: string;
  diaDiem: string;
  nhomThi: string;
  toThi: string;
  camThi: string;
  ghiChu: string;
  isPostponed: boolean;
  daysUntil: number;
  isPassedToday: boolean;
}

export interface LoadedExamSourceData {
  source: ChatbotExamResolvedSource;
  isConfigured: boolean;
  label: string;
  periodName: string;
  lastSyncAt: string | null;
  noticeNoTuitionFee?: string;
  entries: NormalizedExamEntry[];
}

export interface ExamScheduleFormatterDeps {
  loadCachedQldttxExams: (username: string, now: Date) => Promise<LoadedExamSourceData>;
  loadSystemBatchExams: (username: string, now: Date) => Promise<LoadedExamSourceData>;
  refreshQldttxExamsLive: (username: string) => Promise<StudentQldtExamScheduleResult>;
  hasStudentProfile: (username: string) => Promise<boolean>;
  now: () => Date;
}

function normalizeQldtItems(
  items: StudentQldtExamItem[],
  now: Date
): NormalizedExamEntry[] {
  const vnNow = getVietnamNowParts(now);
  return items
    .map((item) => {
      const dateIso = parseFlexibleDateToIso(item.dateIso || item.ngayThi);
      const startMinutes = parseTimeToMinutes(item.gioBatDau);
      const daysUntil = dateIso ? calculateDaysBetweenIso(vnNow.dateIso, dateIso) : 0;
      const isPassedToday =
        dateIso === vnNow.dateIso && startMinutes !== null && startMinutes <= vnNow.minutesOfDay;
      return {
        source: 'QLDTTX' as const,
        maMon: item.maMon || '',
        tenMon: item.tenMon || 'Môn thi',
        ngayThi: item.ngayThi || formatIsoToDisplayDate(dateIso),
        dateIso,
        gioBatDau: item.gioBatDau || '',
        startMinutes,
        soPhut: item.soPhut || '',
        hinhThucThi: item.hinhThucThi || '',
        phongThi: item.maPhong || '',
        diaDiem: item.diaDiemThi || item.maCoSo || '',
        nhomThi: item.nhomThi || '',
        toThi: item.toThi || '',
        camThi: item.camThi || '',
        ghiChu: item.ghiChu || '',
        isPostponed: Boolean(item.isPostponed),
        daysUntil,
        isPassedToday,
      };
    })
    .sort((a, b) => {
      if (a.dateIso !== b.dateIso) return a.dateIso.localeCompare(b.dateIso);
      return (a.startMinutes ?? 9999) - (b.startMinutes ?? 9999);
    });
}

const DEFAULT_EXAM_DEPS: ExamScheduleFormatterDeps = {
  loadCachedQldttxExams: async (username, now) => {
    const clean = username.trim().toUpperCase();
    const [extAccount, cachedRecord] = await Promise.all([
      prisma.externalAccount.findFirst({
        where: { username: clean, systemKey: 'QLDTTX_PTTC1' },
        select: { id: true, token: true, extPassword: true },
      }),
      prisma.studentQldtExamRecord.findUnique({ where: { username: clean } }),
    ]);

    const isConfigured = Boolean(extAccount && (extAccount.token || extAccount.extPassword));
    if (!cachedRecord?.rawData) {
      return {
        source: 'QLDTTX',
        isConfigured,
        label: 'Lịch thi cá nhân (QLDTTX)',
        periodName: cachedRecord?.semesterName || 'Học kỳ hiện tại',
        lastSyncAt: cachedRecord?.lastPulledAt?.toISOString() || null,
        entries: [],
      };
    }

    try {
      const lastPulled = cachedRecord.lastPulledAt || cachedRecord.updatedAt;
      const parsed = buildResultFromCachedRawData({
        cleanUsername: clean,
        cachedRecord,
        currentSemester: cachedRecord.semesterId || 20251,
        lastPulled,
      });
      return {
        source: 'QLDTTX',
        isConfigured,
        label: 'Lịch thi cá nhân (QLDTTX)',
        periodName: parsed.semesterName || cachedRecord.semesterName || 'Học kỳ hiện tại',
        lastSyncAt: parsed.lastSyncAt,
        noticeNoTuitionFee: parsed.noticeNoTuitionFee,
        entries: normalizeQldtItems(parsed.exams || [], now),
      };
    } catch {
      return {
        source: 'QLDTTX',
        isConfigured,
        label: 'Lịch thi cá nhân (QLDTTX)',
        periodName: cachedRecord.semesterName || 'Học kỳ hiện tại',
        lastSyncAt: cachedRecord.lastPulledAt?.toISOString() || null,
        entries: [],
      };
    }
  },
  loadSystemBatchExams: async (username, now) => {
    const clean = username.trim().toUpperCase();
    const activeBatch = await prisma.examBatch.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
      select: { code: true, name: true, updatedAt: true },
    });

    if (!activeBatch) {
      return {
        source: 'SYSTEM',
        isConfigured: true,
        label: 'Đợt thi hiện hành (Hệ thống)',
        periodName: 'Chưa có đợt thi đang mở',
        lastSyncAt: null,
        entries: [],
      };
    }

    const records = await prisma.examRecord.findMany({
      where: { maSV: clean, batchCode: activeBatch.code },
      orderBy: [{ ngayThi: 'asc' }, { gioThi: 'asc' }],
    });

    const vnNow = getVietnamNowParts(now);
    const entries: NormalizedExamEntry[] = records
      .map((r) => {
        const dateIso = parseFlexibleDateToIso(r.ngayThi);
        const startMinutes = parseTimeToMinutes(r.gioThi);
        const daysUntil = dateIso ? calculateDaysBetweenIso(vnNow.dateIso, dateIso) : 0;
        const isPassedToday =
          dateIso === vnNow.dateIso && startMinutes !== null && startMinutes <= vnNow.minutesOfDay;
        const duration = r.soPhutThi
          ? r.soPhutThi.toLowerCase().includes('phút')
            ? r.soPhutThi
            : `${r.soPhutThi} phút`
          : '';
        return {
          source: 'SYSTEM' as const,
          maMon: (r.maMH || '').toUpperCase(),
          tenMon: r.tenMH || 'Môn thi',
          ngayThi: r.ngayThi || formatIsoToDisplayDate(dateIso),
          dateIso,
          gioBatDau: r.gioThi || '',
          startMinutes,
          soPhut: duration,
          hinhThucThi: r.maHTThi || '',
          phongThi: r.mapThi || '',
          diaDiem: '',
          nhomThi: r.nhomThi || '',
          toThi: r.toThi || '',
          camThi: '',
          ghiChu: '',
          isPostponed: Boolean(r.isPostponed),
          daysUntil,
          isPassedToday,
        };
      })
      .sort((a, b) => {
        if (a.dateIso !== b.dateIso) return a.dateIso.localeCompare(b.dateIso);
        return (a.startMinutes ?? 9999) - (b.startMinutes ?? 9999);
      });

    const latestCreated = records.reduce<Date | null>(
      (acc, r) => (!acc || r.createdAt > acc ? r.createdAt : acc),
      null
    );

    return {
      source: 'SYSTEM',
      isConfigured: true,
      label: 'Đợt thi hiện hành (Hệ thống)',
      periodName: activeBatch.name || activeBatch.code,
      lastSyncAt: (latestCreated || activeBatch.updatedAt)?.toISOString() || null,
      entries,
    };
  },
  refreshQldttxExamsLive: (username) =>
    getStudentQldtExamSchedule(username, { forceRefresh: true }),
  hasStudentProfile: async (username) => {
    const st = await prisma.student.findUnique({
      where: { maSV: username.trim().toUpperCase() },
      select: { id: true },
    });
    return Boolean(st);
  },
  now: () => new Date(),
};

function formatCountdownBadge(daysUntil: number): string {
  if (daysUntil <= 0) return '🔥 Hôm nay';
  if (daysUntil === 1) return '⏰ Ngày mai (còn 1 ngày)';
  return `⏰ Còn ${daysUntil} ngày`;
}

function formatExamEntryBlock(e: NormalizedExamEntry, index?: number): string {
  const prefix = index !== undefined ? `${index}. ` : '• ';
  const dayLabel = e.dateIso ? getVietnamDayOfWeekLabel(e.dateIso) : '';
  const datePart = dayLabel ? `${dayLabel}, ${e.ngayThi}` : e.ngayThi || 'Chưa rõ ngày';
  const timePart = [e.gioBatDau, e.soPhut ? `(${e.soPhut})` : ''].filter(Boolean).join(' ');
  const codeSuffix = e.maMon ? ` (<code>${escapeHtml(e.maMon)}</code>)` : '';
  const postponedTag = e.isPostponed ? ' <b>[⏸️ Hoãn/Không thi]</b>' : '';

  const lines: string[] = [
    `${prefix}<b>${escapeHtml(e.tenMon)}</b>${codeSuffix}${postponedTag}`,
    `   📆 ${escapeHtml(datePart)}${timePart ? ` • 🕒 ${escapeHtml(timePart)}` : ''}`,
  ];

  const roomParts: string[] = [];
  if (e.phongThi) roomParts.push(`Phòng: <b>${escapeHtml(e.phongThi)}</b>`);
  if (e.hinhThucThi) roomParts.push(`HT: ${escapeHtml(e.hinhThucThi)}`);
  if (e.nhomThi || e.toThi) {
    roomParts.push(`Nhóm/Tổ: ${escapeHtml([e.nhomThi, e.toThi].filter(Boolean).join('/'))}`);
  }
  if (roomParts.length > 0) lines.push(`   📍 ${roomParts.join(' • ')}`);
  if (e.diaDiem) lines.push(`   🏫 Địa điểm: ${escapeHtml(e.diaDiem)}`);
  if (e.camThi) lines.push(`   🚨 <b>Cảnh báo cấm thi:</b> ${escapeHtml(e.camThi)}`);
  if (e.ghiChu) lines.push(`   📝 Ghi chú: ${escapeHtml(e.ghiChu)}`);

  return lines.join('\n');
}

function renderExamScheduleText(params: {
  title: string;
  data: LoadedExamSourceData;
  view: ChatbotExamView;
  now: Date;
  noticeBanner?: string;
  extraHint?: string;
}): string {
  const { title, data, view, now, noticeBanner, extraHint } = params;
  const vnNow = getVietnamNowParts(now);
  const lines: string[] = [];

  if (noticeBanner) lines.push(noticeBanner, '');

  lines.push(
    `📝 <b>${escapeHtml(title)}</b>`,
    `• Nguồn: <b>${escapeHtml(data.label)}</b>`,
    `• Đợt/Kỳ: ${escapeHtml(data.periodName)}`,
    `• Cập nhật gần nhất: ${formatSyncTimeVn(data.lastSyncAt)}`
  );

  if (data.noticeNoTuitionFee) {
    lines.push(`⚠️ <b>Lưu ý học phí:</b> ${escapeHtml(data.noticeNoTuitionFee)}`);
  }

  lines.push('');

  if (data.entries.length === 0) {
    lines.push('ℹ️ Hiện chưa có lịch thi nào trong kỳ/đợt hiện hành ở nguồn dữ liệu này.');
    if (extraHint) lines.push('', extraHint);
    return lines.join('\n');
  }

  const upcomingNonPostponed = data.entries.filter(
    (e) =>
      !e.isPostponed &&
      e.dateIso &&
      (e.dateIso > vnNow.dateIso || (e.dateIso === vnNow.dateIso && !e.isPassedToday))
  );
  const postponed = data.entries.filter((e) => e.isPostponed);
  const past = data.entries.filter(
    (e) =>
      !e.isPostponed &&
      (!e.dateIso ||
        e.dateIso < vnNow.dateIso ||
        (e.dateIso === vnNow.dateIso && e.isPassedToday))
  );

  if (view === 'NEAREST') {
    const nearest = selectNearestUpcomingExams(data.entries, now);
    if (nearest.length === 0) {
      lines.push(
        '✅ <b>Hiện không có ca thi sắp tới nào</b> trong kỳ/đợt hiện tại.',
        `📊 Thống kê kỳ này: ${past.length} ca đã diễn ra${postponed.length > 0 ? ` • ${postponed.length} môn hoãn/không thi` : ''}.`
      );
    } else {
      const badge = formatCountdownBadge(nearest[0].daysUntil);
      lines.push(
        `🎯 <b>LỊCH THI SẮP TỚI GẦN NHẤT (${badge})</b>` +
          (nearest.length > 1 ? ` — <b>${nearest.length} ca trong ngày</b>` : ''),
        ''
      );
      nearest.forEach((entry, idx) => {
        lines.push(formatExamEntryBlock(entry, nearest.length > 1 ? idx + 1 : undefined));
      });
      lines.push(
        '',
        `📊 Còn tổng cộng <b>${upcomingNonPostponed.length}</b> ca thi sắp tới • ${past.length} đã thi` +
          (postponed.length > 0 ? ` • ${postponed.length} hoãn thi` : '') +
          '.'
      );
    }
  } else {
    lines.push(
      `📋 <b>TOÀN BỘ LỊCH THI HIỆN TẠI (${data.entries.length} môn)</b>`,
      ''
    );

    if (upcomingNonPostponed.length > 0) {
      lines.push(`⏳ <b>Sắp tới & Hôm nay (${upcomingNonPostponed.length})</b>`);
      upcomingNonPostponed.forEach((e, idx) => {
        lines.push(formatExamEntryBlock(e, idx + 1));
      });
      lines.push('');
    }

    if (postponed.length > 0) {
      lines.push(`⏸️ <b>Tạm hoãn / Không thi (${postponed.length})</b>`);
      postponed.forEach((e, idx) => {
        lines.push(formatExamEntryBlock(e, idx + 1));
      });
      lines.push('');
    }

    if (past.length > 0) {
      lines.push(`✅ <b>Đã diễn ra (${past.length})</b>`);
      past.forEach((e, idx) => {
        lines.push(formatExamEntryBlock(e, idx + 1));
      });
    }
  }

  if (extraHint) lines.push('', extraHint);
  return lines.join('\n').trim();
}

function buildExamButtons(params: {
  activeSource: ChatbotExamResolvedSource;
  activeView: ChatbotExamView;
  hasAlternativeSource: boolean;
  canRefreshQldttx: boolean;
  lookupMaSV?: string;
  callerRoles?: { isAdmin: boolean; isMonitor: boolean };
}): ChatbotButton[][] {
  const { activeSource, activeView, hasAlternativeSource, canRefreshQldttx, lookupMaSV, callerRoles } =
    params;
  const srcSlug = activeSource === 'QLDTTX' ? 'qldttx' : 'system';
  const altSource: ChatbotExamResolvedSource = activeSource === 'QLDTTX' ? 'SYSTEM' : 'QLDTTX';
  const altSlug = altSource === 'QLDTTX' ? 'qldttx' : 'system';

  const makeCb = (view: ChatbotExamView, slug: string) =>
    lookupMaSV
      ? `${CHATBOT_CALLBACK.LOOKUP_EXAM_PREFIX}${lookupMaSV}:${view === 'ALL' ? 'all' : 'nearest'}:${slug}`
      : `${CHATBOT_CALLBACK.EXAM_PREFIX}${view === 'ALL' ? 'all' : 'nearest'}:${slug}`;

  const makeHint = (view: ChatbotExamView, slug: string) => {
    if (lookupMaSV) {
      const parts = [`/lichthisv ${lookupMaSV}`];
      if (view === 'ALL') parts.push('all');
      if (slug === 'qldttx' || slug === 'system') parts.push(slug === 'system' ? 'hethong' : 'qldttx');
      return parts.join(' ');
    }
    if (view === 'ALL') return slug === 'system' ? '/lichthi all hethong' : '/lichthihientai';
    return slug === 'system' ? '/lichthi hethong' : '/lichthi';
  };

  const rows: ChatbotButton[][] = [];
  const viewToggleRow: ChatbotButton[] = [
    activeView === 'NEAREST'
      ? {
          label: '📋 Toàn bộ lịch thi hiện tại',
          callbackData: makeCb('ALL', srcSlug),
          commandHint: makeHint('ALL', srcSlug),
        }
      : {
          label: '🎯 Lịch thi sắp tới gần nhất',
          callbackData: makeCb('NEAREST', srcSlug),
          commandHint: makeHint('NEAREST', srcSlug),
        },
  ];

  if (hasAlternativeSource) {
    viewToggleRow.push({
      label: altSource === 'SYSTEM' ? '🔀 Đợt thi hệ thống' : '🔀 Lịch thi QLDTTX',
      callbackData: makeCb(activeView, altSlug),
      commandHint: makeHint(activeView, altSlug),
    });
  }
  rows.push(viewToggleRow);

  if (lookupMaSV) {
    rows.push(
      ...buildStudentLookupQuickNavButtons({
        targetMaSV: lookupMaSV,
        isAdmin: Boolean(callerRoles?.isAdmin),
        isMonitor: Boolean(callerRoles?.isMonitor ?? !callerRoles?.isAdmin),
        activeSection: 'EXAM',
      })
    );
  } else if (canRefreshQldttx) {
    rows.push([
      {
        label: '🔄 Cập nhật từ cổng trường',
        callbackData: CHATBOT_CALLBACK.REFRESH_EXAM,
        commandHint: '/capnhat_lichthi',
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
 * Self Exam Schedule formatter (Nearest + Full Current, separate QLDTTX vs System Batch sources,
 * auto-fallback, and cooldown-protected QLDTTX live refresh).
 */
export async function buildSelfExamScheduleReply(params: {
  username: string;
  view: ChatbotExamView;
  source: ChatbotExamSource;
  isAdmin?: boolean;
  forceRefresh?: boolean;
  cooldownMinutes?: number;
  onProgress?: (text: string) => Promise<void>;
  deps?: Partial<ExamScheduleFormatterDeps>;
}): Promise<{ refreshed: boolean; resolvedSource: ChatbotExamResolvedSource | 'NONE'; reply: ChatbotReply }> {
  const d: ExamScheduleFormatterDeps = { ...DEFAULT_EXAM_DEPS, ...(params.deps || {}) };
  const cleanUsername = params.username.trim().toUpperCase();
  const now = d.now();
  const cooldownMinutes =
    params.cooldownMinutes ?? CHATBOT_RATE_LIMITS.DEFAULT_REFRESH_COOLDOWN_MINUTES;

  let [qldttxData, systemData] = await Promise.all([
    d.loadCachedQldttxExams(cleanUsername, now),
    d.loadSystemBatchExams(cleanUsername, now),
  ]);

  let noticeBanner: string | undefined;
  let refreshed = false;

  // Handle explicit live refresh from QLDTTX
  if (params.forceRefresh) {
    if (!qldttxData.isConfigured) {
      return {
        refreshed: false,
        resolvedSource: systemData.entries.length > 0 ? 'SYSTEM' : 'NONE',
        reply: {
          text:
            '⚠️ Bạn chưa liên kết tài khoản cổng <b>QLDTTX PTTC1</b>.\n' +
            'Vui lòng đăng nhập trang web → <b>Hồ sơ cá nhân → Liên Kết Cổng Trường</b> để liên kết trước khi cập nhật lịch thi từ cổng trường.',
          buttons: [
            ...(systemData.entries.length > 0
              ? [
                  [
                    {
                      label: '📝 Xem đợt thi hệ thống',
                      callbackData: `${CHATBOT_CALLBACK.EXAM_PREFIX}nearest:system`,
                      commandHint: '/lichthi hethong',
                    },
                  ],
                ]
              : []),
            [{ label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' }],
          ],
        },
      };
    }

    const cooldown = checkPortalRefreshCooldown(
      cleanUsername,
      'EXAM_QLDTTX',
      cooldownMinutes,
      now.getTime()
    );
    if (!cooldown.allowed) {
      const waitText = formatRemainingWaitText(cooldown.remainingSeconds);
      return {
        refreshed: false,
        resolvedSource: 'QLDTTX',
        reply: {
          text:
            `⏳ Bạn vừa cập nhật lịch thi <b>QLDTTX</b> gần đây.\n` +
            `Vui lòng chờ thêm <b>${waitText}</b> trước khi bấm cập nhật lại để tránh gây quá tải cổng trường.`,
          callbackNotice: `Vui lòng chờ ${waitText}`,
          buttons: [
            [
              {
                label: '📝 Xem lịch thi hiện có',
                callbackData: CHATBOT_CALLBACK.EXAM_NEAREST_AUTO,
                commandHint: '/lichthi',
              },
            ],
          ],
        },
      };
    }

    recordPortalRefreshAttempt(cleanUsername, 'EXAM_QLDTTX', now.getTime());
    if (params.onProgress) {
      await params
        .onProgress('⏳ Đang cập nhật lịch thi mới nhất từ cổng <b>QLDTTX PTTC1</b>, vui lòng chờ...')
        .catch(() => undefined);
    }

    try {
      const liveRes = await d.refreshQldttxExamsLive(cleanUsername);
      if (liveRes.isLiveSync && !liveRes.errorType) {
        refreshed = true;
        qldttxData = {
          source: 'QLDTTX',
          isConfigured: true,
          label: 'Lịch thi cá nhân (QLDTTX)',
          periodName: liveRes.semesterName || qldttxData.periodName,
          lastSyncAt: liveRes.lastSyncAt || now.toISOString(),
          noticeNoTuitionFee: liveRes.noticeNoTuitionFee,
          entries: normalizeQldtItems(liveRes.exams || [], now),
        };
        noticeBanner = '✅ Đã cập nhật lịch thi mới nhất từ cổng <b>QLDTTX PTTC1</b>!';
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

  // Separate source selection (FR-005, Q1)
  let selected: LoadedExamSourceData | null = null;
  let extraHint: string | undefined;

  if (params.source === 'QLDTTX' || params.forceRefresh) {
    if (!qldttxData.isConfigured) {
      return {
        refreshed: false,
        resolvedSource: 'NONE',
        reply: {
          text:
            '⚠️ Bạn chưa liên kết tài khoản cổng <b>QLDTTX PTTC1</b> để xem lịch thi cá nhân.\n' +
            'Vui lòng vào trang web → <b>Hồ sơ cá nhân → Liên Kết Cổng Trường</b> để liên kết.',
          buttons: [
            ...(systemData.entries.length > 0
              ? [
                  [
                    {
                      label: '🔀 Xem đợt thi hệ thống',
                      callbackData: `${CHATBOT_CALLBACK.EXAM_PREFIX}nearest:system`,
                      commandHint: '/lichthi hethong',
                    },
                  ],
                ]
              : []),
            [{ label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' }],
          ],
        },
      };
    }
    selected = qldttxData;
  } else if (params.source === 'SYSTEM') {
    selected = systemData;
    if (!qldttxData.isConfigured) {
      extraHint =
        '💡 <i>Mẹo: Bạn có thể liên kết cổng QLDTTX trên trang web để đồng bộ thêm lịch thi cá nhân chi tiết.</i>';
    }
  } else {
    // AUTO priority: QLDTTX if linked & has entries -> SYSTEM if has entries -> QLDTTX if linked -> NONE
    if (qldttxData.isConfigured && qldttxData.entries.length > 0) {
      selected = qldttxData;
    } else if (systemData.entries.length > 0) {
      selected = systemData;
      extraHint = qldttxData.isConfigured
        ? '💡 <i>Đang hiển thị đợt thi hệ thống vì lịch thi QLDTTX hiện trống. Bạn có thể bấm Cập nhật từ cổng trường.</i>'
        : '💡 <i>Đang hiển thị lịch thi từ đợt thi hiện hành trên hệ thống. Bạn có thể liên kết cổng QLDTTX trên web để đồng bộ thêm lịch thi cá nhân.</i>';
    } else if (qldttxData.isConfigured) {
      selected = qldttxData;
      extraHint = '💡 <i>Nếu lịch thi mới vừa công bố, hãy bấm nút <b>Cập nhật từ cổng trường</b> bên dưới.</i>';
    }
  }

  if (!selected) {
    if (params.isAdmin && !(await d.hasStudentProfile(cleanUsername))) {
      return {
        refreshed: false,
        resolvedSource: 'NONE',
        reply: {
          text:
            'ℹ️ Tài khoản Quản trị viên hiện tại không gắn hồ sơ sinh viên nên không có lịch thi cá nhân.\n' +
            '🛡️ Bạn có thể dùng <code>/lichthisv &lt;MãSV&gt;</code> để tra cứu lịch thi đã đồng bộ của sinh viên.',
          buttons: [[{ label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' }]],
        },
      };
    }

    return {
      refreshed: false,
      resolvedSource: 'NONE',
      reply: {
        text:
          '📝 <b>LỊCH THI HIỆN TẠI</b>\n\n' +
          'ℹ️ Hiện chưa tìm thấy lịch thi nào cho tài khoản của bạn trên hệ thống (cả đợt thi hiện hành lẫn cổng QLDTTX).\n' +
          '👉 Hãy đăng nhập trang web → <b>Hồ sơ cá nhân → Liên Kết Cổng Trường</b> để liên kết cổng <b>QLDTTX PTTC1</b> và đồng bộ lịch thi cá nhân.',
        buttons: [[{ label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' }]],
      },
    };
  }

  const hasAlternativeSource =
    selected.source === 'QLDTTX'
      ? systemData.entries.length > 0
      : qldttxData.isConfigured && qldttxData.entries.length > 0;

  return {
    refreshed,
    resolvedSource: selected.source,
    reply: {
      text: renderExamScheduleText({
        title: `LỊCH THI — ${cleanUsername}`,
        data: selected,
        view: params.view,
        now,
        noticeBanner,
        extraHint,
      }),
      buttons: buildExamButtons({
        activeSource: selected.source,
        activeView: params.view,
        hasAlternativeSource,
        canRefreshQldttx: qldttxData.isConfigured,
      }),
    },
  };
}

/**
 * Read-only Admin/Class Monitor lookup formatter for another student's synced exam schedule.
 */
export async function buildLookupStudentExamReply(params: {
  targetMaSV: string;
  targetName?: string | null;
  targetClass?: string | null;
  view: ChatbotExamView;
  source: ChatbotExamSource;
  callerRoles?: { isAdmin: boolean; isMonitor: boolean };
  deps?: Partial<ExamScheduleFormatterDeps>;
}): Promise<{ foundData: boolean; reply: ChatbotReply }> {
  const d: ExamScheduleFormatterDeps = { ...DEFAULT_EXAM_DEPS, ...(params.deps || {}) };
  const cleanTarget = params.targetMaSV.trim().toUpperCase();
  const now = d.now();

  const [qldttxData, systemData] = await Promise.all([
    d.loadCachedQldttxExams(cleanTarget, now),
    d.loadSystemBatchExams(cleanTarget, now),
  ]);

  let selected: LoadedExamSourceData | null = null;
  if (params.source === 'QLDTTX') {
    if (qldttxData.entries.length > 0) selected = qldttxData;
  } else if (params.source === 'SYSTEM') {
    if (systemData.entries.length > 0) selected = systemData;
  } else {
    if (qldttxData.entries.length > 0) selected = qldttxData;
    else if (systemData.entries.length > 0) selected = systemData;
  }

  const labelStudent = [
    params.targetName || cleanTarget,
    cleanTarget,
    params.targetClass ? `Lớp ${params.targetClass}` : null,
  ]
    .filter(Boolean)
    .join(' • ');

  if (!selected) {
    return {
      foundData: false,
      reply: {
        text:
          `📝 <b>LỊCH THI — ${escapeHtml(labelStudent)}</b>\n\n` +
          'ℹ️ Sinh viên này hiện chưa có dữ liệu lịch thi đã đồng bộ (cả QLDTTX và đợt thi hiện hành trên hệ thống).',
        buttons: buildStudentLookupQuickNavButtons({
          targetMaSV: cleanTarget,
          isAdmin: Boolean(params.callerRoles?.isAdmin),
          isMonitor: Boolean(params.callerRoles?.isMonitor ?? !params.callerRoles?.isAdmin),
          activeSection: 'EXAM',
        }),
      },
    };
  }

  const hasAlternativeSource =
    selected.source === 'QLDTTX'
      ? systemData.entries.length > 0
      : qldttxData.entries.length > 0;

  return {
    foundData: true,
    reply: {
      text: renderExamScheduleText({
        title: `LỊCH THI — ${labelStudent}`,
        data: selected,
        view: params.view,
        now,
      }),
      buttons: buildExamButtons({
        activeSource: selected.source,
        activeView: params.view,
        hasAlternativeSource,
        canRefreshQldttx: false,
        lookupMaSV: cleanTarget,
        callerRoles: params.callerRoles,
      }),
    },
  };
}
