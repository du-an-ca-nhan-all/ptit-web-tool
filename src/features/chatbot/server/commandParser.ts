import { CHATBOT_API_KEY_PREFIX, CHATBOT_CALLBACK } from './constants';
import type {
  ChatbotCommandIntent,
  ChatbotExamSource,
  ChatbotExamView,
  ChatbotGradeSource,
  ChatbotLmsFilter,
  ChatbotLookupScope,
  ChatbotPendingLookupAction,
  ChatbotTimetableView,
} from './types';

const LEAKED_KEY_REGEX = new RegExp(`${CHATBOT_API_KEY_PREFIX}[a-f0-9]{16,}`, 'i');
const MASV_SANITIZE_REGEX = /^[A-Z0-9._-]{3,32}$/i;

function normalizeVietnameseKeyword(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ');
}

function stripBotMention(commandToken: string): string {
  const atIndex = commandToken.indexOf('@');
  return atIndex > 0 ? commandToken.slice(0, atIndex) : commandToken;
}

function parseExamSourceToken(raw?: string | null): ChatbotExamSource {
  const clean = normalizeVietnameseKeyword(raw || '');
  if (clean === 'qldttx' || clean === 'qldt' || clean === 'canhan') return 'QLDTTX';
  if (clean === 'system' || clean === 'hethong' || clean === 'dotthi' || clean === 'batch') {
    return 'SYSTEM';
  }
  return 'AUTO';
}

function parseExamViewToken(raw?: string | null): ChatbotExamView {
  const clean = normalizeVietnameseKeyword(raw || '');
  if (clean === 'all' || clean === 'tatca' || clean === 'hientai' || clean === 'full') {
    return 'ALL';
  }
  return 'NEAREST';
}

function parseTimetableViewToken(raw?: string | null): ChatbotTimetableView {
  const clean = normalizeVietnameseKeyword(raw || '');
  if (clean === 'today' || clean === 'homnay' || clean === 'hn') return 'TODAY';
  if (clean === 'week' || clean === 'tuannay' || clean === 'tuan') return 'WEEK';
  if (clean === 'next_week' || clean === 'nextweek' || clean === 'tuansau' || clean === 'tuanketiep') {
    return 'NEXT_WEEK';
  }
  if (clean === 'subjects' || clean === 'mon' || clean === 'monhoc' || clean === 'danhsach') {
    return 'SUBJECTS';
  }
  return 'DEFAULT';
}

function parseLmsFilterToken(raw?: string | null): ChatbotLmsFilter {
  const clean = normalizeVietnameseKeyword(raw || '');
  if (
    clean === 'incomplete' ||
    clean === 'chuaxong' ||
    clean === 'chuahoanthanh' ||
    clean === 'thieu' ||
    clean === 'conlai'
  ) {
    return 'INCOMPLETE';
  }
  return 'ALL';
}

function parsePendingLookupActionToken(raw?: string | null): ChatbotPendingLookupAction | null {
  const clean = normalizeVietnameseKeyword(raw || '');
  if (clean === 'profile' || clean === 'sv' || clean === 'hoso') return 'PROFILE';
  if (clean === 'grades' || clean === 'diem') return 'GRADES';
  if (clean === 'exam' || clean === 'lichthi') return 'EXAM';
  if (clean === 'tkb' || clean === 'timetable' || clean === 'lichhoc') return 'TIMETABLE';
  if (clean === 'lms' || clean === 'tiendo') return 'LMS';
  return null;
}

function parsePendingLookupScopeToken(raw?: string | null): ChatbotLookupScope | null {
  const clean = normalizeVietnameseKeyword(raw || '');
  if (clean === 'adm' || clean === 'admin') return 'ADMIN';
  if (clean === 'mon' || clean === 'monitor' || clean === 'loptruong') return 'MONITOR';
  return null;
}

/**
 * Detects whether a raw message contains a personal chatbot API key pattern
 * (used to warn users immediately if they accidentally paste a key in a group chat).
 */
export function containsChatbotApiKey(text: string): boolean {
  if (!text) return false;
  return LEAKED_KEY_REGEX.test(text);
}

