import { prisma } from '@/src/lib/prisma';
import {
  getStudentGrades,
  type SemesterGradeSummary,
  type StudentGradesResult,
} from '@/src/features/external-portal/server/studentGradesServerService';
import { getStudentSlinkGrades } from '@/src/features/external-portal/server/slinkGradesServerService';
import { CHATBOT_CALLBACK, CHATBOT_RATE_LIMITS } from './constants';
import { buildStudentLookupQuickNavButtons } from './roleMenuService';
import type { ChatbotButton, ChatbotGradeSource, ChatbotReply } from './types';

// In-memory live refresh cooldown tracker keyed by `${username}:${source}`
const refreshCooldownMap = new Map<string, number>();

export function checkGradeRefreshCooldown(
  username: string,
  source: ChatbotGradeSource,
  cooldownMinutes: number,
  nowMs = Date.now()
): { allowed: boolean; remainingSeconds: number } {
  const key = `${username.trim().toUpperCase()}:${source}`;
  const lastMs = refreshCooldownMap.get(key);
  const windowMs = Math.max(1, cooldownMinutes) * 60 * 1000;
  if (!lastMs) return { allowed: true, remainingSeconds: 0 };
  const elapsed = nowMs - lastMs;
  if (elapsed >= windowMs) {
    refreshCooldownMap.delete(key);
    return { allowed: true, remainingSeconds: 0 };
  }
  return {
    allowed: false,
    remainingSeconds: Math.max(1, Math.ceil((windowMs - elapsed) / 1000)),
  };
}

export function recordGradeRefreshAttempt(
  username: string,
  source: ChatbotGradeSource,
  nowMs = Date.now()
): void {
  const key = `${username.trim().toUpperCase()}:${source}`;
  refreshCooldownMap.set(key, nowMs);
}

