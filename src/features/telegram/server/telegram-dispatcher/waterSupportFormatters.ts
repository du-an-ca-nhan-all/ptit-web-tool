import type { WaterSupportRole } from '@/src/features/envelope-settlement/utils/waterSupportUtils';

export type WaterSupportReminderType =
  | '1_DAY_BEFORE'
  | 'SAME_DAY_MORNING'
  | 'BEFORE_15M';

export interface WaterSupportReminderDuty {
  sessionId: string;
  room: string;
  date: string;
  time: string;
  startMinutes: number | null;
  subjectCode: string;
  subject: string;
  assignedClass: string;
  supportRole: WaterSupportRole;
  claimedByName: string;
  claimedByPhone: string | null;
  note: string | null;
  totalStudents: number;
  isUserInRoom: boolean;
}

export function escapeTelegramHtml(value?: string | null): string {
  if (!value) return '';
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Parse giờ bắt đầu ca thi (vd: "07:30", "7h30", "13:30 - 15:00", "7h") ra tổng số phút từ 00:00.
 */
export function parseExamStartMinutes(timeStr?: string | null): number | null {
  if (!timeStr) return null;
  const hm = timeStr.trim().match(/(\d{1,2})\s*[:hHgG]\s*(\d{1,2})?/);
  if (!hm) return null;
  const hours = parseInt(hm[1], 10);
  const minutes = hm[2] ? parseInt(hm[2], 10) : 0;
  if (
    isNaN(hours) ||
    isNaN(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }
  return hours * 60 + minutes;
}

function formatRoleLabel(role: WaterSupportRole): string {
  return role === 'ASSISTANT' ? 'SV hỗ trợ nước' : 'Lớp trưởng phụ trách';
}

function formatDutyEntryHtml(duty: WaterSupportReminderDuty, index: number): string {
  const roomSafe = escapeTelegramHtml(duty.room || 'Chưa rõ');
  const timeSafe = escapeTelegramHtml(duty.time || 'Chưa rõ');
  const subjectSafe = escapeTelegramHtml(duty.subject || duty.subjectCode || 'Chưa rõ môn');
  const subjectCodePart = duty.subjectCode
    ? ` (<code>${escapeTelegramHtml(duty.subjectCode)}</code>)`
    : '';
  const classSafe = escapeTelegramHtml(duty.assignedClass);
  const claimerSafe = escapeTelegramHtml(duty.claimedByName || 'Lớp trưởng');

  const lines = [
    `\n${index + 1}. 🏛️ Phòng <code>${roomSafe}</code> | ⏰ <b>${timeSafe}</b>`,
    `   📘 Môn: <b>${subjectSafe}</b>${subjectCodePart}`,
    `   🏷️ Vai trò: <b>${formatRoleLabel(duty.supportRole)}</b> • Lớp: <b>${classSafe}</b>${
      duty.isUserInRoom ? ' • ⭐ <i>Bạn thi phòng này</i>' : ''
    }`,
  ];

  if (duty.totalStudents > 0) {
    lines.push(`   👥 Sĩ số phòng: <b>${duty.totalStudents} SV</b>`);
  }

  lines.push(
    `   📞 Liên hệ LT: <b>${claimerSafe}</b>${
      duty.claimedByPhone ? ` (<code>${escapeTelegramHtml(duty.claimedByPhone)}</code>)` : ''
    }`
  );

  if (duty.note) {
    lines.push(`   📝 Ghi chú: <i>${escapeTelegramHtml(duty.note)}</i>`);
  }

  return lines.join('\n');
}

export function buildWaterSupportSummaryHtml(params: {
  kind: '1_DAY_BEFORE' | 'SAME_DAY_MORNING';
  studentName: string;
  username: string;
  classCode: string;
  dateStr: string;
  duties: WaterSupportReminderDuty[];
  nowVN: Date;
}): string {
  const { kind, studentName, username, classCode, dateStr, duties, nowVN } = params;
  const listHtml = duties.map((d, idx) => formatDutyEntryHtml(d, idx)).join('');
  const nameSafe = escapeTelegramHtml(studentName);
  const userSafe = escapeTelegramHtml(username);
  const classSafe = escapeTelegramHtml(classCode || 'Chưa cập nhật');
  const timeNow = `${nowVN.toLocaleTimeString('vi-VN')} - ${nowVN.toLocaleDateString('vi-VN')}`;

  if (kind === '1_DAY_BEFORE') {
    return [
      `🥤 <b>[HỖ TRỢ NƯỚC PHÒNG THI] NHẮC TRƯỚC 1 NGÀY!</b>`,
      `━━━━━━━━━━━━━━━━━━━━━━━━━`,
      `👤 Người hỗ trợ: <b>${nameSafe}</b> (<code>${userSafe}</code>)`,
      `🏫 Lớp: <b>${classSafe}</b>`,
      `🗓️ Ngày thi: <b>${dateStr} (NGÀY MAI)</b>`,
      `━━━━━━━━━━━━━━━━━━━━━━━━━`,
      `📋 <b>DANH SÁCH PHÒNG CẦN HỖ TRỢ (${duties.length} phòng):</b>${listHtml}`,
      `━━━━━━━━━━━━━━━━━━━━━━━━━`,
      `💡 <i>Vui lòng sắp xếp thời gian chuẩn bị nước uống trước giờ thi. Hệ thống sẽ nhắc lại vào đầu ngày và trước giờ thi 15 phút.</i>`,
      `⏰ <i>Nhắc lúc: ${timeNow}</i>`,
    ].join('\n');
  }

  return [
    `☀️ <b>[HỖ TRỢ NƯỚC PHÒNG THI] NHẮC ĐẦU NGÀY HÔM NAY!</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `👤 Người hỗ trợ: <b>${nameSafe}</b> (<code>${userSafe}</code>)`,
    `🏫 Lớp: <b>${classSafe}</b>`,
    `🗓️ Ngày thi: <b>${dateStr} (HÔM NAY)</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `📋 <b>PHÒNG THI BẠN PHỤ TRÁCH HÔM NAY (${duties.length} phòng):</b>${listHtml}`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `🚀 <i>Hãy chuẩn bị nước uống và có mặt sớm trước giờ thi ít nhất 15 phút. Chúc một ngày thi thuận lợi!</i>`,
    `⏰ <i>Phát lúc: ${timeNow}</i>`,
  ].join('\n');
}

export function buildWaterSupport15mHtml(params: {
  studentName: string;
  username: string;
  duty: WaterSupportReminderDuty;
  minutesRemaining: number | null;
  nowVN: Date;
}): string {
  const { studentName, username, duty, minutesRemaining, nowVN } = params;
  const countdownText =
    minutesRemaining !== null && minutesRemaining > 0
      ? `CÒN KHOẢNG ${minutesRemaining} PHÚT`
      : 'SẮP BẮT ĐẦU (15 PHÚT)';

  const lines = [
    `🚨 <b>[HỖ TRỢ NƯỚC PHÒNG THI] ${countdownText}!</b>`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `👤 Người hỗ trợ: <b>${escapeTelegramHtml(studentName)}</b> (<code>${escapeTelegramHtml(username)}</code>)`,
    `🏛️ Phòng thi: <code>${escapeTelegramHtml(duty.room || 'Chưa rõ')}</code>`,
    `⏰ Giờ thi: <b>${escapeTelegramHtml(duty.time || 'Chưa rõ')}</b> | 🗓️ <b>${escapeTelegramHtml(duty.date)}</b>`,
    `📘 Môn thi: <b>${escapeTelegramHtml(duty.subject || duty.subjectCode || 'Chưa rõ')}</b>${
      duty.subjectCode ? ` (<code>${escapeTelegramHtml(duty.subjectCode)}</code>)` : ''
    }`,
    `🏷️ Vai trò: <b>${formatRoleLabel(duty.supportRole)}</b> • Lớp: <b>${escapeTelegramHtml(duty.assignedClass)}</b>`,
  ];

  if (duty.totalStudents > 0) {
    lines.push(`👥 Sĩ số phòng: <b>${duty.totalStudents} SV</b>`);
  }
  if (duty.isUserInRoom) {
    lines.push(`⭐ <i>Bạn cũng dự thi tại phòng này</i>`);
  }
  lines.push(
    `📞 Liên hệ LT: <b>${escapeTelegramHtml(duty.claimedByName || 'Lớp trưởng')}</b>${
      duty.claimedByPhone ? ` (<code>${escapeTelegramHtml(duty.claimedByPhone)}</code>)` : ''
    }`
  );
  if (duty.note) {
    lines.push(`📝 Ghi chú: <i>${escapeTelegramHtml(duty.note)}</i>`);
  }

  lines.push(
    `━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `🥤 <i>Vui lòng mang nước uống đến phòng <b>${escapeTelegramHtml(duty.room || 'thi')}</b> ngay để kịp giờ phát đề!</i>`,
    `⏰ <i>Nhắc lúc: ${nowVN.toLocaleTimeString('vi-VN')} - ${nowVN.toLocaleDateString('vi-VN')}</i>`
  );

  return lines.join('\n');
}