/**
 * Parses Telegram callback_data into a canonical ChatbotCommandIntent.
 */
export function parseChatbotCallback(callbackData: string): ChatbotCommandIntent | null {
  const raw = (callbackData || '').trim();
  if (!raw) return null;

  if (raw === CHATBOT_CALLBACK.MENU) return { type: 'MENU' };
  if (raw === CHATBOT_CALLBACK.HELP) return { type: 'HELP' };
  if (raw === CHATBOT_CALLBACK.PROFILE) return { type: 'PROFILE' };
  if (raw === CHATBOT_CALLBACK.UNLINK) return { type: 'UNLINK', confirmed: false };
  if (raw === CHATBOT_CALLBACK.UNLINK_CONFIRM) return { type: 'UNLINK', confirmed: true };
  if (raw === CHATBOT_CALLBACK.GRADES_QLDTTX) return { type: 'GRADES_OVERVIEW', source: 'QLDTTX' };
  if (raw === CHATBOT_CALLBACK.GRADES_SLINK) return { type: 'GRADES_OVERVIEW', source: 'SLINK' };
  if (raw === CHATBOT_CALLBACK.REFRESH_QLDTTX) return { type: 'GRADES_REFRESH', source: 'QLDTTX' };
  if (raw === CHATBOT_CALLBACK.REFRESH_SLINK) return { type: 'GRADES_REFRESH', source: 'SLINK' };
  if (raw === CHATBOT_CALLBACK.REFRESH_EXAM) return { type: 'EXAM_REFRESH' };
  if (raw === CHATBOT_CALLBACK.REFRESH_TKB) return { type: 'TIMETABLE_REFRESH' };
  if (raw === CHATBOT_CALLBACK.LMS_ALL) return { type: 'LMS_PROGRESS', filter: 'ALL' };
  if (raw === CHATBOT_CALLBACK.LMS_INCOMPLETE) return { type: 'LMS_PROGRESS', filter: 'INCOMPLETE' };
  if (raw === CHATBOT_CALLBACK.REFRESH_LMS) return { type: 'LMS_REFRESH' };
  if (raw === CHATBOT_CALLBACK.ROLE_MONITOR_MENU) return { type: 'ROLE_MONITOR_MENU' };
  if (raw === CHATBOT_CALLBACK.ROLE_ADMIN_MENU) return { type: 'ROLE_ADMIN_MENU' };
  if (raw === CHATBOT_CALLBACK.CANCEL_PENDING) return { type: 'CANCEL_PENDING' };

  if (raw.startsWith(CHATBOT_CALLBACK.MONITOR_CLASS_PAGE_PREFIX)) {
    const pageRaw = raw.slice(CHATBOT_CALLBACK.MONITOR_CLASS_PAGE_PREFIX.length);
    const page = Number.parseInt(pageRaw, 10);
    return {
      type: 'MONITOR_CLASS_MEMBERS',
      page: Number.isInteger(page) && page >= 1 ? page : 1,
    };
  }

  if (raw.startsWith(CHATBOT_CALLBACK.MONITOR_PICK_SV_PREFIX)) {
    const rest = raw.slice(CHATBOT_CALLBACK.MONITOR_PICK_SV_PREFIX.length);
    const [maSVRaw, pageRaw] = rest.split(':');
    const targetMaSV = (maSVRaw || '').trim().toUpperCase();
    const returnPage = Number.parseInt(pageRaw || '1', 10);
    if (targetMaSV && MASV_SANITIZE_REGEX.test(targetMaSV)) {
      return {
        type: 'MONITOR_SELECT_STUDENT',
        targetMaSV,
        returnPage: Number.isInteger(returnPage) && returnPage >= 1 ? returnPage : 1,
      };
    }
    return { type: 'MONITOR_CLASS_MEMBERS', page: 1 };
  }

  if (raw.startsWith(CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX)) {
    const rest = raw.slice(CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX.length);
    const [scopeRaw, actionRaw] = rest.split(':');
    const scope = parsePendingLookupScopeToken(scopeRaw);
    const action = parsePendingLookupActionToken(actionRaw);
    if (scope && action) {
      return { type: 'PROMPT_LOOKUP', scope, action };
    }
    return { type: 'MENU' };
  }

  if (raw.startsWith(CHATBOT_CALLBACK.EXAM_PREFIX)) {
    const rest = raw.slice(CHATBOT_CALLBACK.EXAM_PREFIX.length);
    const [viewRaw, srcRaw] = rest.split(':');
    return {
      type: 'EXAM_SCHEDULE',
      view: parseExamViewToken(viewRaw),
      source: parseExamSourceToken(srcRaw),
    };
  }

  if (raw.startsWith(CHATBOT_CALLBACK.TKB_PREFIX)) {
    const viewRaw = raw.slice(CHATBOT_CALLBACK.TKB_PREFIX.length);
    return {
      type: 'TIMETABLE',
      view: parseTimetableViewToken(viewRaw),
    };
  }

  if (raw.startsWith(CHATBOT_CALLBACK.SEM_PREFIX)) {
    const rest = raw.slice(CHATBOT_CALLBACK.SEM_PREFIX.length);
    const [srcRaw, idxRaw] = rest.split(':');
    const source: ChatbotGradeSource = srcRaw?.toUpperCase() === 'SLINK' ? 'SLINK' : 'QLDTTX';
    const semesterIndex = Number.parseInt(idxRaw || '', 10);
    if (Number.isInteger(semesterIndex) && semesterIndex >= 1) {
      return { type: 'GRADES_SEMESTER', source, semesterIndex };
    }
    return { type: 'GRADES_OVERVIEW', source };
  }

  if (raw.startsWith(CHATBOT_CALLBACK.ADMIN_SV_PREFIX)) {
    const targetMaSV = raw.slice(CHATBOT_CALLBACK.ADMIN_SV_PREFIX.length).trim().toUpperCase();
    if (targetMaSV && MASV_SANITIZE_REGEX.test(targetMaSV)) {
      return { type: 'ADMIN_STUDENT_PROFILE', targetMaSV };
    }
    return { type: 'ADMIN_MISSING_MASV', action: 'PROFILE' };
  }

  if (raw.startsWith(CHATBOT_CALLBACK.ADMIN_GRADES_PREFIX)) {
    const rest = raw.slice(CHATBOT_CALLBACK.ADMIN_GRADES_PREFIX.length);
    const [maSVRaw, idxRaw] = rest.split(':');
    const targetMaSV = (maSVRaw || '').trim().toUpperCase();
    if (!targetMaSV || !MASV_SANITIZE_REGEX.test(targetMaSV)) {
      return { type: 'ADMIN_MISSING_MASV', action: 'GRADES' };
    }
    const idx = idxRaw ? Number.parseInt(idxRaw, 10) : undefined;
    return {
      type: 'ADMIN_STUDENT_GRADES',
      targetMaSV,
      semesterIndex: idx && Number.isInteger(idx) && idx >= 1 ? idx : undefined,
    };
  }

  if (raw.startsWith(CHATBOT_CALLBACK.LOOKUP_EXAM_PREFIX)) {
    const rest = raw.slice(CHATBOT_CALLBACK.LOOKUP_EXAM_PREFIX.length);
    const [maSVRaw, viewRaw, srcRaw] = rest.split(':');
    const targetMaSV = (maSVRaw || '').trim().toUpperCase();
    if (!targetMaSV || !MASV_SANITIZE_REGEX.test(targetMaSV)) {
      return { type: 'LOOKUP_MISSING_MASV', action: 'EXAM' };
    }
    return {
      type: 'LOOKUP_STUDENT_EXAM',
      targetMaSV,
      view: parseExamViewToken(viewRaw),
      source: parseExamSourceToken(srcRaw),
    };
  }

  if (raw.startsWith(CHATBOT_CALLBACK.LOOKUP_TKB_PREFIX)) {
    const rest = raw.slice(CHATBOT_CALLBACK.LOOKUP_TKB_PREFIX.length);
    const [maSVRaw, viewRaw] = rest.split(':');
    const targetMaSV = (maSVRaw || '').trim().toUpperCase();
    if (!targetMaSV || !MASV_SANITIZE_REGEX.test(targetMaSV)) {
      return { type: 'LOOKUP_MISSING_MASV', action: 'TIMETABLE' };
    }
    return {
      type: 'LOOKUP_STUDENT_TIMETABLE',
      targetMaSV,
      view: parseTimetableViewToken(viewRaw),
    };
  }

  if (raw.startsWith(CHATBOT_CALLBACK.LOOKUP_LMS_PREFIX)) {
    const rest = raw.slice(CHATBOT_CALLBACK.LOOKUP_LMS_PREFIX.length);
    const [maSVRaw, filterRaw] = rest.split(':');
    const targetMaSV = (maSVRaw || '').trim().toUpperCase();
    if (!targetMaSV || !MASV_SANITIZE_REGEX.test(targetMaSV)) {
      return { type: 'LOOKUP_MISSING_MASV', action: 'LMS' };
    }
    return {
      type: 'LOOKUP_STUDENT_LMS',
      targetMaSV,
      filter: parseLmsFilterToken(filterRaw),
    };
  }

  return null;
}