export function resetGradeRefreshCooldowns(): void {
  refreshCooldownMap.clear();
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatScore(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return Number(val).toFixed(2);
}

function formatSyncTime(iso?: string | null): string {
  if (!iso) return 'Chưa có mốc đồng bộ';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Chưa có mốc đồng bộ';
  return d.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatCourseStatusIcon(isPassed: boolean | null): string {
  if (isPassed === true) return '✅ Đạt';
  if (isPassed === false) return '❌ Chưa đạt';
  return '⏳ Đang học';
}

function getSourceLabel(source: ChatbotGradeSource): string {
  return source === 'SLINK' ? 'PTIT S-Link' : 'QLDTTX PTTC1';
}

export interface GradesFormatterDeps {
  getQldttxGrades: (
    username: string,
    options?: { forceRefresh?: boolean; allowUnlinkedCachedRead?: boolean }
  ) => Promise<StudentGradesResult>;
  getSlinkGrades: (
    username: string,
    options?: { forceRefresh?: boolean }
  ) => Promise<StudentGradesResult>;
  studentExists: (maSV: string) => Promise<{ maSV: string; hoTen: string | null } | null>;
}

const DEFAULT_GRADES_DEPS: GradesFormatterDeps = {
  getQldttxGrades: (username, options) => getStudentGrades(username, options),
  getSlinkGrades: (username, options) => getStudentSlinkGrades(username, options),
  studentExists: (maSV) =>
    prisma.student.findUnique({
      where: { maSV: maSV.trim().toUpperCase() },
      select: { maSV: true, hoTen: true },
    }),
};

function buildOverviewText(params: {
  title: string;
  source: ChatbotGradeSource;
  result: StudentGradesResult;
  noticeBanner?: string;
}): string {
  const { title, source, result, noticeBanner } = params;
  const s = result.summary;
  const lines: string[] = [];

  if (noticeBanner) {
    lines.push(noticeBanner, '');
  }

  lines.push(
    `📊 <b>${escapeHtml(title)}</b>`,
    `• Nguồn điểm: <b>${getSourceLabel(source)}</b>`,
    `• Cập nhật gần nhất: ${formatSyncTime(result.lastSyncAt)}`,
    ''
  );

  if (!result.semesters || result.semesters.length === 0) {
    lines.push(
      'ℹ️ Hiện chưa có dữ liệu điểm môn học nào trên cổng trường.',
      'Nếu bạn là tân sinh viên hoặc trường chưa công bố điểm, hãy kiểm tra lại sau hoặc bấm cập nhật từ cổng trường.'
    );
    return lines.join('\n');
  }

  lines.push(
    `🎯 <b>Tổng quan tích lũy</b>`,
    `• GPA tích lũy hệ 4: <b>${formatScore(s.gpa4)}</b>`,
    `• GPA tích lũy hệ 10: <b>${formatScore(s.gpa10)}</b>`,
    `• Xếp loại học lực: <b>${escapeHtml(s.classification || 'Chưa xếp loại')}</b>`,
    `• Tín chỉ tích lũy / đạt / đăng ký: <b>${s.totalCreditsAccumulated}</b> / ${s.totalPassedCredits} / ${s.totalCreditsRegistered}`,
    `• Thống kê môn: ✅ ${s.totalPassedSubjects} đạt • ❌ ${s.totalFailedSubjects} chưa đạt • ⏳ ${s.totalInProgressSubjects} đang học (Tổng: ${s.totalSubjects})`,
    '',
    `📚 <b>Danh sách học kỳ (${result.semesters.length} kỳ)</b>`
  );

  result.semesters.forEach((sem, index) => {
    const idx = index + 1;
    lines.push(
      `${idx}. ${escapeHtml(sem.semesterName)} — GPA4: <b>${formatScore(sem.gpa4Semester)}</b> (${sem.courses.length} môn)`
    );
  });

  return lines.join('\n');
}

function buildSemesterDetailText(params: {
  title: string;
  source: ChatbotGradeSource;
  semester: SemesterGradeSummary;
  semesterIndex: number;
  lastSyncAt: string | null;
}): string {
  const { title, source, semester, semesterIndex, lastSyncAt } = params;
  const lines: string[] = [
    `📖 <b>${escapeHtml(title)} — HK ${semesterIndex}</b>`,
    `• Học kỳ: <b>${escapeHtml(semester.semesterName)}</b>`,
    `• Nguồn: ${getSourceLabel(source)} | Cập nhật: ${formatSyncTime(lastSyncAt)}`,
    `• GPA kỳ: hệ 4 <b>${formatScore(semester.gpa4Semester)}</b> | hệ 10 <b>${formatScore(semester.gpa10Semester)}</b> | TC đạt: <b>${semester.creditsPassedSemester}</b>`,
    '',
  ];

  if (!semester.courses || semester.courses.length === 0) {
    lines.push('ℹ️ Học kỳ này chưa có môn học có điểm.');
    return lines.join('\n');
  }

  semester.courses.forEach((course, idx) => {
    const score10 = course.finalScore10 !== null && course.finalScore10 !== undefined
      ? course.finalScore10.toFixed(1)
      : '—';
    const score4 = course.finalScore4 !== null && course.finalScore4 !== undefined
      ? course.finalScore4.toFixed(1)
      : '—';
    const letter = course.letterGrade || '—';
    lines.push(
      `${idx + 1}. <b>${escapeHtml(course.subjectCode)} - ${escapeHtml(course.subjectName)}</b> (${course.credits} TC)`,
      `   Hệ 10: <b>${score10}</b> | Chữ/Hệ 4: <b>${escapeHtml(letter)}</b> (${score4}) | ${formatCourseStatusIcon(course.isPassed)}`
    );
  });

  return lines.join('\n');
}

function buildSelfSemesterButtons(params: {
  source: ChatbotGradeSource;
  semesters: SemesterGradeSummary[];
  hasAlternativeSource: boolean;
}): ChatbotButton[][] {
  const { source, semesters, hasAlternativeSource } = params;
  const srcKey = source.toLowerCase();
  const cmdBase = source === 'SLINK' ? '/diem_slink' : '/diem';
  const rows: ChatbotButton[][] = [];

  // Show up to 6 recent semester buttons (2 per row)
  const limited = semesters.slice(0, 6);
  for (let i = 0; i < limited.length; i += 2) {
    const row: ChatbotButton[] = [];
    for (let j = i; j < Math.min(i + 2, limited.length); j++) {
      const idx = j + 1;
      const shortName = limited[j].semesterName.length > 22
        ? `HK ${idx}`
        : limited[j].semesterName;
      row.push({
        label: `📘 ${shortName}`,
        callbackData: `${CHATBOT_CALLBACK.SEM_PREFIX}${srcKey}:${idx}`,
        commandHint: `${cmdBase} ${idx}`,
      });
    }
    rows.push(row);
  }

  const actionRow: ChatbotButton[] = [
    {
      label: '🔄 Cập nhật từ cổng trường',
      callbackData: source === 'SLINK' ? CHATBOT_CALLBACK.REFRESH_SLINK : CHATBOT_CALLBACK.REFRESH_QLDTTX,
      commandHint: source === 'SLINK' ? '/refresh slink' : '/refresh',
    },
  ];

  if (hasAlternativeSource) {
    const altSource = source === 'SLINK' ? 'QLDTTX' : 'SLINK';
    actionRow.push({
      label: altSource === 'SLINK' ? '🔀 Xem điểm S-Link' : '🔀 Xem điểm QLDTTX',
      callbackData: altSource === 'SLINK' ? CHATBOT_CALLBACK.GRADES_SLINK : CHATBOT_CALLBACK.GRADES_QLDTTX,
      commandHint: altSource === 'SLINK' ? '/diem_slink' : '/diem',
    });
  }
  rows.push(actionRow);

  rows.push([
    { label: '👤 Thông tin cá nhân', callbackData: CHATBOT_CALLBACK.PROFILE, commandHint: '/info' },
    { label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' },
  ]);

  return rows;
}

/**
 * Self-lookup grades formatter for Telegram/Zalo Bot.
 * Strictly enforces allowUnlinkedCachedRead: false so Job 7 hidden grades are NEVER leaked.
 */
export async function buildSelfGradesReply(params: {
  username: string;
  source: ChatbotGradeSource;
  semesterIndex?: number;
  forceRefresh?: boolean;
  cooldownMinutes?: number;
  onProgress?: (text: string) => Promise<void>;
  deps?: Partial<GradesFormatterDeps>;
}): Promise<{ refreshed: boolean; reply: ChatbotReply }> {
  const d: GradesFormatterDeps = { ...DEFAULT_GRADES_DEPS, ...(params.deps || {}) };
  const cleanUsername = params.username.trim().toUpperCase();
  const source = params.source;
  const cooldownMinutes =
    params.cooldownMinutes ?? CHATBOT_RATE_LIMITS.DEFAULT_REFRESH_COOLDOWN_MINUTES;

  const fetchSource = (forceRefresh: boolean) =>
    source === 'SLINK'
      ? d.getSlinkGrades(cleanUsername, { forceRefresh })
      : d.getQldttxGrades(cleanUsername, {
          forceRefresh,
          allowUnlinkedCachedRead: false, // STRICT FR-010: never reveal Job 7 hidden grades to self/monitor
        });

  let noticeBanner: string | undefined;
  let result: StudentGradesResult;
  let refreshed = false;

  if (params.forceRefresh) {
    // Check whether portal is linked before applying cooldown
    const cachedCheck = await fetchSource(false);
    if (!cachedCheck.isConfigured || cachedCheck.errorType === 'NOT_CONFIGURED') {
      return {
        refreshed: false,
        reply: {
          text:
            `⚠️ Bạn chưa liên kết tài khoản cổng <b>${getSourceLabel(source)}</b>.\n` +
            'Vui lòng đăng nhập trang web → <b>Hồ sơ cá nhân → Liên Kết Cổng Trường</b> để liên kết trước khi xem hoặc cập nhật điểm.',
          buttons: [[{ label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' }]],
        },
      };
    }

    const cooldown = checkGradeRefreshCooldown(cleanUsername, source, cooldownMinutes);
    if (!cooldown.allowed) {
      const mins = Math.floor(cooldown.remainingSeconds / 60);
      const secs = cooldown.remainingSeconds % 60;
      const waitText = mins > 0 ? `${mins} phút ${secs} giây` : `${secs} giây`;
      return {
        refreshed: false,
        reply: {
          text:
            `⏳ Bạn vừa cập nhật điểm <b>${getSourceLabel(source)}</b> gần đây.\n` +
            `Vui lòng chờ thêm <b>${waitText}</b> trước khi bấm cập nhật lại để tránh gây quá tải cổng trường.`,
          callbackNotice: `Vui lòng chờ ${waitText}`,
          buttons: [
            [
              {
                label: '📊 Xem bảng điểm hiện có',
                callbackData: source === 'SLINK' ? CHATBOT_CALLBACK.GRADES_SLINK : CHATBOT_CALLBACK.GRADES_QLDTTX,
                commandHint: source === 'SLINK' ? '/diem_slink' : '/diem',
              },
            ],
          ],
        },
      };
    }

    recordGradeRefreshAttempt(cleanUsername, source);
    if (params.onProgress) {
      await params
        .onProgress(
          `⏳ Đang cập nhật điểm mới nhất từ cổng <b>${getSourceLabel(source)}</b>, vui lòng chờ trong giây lát...`
        )
        .catch(() => undefined);
    }
    const liveResult = await fetchSource(true);

    if (liveResult.isLiveSync && !liveResult.errorType) {
      result = liveResult;
      refreshed = true;
      noticeBanner = `✅ Đã cập nhật điểm mới nhất từ cổng <b>${getSourceLabel(source)}</b>!`;
    } else if (liveResult.errorType === 'INVALID_CREDENTIALS') {
      // Preserve previously synced grades if available while warning about expired credentials
      result = cachedCheck.semesters.length > 0 ? cachedCheck : liveResult;
      noticeBanner =
        `⚠️ Không thể làm mới từ cổng <b>${getSourceLabel(source)}</b> do thông tin đăng nhập/phiên đã hết hạn. ` +
        'Vui lòng cập nhật lại tài khoản cổng trường trên trang web. Dưới đây là dữ liệu đã đồng bộ trước đó:';
    } else {
      // Transient portal error — preserve cached grades cleanly
      result = liveResult.semesters.length > 0 ? liveResult : cachedCheck;
      noticeBanner =
        `⚠️ Cổng <b>${getSourceLabel(source)}</b> hiện đang chậm hoặc tạm lỗi nên chưa thể làm mới ngay. ` +
        'Dữ liệu điểm đã đồng bộ trước đó vẫn được giữ nguyên:';
    }
  } else {
    result = await fetchSource(false);
  }

  // Handle unlinked portal cleanly (never leak unlinked/Job 7 grades)
  if (!result.isConfigured || result.errorType === 'NOT_CONFIGURED') {
    return {
      refreshed: false,
      reply: {
        text:
          `🔒 Bạn chưa liên kết tài khoản cổng <b>${getSourceLabel(source)}</b>.\n` +
          'Vui lòng mở trang web → <b>Hồ sơ cá nhân → Liên Kết Cổng Trường</b> để kết nối cổng trường và đồng bộ bảng điểm của bạn.',
        buttons: [
          [
            { label: '👤 Thông tin cá nhân', callbackData: CHATBOT_CALLBACK.PROFILE, commandHint: '/info' },
            { label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' },
          ],
        ],
      },
    };
  }

  // Check if alternative grade source is also configured so user can switch
  let hasAlternativeSource = false;
  try {
    const altResult =
      source === 'QLDTTX'
        ? await d.getSlinkGrades(cleanUsername, { forceRefresh: false })
        : await d.getQldttxGrades(cleanUsername, { forceRefresh: false, allowUnlinkedCachedRead: false });
    hasAlternativeSource = Boolean(altResult.isConfigured && altResult.errorType !== 'NOT_CONFIGURED');
  } catch {
    hasAlternativeSource = false;
  }

  // Specific semester detail view (concise, no component scores in v1)
  if (params.semesterIndex !== undefined) {
    const idx = params.semesterIndex;
    const semester = result.semesters[idx - 1];
    if (!semester) {
      return {
        refreshed,
        reply: {
          text:
            `⚠️ Không tìm thấy học kỳ số <b>${idx}</b> (hiện có ${result.semesters.length} học kỳ).\n` +
            `Gửi <code>${source === 'SLINK' ? '/diem_slink' : '/diem'}</code> để xem danh sách các học kỳ.`,
          buttons: buildSelfSemesterButtons({
            source,
            semesters: result.semesters,
            hasAlternativeSource,
          }),
        },
      };
    }

    return {
      refreshed,
      reply: {
        text: buildSemesterDetailText({
          title: 'BẢNG ĐIỂM HỌC KỲ',
          source,
          semester,
          semesterIndex: idx,
          lastSyncAt: result.lastSyncAt,
        }),
        buttons: [
          [
            {
              label: '⬅️ Quay lại tổng quan điểm',
              callbackData: source === 'SLINK' ? CHATBOT_CALLBACK.GRADES_SLINK : CHATBOT_CALLBACK.GRADES_QLDTTX,
              commandHint: source === 'SLINK' ? '/diem_slink' : '/diem',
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
      text: buildOverviewText({
        title: `KẾT QUẢ HỌC TẬP (${cleanUsername})`,
        source,
        result,
        noticeBanner,
      }),
      buttons: buildSelfSemesterButtons({
        source,
        semesters: result.semesters,
        hasAlternativeSource,
      }),
    },
  };
}

/**
 * Admin-only: looks up any student's synced grades by Mã SV (including Job 7 unlinked cached grades).
 */
export async function buildAdminStudentGradesReply(params: {
  targetMaSV: string;
  semesterIndex?: number;
  deps?: Partial<GradesFormatterDeps>;
}): Promise<{ found: boolean; reply: ChatbotReply }> {
  const d: GradesFormatterDeps = { ...DEFAULT_GRADES_DEPS, ...(params.deps || {}) };
  const cleanMaSV = params.targetMaSV.trim().toUpperCase();

  const student = await d.studentExists(cleanMaSV);
  if (!student) {
    return {
      found: false,
      reply: {
        text: `❌ Không tìm thấy sinh viên với Mã SV <code>${escapeHtml(cleanMaSV)}</code> trong hệ thống.`,
        buttons: [[{ label: '🏠 Menu chính', callbackData: CHATBOT_CALLBACK.MENU, commandHint: '/menu' }]],
      },
    };
  }

  // Admin is allowed to read synced QLDTTX grades even when the student has not linked portal / has no User
  const result = await d.getQldttxGrades(cleanMaSV, {
    forceRefresh: false,
    allowUnlinkedCachedRead: true,
  });

  if (result.errorType === 'NOT_CONFIGURED' || (!result.isConfigured && result.semesters.length === 0 && !result.lastSyncAt)) {
    return {
      found: true,
      reply: {
        text:
          `ℹ️ Sinh viên <b>${escapeHtml(student.hoTen || cleanMaSV)}</b> (<code>${escapeHtml(cleanMaSV)}</code>) hiện chưa có dữ liệu điểm QLDTTX nào được đồng bộ trên hệ thống.`,
        buttons: buildStudentLookupQuickNavButtons({
          targetMaSV: cleanMaSV,
          isAdmin: true,
          isMonitor: false,
          activeSection: 'GRADES',
        }),
      },
    };
  }

  const studentLabel = student.hoTen ? `${student.hoTen} (${cleanMaSV})` : cleanMaSV;

  if (params.semesterIndex !== undefined) {
    const idx = params.semesterIndex;
    const semester = result.semesters[idx - 1];
    if (!semester) {
      return {
        found: true,
        reply: {
          text: `⚠️ Không tìm thấy học kỳ số <b>${idx}</b> cho sinh viên <code>${escapeHtml(cleanMaSV)}</code> (hiện có ${result.semesters.length} học kỳ).`,
          buttons: [
            [
              {
                label: `📊 Tổng quan điểm ${cleanMaSV}`,
                callbackData: `${CHATBOT_CALLBACK.ADMIN_GRADES_PREFIX}${cleanMaSV}`,
                commandHint: `/diemsv ${cleanMaSV}`,
              },
            ],
            ...buildStudentLookupQuickNavButtons({
              targetMaSV: cleanMaSV,
              isAdmin: true,
              isMonitor: false,
              activeSection: 'GRADES',
            }),
          ],
        },
      };
    }

    return {
      found: true,
      reply: {
        text: buildSemesterDetailText({
          title: `ĐIỂM SV: ${studentLabel}`,
          source: 'QLDTTX',
          semester,
          semesterIndex: idx,
          lastSyncAt: result.lastSyncAt,
        }),
        buttons: [
          [
            {
              label: `⬅️ Tổng quan ${cleanMaSV}`,
              callbackData: `${CHATBOT_CALLBACK.ADMIN_GRADES_PREFIX}${cleanMaSV}`,
              commandHint: `/diemsv ${cleanMaSV}`,
            },
          ],
          ...buildStudentLookupQuickNavButtons({
            targetMaSV: cleanMaSV,
            isAdmin: true,
            isMonitor: false,
            activeSection: 'GRADES',
          }),
        ],
      },
    };
  }

  const semRows: ChatbotButton[][] = [];
  const limited = result.semesters.slice(0, 6);
  for (let i = 0; i < limited.length; i += 2) {
    const row: ChatbotButton[] = [];
    for (let j = i; j < Math.min(i + 2, limited.length); j++) {
      const idx = j + 1;
      row.push({
        label: `📘 HK ${idx}`,
        callbackData: `${CHATBOT_CALLBACK.ADMIN_GRADES_PREFIX}${cleanMaSV}:${idx}`,
        commandHint: `/diemsv ${cleanMaSV} ${idx}`,
      });
    }
    semRows.push(row);
  }
  semRows.push(
    ...buildStudentLookupQuickNavButtons({
      targetMaSV: cleanMaSV,
      isAdmin: true,
      isMonitor: false,
      activeSection: 'GRADES',
    })
  );

  return {
    found: true,
    reply: {
      text: buildOverviewText({
        title: `ĐIỂM SV: ${studentLabel} (QUẢN TRỊ)`,
        source: 'QLDTTX',
        result,
        noticeBanner: !result.hasLinkedAccount
          ? '🛡️ <i>Dữ liệu điểm đồng bộ nội bộ — chỉ hiển thị cho Quản trị viên.</i>'
          : undefined,
      }),
      buttons: semRows,
    },
  };
}
