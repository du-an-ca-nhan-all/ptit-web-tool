/**
 * Pure Vietnam timezone (GMT+7 / Asia/Ho_Chi_Minh) date/time utilities
 * for chatbot Exam Schedule, Timetable, and Reminder calculations.
 * All time-dependent functions accept an optional `now: Date` for deterministic testing.
 */

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface VietnamNowParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  dateIso: string; // YYYY-MM-DD
  displayDate: string; // DD/MM/YYYY
  minutesOfDay: number; // 0..1439
  dayOfWeekIso: number; // 1 (Mon) .. 7 (Sun)
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getVietnamNowParts(now: Date = new Date()): VietnamNowParts {
  const shifted = new Date(now.getTime() + VN_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const jsDay = shifted.getUTCDay(); // 0=Sun..6=Sat
  const dayOfWeekIso = jsDay === 0 ? 7 : jsDay;

  return {
    year,
    month,
    day,
    hour,
    minute,
    dateIso: `${year}-${pad2(month)}-${pad2(day)}`,
    displayDate: `${pad2(day)}/${pad2(month)}/${year}`,
    minutesOfDay: hour * 60 + minute,
    dayOfWeekIso,
  };
}

export function parseFlexibleDateToIso(raw?: string | null): string {
  if (!raw) return '';
  const cleaned = raw.trim();
  if (!cleaned) return '';

  const isoPrefix = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoPrefix) {
    return `${isoPrefix[1]}-${pad2(Number(isoPrefix[2]))}-${pad2(Number(isoPrefix[3]))}`;
  }

  const dmy = cleaned.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmy) {
    return `${dmy[3]}-${pad2(Number(dmy[2]))}-${pad2(Number(dmy[1]))}`;
  }

  return '';
}

export function formatIsoToDisplayDate(dateIso?: string | null): string {
  if (!dateIso) return '—';
  const m = dateIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateIso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function getVietnamDayOfWeekLabel(dateIso: string): string {
  const m = dateIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const utcDay = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay();
  const labels = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  return labels[utcDay] || '';
}

export function parseTimeToMinutes(raw?: string | null): number | null {
  if (!raw) return null;
  const match = raw.trim().match(/^(\d{1,2})\s*[:hgH]\s*(\d{1,2})/);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (Number.isNaN(hh) || Number.isNaN(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return null;
  }
  return hh * 60 + mm;
}

export function calculateDaysBetweenIso(fromIso: string, toIso: string): number {
  const a = fromIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const b = toIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!a || !b) return 0;
  const fromUtc = Date.UTC(Number(a[1]), Number(a[2]) - 1, Number(a[3]));
  const toUtc = Date.UTC(Number(b[1]), Number(b[2]) - 1, Number(b[3]));
  return Math.round((toUtc - fromUtc) / DAY_MS);
}

export function addDaysToIso(dateIso: string, deltaDays: number): string {
  const m = dateIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateIso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + deltaDays));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/**
 * Computes Monday–Sunday ISO date range in Vietnam time (GMT+7).
 * weekOffset = 0 => this week, weekOffset = 1 => next week.
 */
export function getVietnamWeekRange(
  now: Date = new Date(),
  weekOffset = 0
): { startIso: string; endIso: string; todayIso: string } {
  const parts = getVietnamNowParts(now);
  const daysFromMonday = parts.dayOfWeekIso - 1;
  const mondayIso = addDaysToIso(parts.dateIso, -daysFromMonday + weekOffset * 7);
  const sundayIso = addDaysToIso(mondayIso, 6);
  return { startIso: mondayIso, endIso: sundayIso, todayIso: parts.dateIso };
}

export function formatIsoTimestampToVnDateAndTime(iso?: string | null): {
  dateIso: string;
  timeStr: string;
  displayDate: string;
} | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const parts = getVietnamNowParts(d);
  return {
    dateIso: parts.dateIso,
    displayDate: parts.displayDate,
    timeStr: `${pad2(parts.hour)}:${pad2(parts.minute)}`,
  };
}

export function formatSyncTimeVn(iso?: string | null): string {
  if (!iso) return 'Chưa có mốc đồng bộ';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Chưa có mốc đồng bộ';
  const parts = getVietnamNowParts(d);
  return `${pad2(parts.hour)}:${pad2(parts.minute)} ${parts.displayDate}`;
}

export function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Selects all non-postponed upcoming exam sessions on the single nearest upcoming exam date
 * strictly using Vietnam GMT+7 date & start time (SC-003).
 */
export function selectNearestUpcomingExams<
  T extends { dateIso: string; startMinutes: number | null; isPostponed: boolean }
>(items: T[], now: Date = new Date()): T[] {
  const parts = getVietnamNowParts(now);
  const eligible = items
    .filter((item) => {
      if (item.isPostponed || !item.dateIso) return false;
      if (item.dateIso > parts.dateIso) return true;
      if (item.dateIso < parts.dateIso) return false;
      // Same day: keep if time is unknown or strictly later than current Vietnam minute
      return item.startMinutes === null || item.startMinutes > parts.minutesOfDay;
    })
    .sort((a, b) => {
      if (a.dateIso !== b.dateIso) return a.dateIso.localeCompare(b.dateIso);
      return (a.startMinutes ?? 9999) - (b.startMinutes ?? 9999);
    });

  if (eligible.length === 0) return [];
  const nearestDate = eligible[0].dateIso;
  return eligible.filter((item) => item.dateIso === nearestDate);
}
