import { CHATBOT_API_KEY_PREFIX, CHATBOT_CALLBACK } from './constants';
import type { ChatbotCommandIntent, ChatbotGradeSource } from './types';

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
    // Support Telegram deep link: /start <apiKey>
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

  // 6. Live Refresh Grades
  if (
    firstToken === '/refresh' ||
    firstToken === '/capnhat' ||
    normalizedFull === 'cap nhat diem' ||
    normalizedFull === 'cap nhat tu cong truong' ||
    normalizedFull === 'lam moi diem'
  ) {
    const srcArg = (parts[1] || '').toLowerCase();
    const source: ChatbotGradeSource = srcArg === 'slink' ? 'SLINK' : 'QLDTTX';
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

  // 9. Admin Lookup Student Profile: /sv <maSV>
  if (firstToken === '/sv' || firstToken === '/infosv' || firstToken === '/profilesv') {
    const target = (parts[1] || '').trim().toUpperCase();
    if (!target || !MASV_SANITIZE_REGEX.test(target)) {
      return { type: 'ADMIN_MISSING_MASV', action: 'PROFILE' };
    }
    return { type: 'ADMIN_STUDENT_PROFILE', targetMaSV: target };
  }

  // 10. Admin Lookup Student Grades: /diemsv <maSV> [semesterIndex]
  if (firstToken === '/diemsv' || firstToken === '/gradessv') {
    const target = (parts[1] || '').trim().toUpperCase();
    if (!target || !MASV_SANITIZE_REGEX.test(target)) {
      return { type: 'ADMIN_MISSING_MASV', action: 'GRADES' };
    }
    const semArg = (parts[2] || '').trim();
    const semIdx = semArg && /^(?:hk?)?\d+$/i.test(semArg)
      ? Number.parseInt(semArg.replace(/^hk?/i, ''), 10)
      : undefined;
    return {
      type: 'ADMIN_STUDENT_GRADES',
      targetMaSV: target,
      semesterIndex: semIdx && semIdx >= 1 ? semIdx : undefined,
    };
  }

  return { type: 'UNKNOWN', rawText };
}