/**
 * Parses a text message or callback payload into a canonical ChatbotCommandIntent.
 */
export function parseChatbotInput(params: {
  messageType: 'TEXT' | 'CALLBACK' | 'UNSUPPORTED';
  text?: string | null;
  callbackData?: string | null;
}): ChatbotCommandIntent {
  if (params.messageType === 'CALLBACK' && params.callbackData) {
    const parsedCallback = parseChatbotCallback(params.callbackData);
    if (parsedCallback) return parsedCallback;
  }

  if (params.messageType === 'UNSUPPORTED') {
    return { type: 'UNSUPPORTED_ATTACHMENT' };
  }

  const rawText = (params.text || '').trim();
  if (!rawText) {
    return { type: 'MENU' };
  }

  // Direct paste of API key (e.g. ptit_cb_...)
  if (rawText.startsWith(CHATBOT_API_KEY_PREFIX) && !/\s/.test(rawText)) {
    return { type: 'LINK', apiKey: rawText };
  }

  const parts = rawText.split(/\s+/);
  const firstToken = stripBotMention(parts[0]).toLowerCase();
  const normalizedFull = normalizeVietnameseKeyword(rawText);

  // 1. Start / Menu
  if (
    firstToken === '/start' ||
    firstToken === '/menu' ||
    normalizedFull === 'menu' ||
    normalizedFull === 'menu chinh' ||
    normalizedFull === 'bat dau' ||
    normalizedFull === '0'
  ) {
    if (firstToken === '/start' && parts[1] && parts[1].startsWith(CHATBOT_API_KEY_PREFIX)) {
      return { type: 'LINK', apiKey: parts[1].trim() };
    }
    return { type: 'MENU' };
  }

  // 2. Help
  if (
    firstToken === '/help' ||
    normalizedFull === 'help' ||
    normalizedFull === 'tro giup' ||
    normalizedFull === 'huong dan'
  ) {
    return { type: 'HELP' };
  }

  // 2b. Role Sub-Menus, Class Member Picker, Prompt Lookup & Cancel shortcuts (Telegram & Zalo parity)
  if (
    firstToken === '/menu_loptruong' ||
    firstToken === '/loptruong' ||
    normalizedFull === 'menu lop truong'
  ) {
    return { type: 'ROLE_MONITOR_MENU' };
  }

  if (
    firstToken === '/menu_admin' ||
    firstToken === '/quantri' ||
    normalizedFull === 'menu admin' ||
    normalizedFull === 'menu quan tri' ||
    normalizedFull === 'menu quan tri vien'
  ) {
    return { type: 'ROLE_ADMIN_MENU' };
  }

  if (
    firstToken === '/lop_sv' ||
    firstToken === '/dssv' ||
    normalizedFull === 'chon sinh vien' ||
    normalizedFull === 'chon sinh vien trong lop' ||
    normalizedFull === 'danh sach lop'
  ) {
    const pageArg = firstToken.startsWith('/') ? Number.parseInt(parts[1] || '1', 10) : 1;
    return {
      type: 'MONITOR_CLASS_MEMBERS',
      page: Number.isInteger(pageArg) && pageArg >= 1 ? pageArg : 1,
    };
  }

  if (firstToken === '/chon_sv') {
    const target = (parts[1] || '').trim().toUpperCase();
    const returnPage = Number.parseInt(parts[2] || '1', 10);
    if (target && MASV_SANITIZE_REGEX.test(target)) {
      return {
        type: 'MONITOR_SELECT_STUDENT',
        targetMaSV: target,
        returnPage: Number.isInteger(returnPage) && returnPage >= 1 ? returnPage : 1,
      };
    }
    return { type: 'MONITOR_CLASS_MEMBERS', page: 1 };
  }

  if (firstToken === '/tim_sv') {
    return { type: 'PROMPT_LOOKUP', scope: 'ADMIN', action: 'PROFILE' };
  }
  if (firstToken === '/tim_diem') {
    return { type: 'PROMPT_LOOKUP', scope: 'ADMIN', action: 'GRADES' };
  }
  if (firstToken === '/tim_lichthi') {
    const scope = parsePendingLookupScopeToken(parts[1]) ?? 'MONITOR';
    return { type: 'PROMPT_LOOKUP', scope, action: 'EXAM' };
  }
  if (firstToken === '/tim_tkb') {
    const scope = parsePendingLookupScopeToken(parts[1]) ?? 'MONITOR';
    return { type: 'PROMPT_LOOKUP', scope, action: 'TIMETABLE' };
  }
  if (firstToken === '/tim_lms') {
    const scope = parsePendingLookupScopeToken(parts[1]) ?? 'MONITOR';
    return { type: 'PROMPT_LOOKUP', scope, action: 'LMS' };
  }

  if (
    firstToken === '/huy' ||
    firstToken === '/cancel' ||
    normalizedFull === 'huy' ||
    normalizedFull === 'huy tra cuu' ||
    normalizedFull === 'cancel'
  ) {
    return { type: 'CANCEL_PENDING' };
  }

  // 3. Link API key
  if (firstToken === '/link' || firstToken === 'link' || firstToken === '/ketnoi') {
    const apiKey = (parts[1] || '').trim();
    if (!apiKey) return { type: 'LINK_MISSING_KEY' };
    return { type: 'LINK', apiKey };
  }

  // 4. Unlink
  if (
    firstToken === '/unlink' ||
    firstToken === '/huylienket' ||
    normalizedFull === 'huy lien ket' ||
    normalizedFull === 'ngat ket noi'
  ) {
    const confirmArg = normalizeVietnameseKeyword(parts[1] || '');
    const confirmed = confirmArg === 'confirm' || confirmArg === 'xacnhan' || confirmArg === 'yes';
    return { type: 'UNLINK', confirmed };
  }

  // 5. Personal Profile
  if (
    firstToken === '/info' ||
    firstToken === '/profile' ||
    firstToken === '/me' ||
    normalizedFull === '1' ||
    normalizedFull === 'thong tin' ||
    normalizedFull === 'thong tin ca nhan' ||
    normalizedFull === 'ho so' ||
    normalizedFull === 'xem thong tin'
  ) {
    return { type: 'PROFILE' };
  }

  // 6. Live Refresh shortcuts (Grades / Exam / Timetable / LMS)
  if (
    firstToken === '/capnhat_lichthi' ||
    firstToken === '/refresh_lichthi' ||
    normalizedFull === 'cap nhat lich thi' ||
    normalizedFull === 'lam moi lich thi'
  ) {
    return { type: 'EXAM_REFRESH' };
  }

  if (
    firstToken === '/capnhat_tkb' ||
    firstToken === '/refresh_tkb' ||
    normalizedFull === 'cap nhat tkb' ||
    normalizedFull === 'cap nhat lich hoc' ||
    normalizedFull === 'lam moi tkb' ||
    normalizedFull === 'lam moi lich hoc'
  ) {
    return { type: 'TIMETABLE_REFRESH' };
  }

  if (
    firstToken === '/capnhat_lms' ||
    firstToken === '/refresh_lms' ||
    normalizedFull === 'cap nhat lms' ||
    normalizedFull === 'cap nhat tien do lms' ||
    normalizedFull === 'lam moi lms'
  ) {
    return { type: 'LMS_REFRESH' };
  }

  if (
    firstToken === '/refresh' ||
    firstToken === '/capnhat' ||
    normalizedFull === 'cap nhat diem' ||
    normalizedFull === 'cap nhat tu cong truong' ||
    normalizedFull === 'lam moi diem'
  ) {
    const arg = normalizeVietnameseKeyword(parts[1] || '');
    if (arg === 'lichthi' || arg === 'exam' || arg === 'thi') return { type: 'EXAM_REFRESH' };
    if (arg === 'tkb' || arg === 'lichhoc' || arg === 'timetable') return { type: 'TIMETABLE_REFRESH' };
    if (arg === 'lms' || arg === 'tiendo') return { type: 'LMS_REFRESH' };
    const source: ChatbotGradeSource = arg === 'slink' ? 'SLINK' : 'QLDTTX';
    return { type: 'GRADES_REFRESH', source };
  }

  // 7. S-Link Grades shortcut
  if (
    firstToken === '/diem_slink' ||
    firstToken === '/slink' ||
    normalizedFull === 'diem slink' ||
    normalizedFull === 'xem diem slink'
  ) {
    const idxToken = parts[firstToken.startsWith('/') ? 1 : parts.length - 1];
    const idx = idxToken && /^\d+$/.test(idxToken) ? Number.parseInt(idxToken, 10) : null;
    if (idx && idx >= 1) {
      return { type: 'GRADES_SEMESTER', source: 'SLINK', semesterIndex: idx };
    }
    return { type: 'GRADES_OVERVIEW', source: 'SLINK' };
  }

  // 8. QLDTTX Grades (and optional semester index / source)
  if (
    firstToken === '/diem' ||
    firstToken === '/diem_qldttx' ||
    firstToken === '/qldttx' ||
    firstToken === '/grades' ||
    normalizedFull === '2' ||
    normalizedFull === 'diem' ||
    normalizedFull === 'xem diem' ||
    normalizedFull === 'bang diem'
  ) {
    const secondArg = (parts[1] || '').trim();
    if (firstToken.startsWith('/') && secondArg) {
      if (secondArg.toLowerCase() === 'slink') {
        const thirdIdx = parts[2] ? Number.parseInt(parts[2], 10) : NaN;
        if (Number.isInteger(thirdIdx) && thirdIdx >= 1) {
          return { type: 'GRADES_SEMESTER', source: 'SLINK', semesterIndex: thirdIdx };
        }
        return { type: 'GRADES_OVERVIEW', source: 'SLINK' };
      }

      if (/^hk?\d+$/i.test(secondArg) || /^\d+$/.test(secondArg)) {
        const idx = Number.parseInt(secondArg.replace(/^hk?/i, ''), 10);
        if (Number.isInteger(idx) && idx >= 1) {
          return { type: 'GRADES_SEMESTER', source: 'QLDTTX', semesterIndex: idx };
        }
      }
    }
    return { type: 'GRADES_OVERVIEW', source: 'QLDTTX' };
  }

  // Shortcut: "hk1", "hk 2" for quick semester detail on Zalo Bot
  const hkMatch = normalizedFull.match(/^hk\s*(\d+)$/);
  if (hkMatch) {
    const idx = Number.parseInt(hkMatch[1], 10);
    if (Number.isInteger(idx) && idx >= 1) {
      return { type: 'GRADES_SEMESTER', source: 'QLDTTX', semesterIndex: idx };
    }
  }

  // 9. Exam Schedule (Nearest & Current Full)
  if (
    firstToken === '/lichthihientai' ||
    normalizedFull === 'lich thi hien tai' ||
    normalizedFull === 'toan bo lich thi' ||
    normalizedFull === 'xem toan bo lich thi'
  ) {
    const source = firstToken.startsWith('/') ? parseExamSourceToken(parts[1]) : 'AUTO';
    return { type: 'EXAM_SCHEDULE', view: 'ALL', source };
  }

  if (firstToken === '/lichthi_qldttx') {
    const view = parseExamViewToken(parts[1]);
    return { type: 'EXAM_SCHEDULE', view, source: 'QLDTTX' };
  }

  if (firstToken === '/lichthi_hethong') {
    const view = parseExamViewToken(parts[1]);
    return { type: 'EXAM_SCHEDULE', view, source: 'SYSTEM' };
  }

  if (
    firstToken === '/lichthi' ||
    firstToken === '/lichthigan' ||
    firstToken === '/exam' ||
    firstToken === '/thi' ||
    normalizedFull === '3' ||
    normalizedFull === 'lich thi' ||
    normalizedFull === 'xem lich thi' ||
    normalizedFull === 'lich thi sap toi' ||
    normalizedFull === 'lich thi gan nhat' ||
    normalizedFull === 'lich thi sap toi gan nhat'
  ) {
    let view: ChatbotExamView = 'NEAREST';
    let source: ChatbotExamSource = 'AUTO';
    if (firstToken.startsWith('/')) {
      for (const arg of parts.slice(1)) {
        const norm = normalizeVietnameseKeyword(arg);
        if (norm === 'all' || norm === 'tatca' || norm === 'hientai' || norm === 'full') {
          view = 'ALL';
        } else if (norm === 'qldttx' || norm === 'qldt' || norm === 'canhan') {
          source = 'QLDTTX';
        } else if (norm === 'system' || norm === 'hethong' || norm === 'dotthi' || norm === 'batch') {
          source = 'SYSTEM';
        }
      }
    }
    return { type: 'EXAM_SCHEDULE', view, source };
  }

  // 10. Timetable & Class Schedule
  if (
    normalizedFull === 'lich hoc hom nay' ||
    normalizedFull === 'tkb hom nay' ||
    normalizedFull === 'thoi khoa bieu hom nay'
  ) {
    return { type: 'TIMETABLE', view: 'TODAY' };
  }

  if (
    normalizedFull === 'lich hoc tuan nay' ||
    normalizedFull === 'tkb tuan nay' ||
    normalizedFull === 'thoi khoa bieu tuan nay'
  ) {
    return { type: 'TIMETABLE', view: 'WEEK' };
  }

  if (
    normalizedFull === 'lich hoc tuan sau' ||
    normalizedFull === 'tkb tuan sau' ||
    normalizedFull === 'thoi khoa bieu tuan sau'
  ) {
    return { type: 'TIMETABLE', view: 'NEXT_WEEK' };
  }

  if (
    normalizedFull === 'danh sach mon' ||
    normalizedFull === 'danh sach mon hoc' ||
    normalizedFull === 'danh sach mon hoc ky'
  ) {
    return { type: 'TIMETABLE', view: 'SUBJECTS' };
  }

  if (
    firstToken === '/tkb' ||
    firstToken === '/lichhoc' ||
    firstToken === '/timetable' ||
    normalizedFull === '4' ||
    normalizedFull === 'tkb' ||
    normalizedFull === 'thoi khoa bieu' ||
    normalizedFull === 'lich hoc' ||
    normalizedFull === 'xem tkb' ||
    normalizedFull === 'xem lich hoc'
  ) {
    const viewArg = firstToken.startsWith('/') ? parts.slice(1).join('') : '';
    return { type: 'TIMETABLE', view: parseTimetableViewToken(viewArg) };
  }

  // 11. LMS Learning Progress
  if (
    normalizedFull === 'lms chua xong' ||
    normalizedFull === 'lms chua hoan thanh' ||
    normalizedFull === 'mon chua hoan thanh' ||
    normalizedFull === 'tien do lms chua xong'
  ) {
    return { type: 'LMS_PROGRESS', filter: 'INCOMPLETE' };
  }

  if (
    firstToken === '/lms' ||
    firstToken === '/tiendo' ||
    normalizedFull === '5' ||
    normalizedFull === 'lms' ||
    normalizedFull === 'tien do lms' ||
    normalizedFull === 'tien do hoc tap' ||
    normalizedFull === 'tien do hoc tap lms' ||
    normalizedFull === 'xem lms'
  ) {
    const filterArg = firstToken.startsWith('/') ? parts.slice(1).join('') : '';
    return { type: 'LMS_PROGRESS', filter: parseLmsFilterToken(filterArg) };
  }

  // 12. Admin Lookup Student Profile: /sv <maSV>
  if (firstToken === '/sv' || firstToken === '/infosv' || firstToken === '/profilesv') {
    const target = (parts[1] || '').trim().toUpperCase();
    if (!target || !MASV_SANITIZE_REGEX.test(target)) {
      return { type: 'ADMIN_MISSING_MASV', action: 'PROFILE' };
    }
    return { type: 'ADMIN_STUDENT_PROFILE', targetMaSV: target };
  }

  // 13. Admin Lookup Student Grades: /diemsv <maSV> [semesterIndex]
  if (firstToken === '/diemsv' || firstToken === '/gradessv') {
    const target = (parts[1] || '').trim().toUpperCase();
    if (!target || !MASV_SANITIZE_REGEX.test(target)) {
      return { type: 'ADMIN_MISSING_MASV', action: 'GRADES' };
    }
    const semArg = (parts[2] || '').trim();
    const semIdx =
      semArg && /^(?:hk?)?\d+$/i.test(semArg)
        ? Number.parseInt(semArg.replace(/^hk?/i, ''), 10)
        : undefined;
    return {
      type: 'ADMIN_STUDENT_GRADES',
      targetMaSV: target,
      semesterIndex: semIdx && semIdx >= 1 ? semIdx : undefined,
    };
  }

  // 14. Admin & Class Monitor Academic Lookup: /lichthisv, /tkbsv, /lmssv
  if (firstToken === '/lichthisv' || firstToken === '/examsv') {
    const target = (parts[1] || '').trim().toUpperCase();
    if (!target || !MASV_SANITIZE_REGEX.test(target)) {
      return { type: 'LOOKUP_MISSING_MASV', action: 'EXAM' };
    }
    let view: ChatbotExamView = 'NEAREST';
    let source: ChatbotExamSource = 'AUTO';
    for (const arg of parts.slice(2)) {
      const norm = normalizeVietnameseKeyword(arg);
      if (norm === 'all' || norm === 'tatca' || norm === 'hientai' || norm === 'full') {
        view = 'ALL';
      } else if (norm === 'qldttx' || norm === 'qldt' || norm === 'canhan') {
        source = 'QLDTTX';
      } else if (norm === 'system' || norm === 'hethong' || norm === 'dotthi' || norm === 'batch') {
        source = 'SYSTEM';
      }
    }
    return { type: 'LOOKUP_STUDENT_EXAM', targetMaSV: target, view, source };
  }

  if (firstToken === '/tkbsv' || firstToken === '/lichhocsv') {
    const target = (parts[1] || '').trim().toUpperCase();
    if (!target || !MASV_SANITIZE_REGEX.test(target)) {
      return { type: 'LOOKUP_MISSING_MASV', action: 'TIMETABLE' };
    }
    const viewArg = parts.slice(2).join('');
    return {
      type: 'LOOKUP_STUDENT_TIMETABLE',
      targetMaSV: target,
      view: parseTimetableViewToken(viewArg),
    };
  }

  if (firstToken === '/lmssv' || firstToken === '/tiendosv') {
    const target = (parts[1] || '').trim().toUpperCase();
    if (!target || !MASV_SANITIZE_REGEX.test(target)) {
      return { type: 'LOOKUP_MISSING_MASV', action: 'LMS' };
    }
    const filterArg = parts.slice(2).join('');
    return {
      type: 'LOOKUP_STUDENT_LMS',
      targetMaSV: target,
      filter: parseLmsFilterToken(filterArg),
    };
  }

  return { type: 'UNKNOWN', rawText };
}
