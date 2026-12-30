import test from 'node:test';
import assert from 'node:assert/strict';
import {
  containsChatbotApiKey,
  parseChatbotCallback,
  parseChatbotInput,
} from '../../src/features/chatbot/server/commandParser';
import { splitMessageText } from '../../src/features/chatbot/server/messageChunker';
import { CHATBOT_CALLBACK } from '../../src/features/chatbot/server/constants';

test('commandParser: parses standard slash commands, Vietnamese keywords, and quick numbers', () => {
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/start' }), { type: 'MENU' });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/menu@PTIT_Bot' }), { type: 'MENU' });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '0' }), { type: 'MENU' });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: 'Trợ giúp' }), { type: 'HELP' });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/info' }), { type: 'PROFILE' });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '1' }), { type: 'PROFILE' });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: 'Thông tin cá nhân' }), { type: 'PROFILE' });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/diem' }), {
    type: 'GRADES_OVERVIEW',
    source: 'QLDTTX',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '2' }), {
    type: 'GRADES_OVERVIEW',
    source: 'QLDTTX',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/diem 2' }), {
    type: 'GRADES_SEMESTER',
    source: 'QLDTTX',
    semesterIndex: 2,
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: 'HK 3' }), {
    type: 'GRADES_SEMESTER',
    source: 'QLDTTX',
    semesterIndex: 3,
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/diem_slink' }), {
    type: 'GRADES_OVERVIEW',
    source: 'SLINK',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/diem_slink 1' }), {
    type: 'GRADES_SEMESTER',
    source: 'SLINK',
    semesterIndex: 1,
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/refresh' }), {
    type: 'GRADES_REFRESH',
    source: 'QLDTTX',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/refresh slink' }), {
    type: 'GRADES_REFRESH',
    source: 'SLINK',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/unlink' }), {
    type: 'UNLINK',
    confirmed: false,
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/unlink confirm' }), {
    type: 'UNLINK',
    confirmed: true,
  });
});

test('commandParser: parses API key linking, deep link /start <key>, and leaked key detection', () => {
  const sampleKey = 'ptit_cb_0123456789abcdef0123456789abcdef';
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: `/link ${sampleKey}` }), {
    type: 'LINK',
    apiKey: sampleKey,
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: sampleKey }), {
    type: 'LINK',
    apiKey: sampleKey,
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: `/start ${sampleKey}` }), {
    type: 'LINK',
    apiKey: sampleKey,
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/link' }), {
    type: 'LINK_MISSING_KEY',
  });
  assert.equal(containsChatbotApiKey(`hello ${sampleKey} world`), true);
  assert.equal(containsChatbotApiKey('hello world'), false);
});

test('commandParser: parses Admin lookup commands and Telegram callbacks', () => {
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/sv b25dtcn001' }), {
    type: 'ADMIN_STUDENT_PROFILE',
    targetMaSV: 'B25DTCN001',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/diemsv b25dtcn001' }), {
    type: 'ADMIN_STUDENT_GRADES',
    targetMaSV: 'B25DTCN001',
    semesterIndex: undefined,
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/diemsv b25dtcn001 2' }), {
    type: 'ADMIN_STUDENT_GRADES',
    targetMaSV: 'B25DTCN001',
    semesterIndex: 2,
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/sv' }), {
    type: 'ADMIN_MISSING_MASV',
    action: 'PROFILE',
  });

  assert.deepEqual(parseChatbotCallback(CHATBOT_CALLBACK.PROFILE), { type: 'PROFILE' });
  assert.deepEqual(parseChatbotCallback(`${CHATBOT_CALLBACK.SEM_PREFIX}slink:2`), {
    type: 'GRADES_SEMESTER',
    source: 'SLINK',
    semesterIndex: 2,
  });
  assert.deepEqual(parseChatbotCallback(`${CHATBOT_CALLBACK.ADMIN_GRADES_PREFIX}B25DTCN001:1`), {
    type: 'ADMIN_STUDENT_GRADES',
    targetMaSV: 'B25DTCN001',
    semesterIndex: 1,
  });
});

test('commandParser: handles unsupported attachments and unknown text gracefully', () => {
  assert.deepEqual(parseChatbotInput({ messageType: 'UNSUPPORTED', text: '' }), {
    type: 'UNSUPPORTED_ATTACHMENT',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: 'thời tiết hôm nay thế nào?' }), {
    type: 'UNKNOWN',
    rawText: 'thời tiết hôm nay thế nào?',
  });
});

test('messageChunker: splits long text under Telegram (3800) and Zalo (1800) caps with part numbers', () => {
  const shortChunks = splitMessageText('Xin chào sinh viên PTIT', 'ZALO');
  assert.deepEqual(shortChunks, ['Xin chào sinh viên PTIT']);

  const longLines = Array.from({ length: 80 }, (_, i) => `Môn ${i + 1}: Cấu trúc dữ liệu và giải thuật - Điểm 9.0 (A+)`).join('\n');
  const zaloChunks = splitMessageText(longLines, 'ZALO');
  assert.ok(zaloChunks.length >= 2);
  for (let i = 0; i < zaloChunks.length; i++) {
    assert.ok(zaloChunks[i].length <= 1800, `Chunk ${i} exceeded Zalo 1800 limit`);
    assert.ok(zaloChunks[i].startsWith(`(Phần ${i + 1}/${zaloChunks.length})\n`));
  }

  const tgChunks = splitMessageText(longLines, 'TELEGRAM');
  assert.ok(tgChunks.length >= 2);
  for (const chunk of tgChunks) {
    assert.ok(chunk.length <= 3800);
  }
});

test('commandParser: parses Exam Schedule, Timetable, LMS, live refreshes, and Admin/Monitor academic lookups', () => {
  // Exam Schedule triggers & callbacks
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/lichthi' }), {
    type: 'EXAM_SCHEDULE',
    view: 'NEAREST',
    source: 'AUTO',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '3' }), {
    type: 'EXAM_SCHEDULE',
    view: 'NEAREST',
    source: 'AUTO',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: 'Lịch thi sắp tới gần nhất' }), {
    type: 'EXAM_SCHEDULE',
    view: 'NEAREST',
    source: 'AUTO',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/lichthihientai' }), {
    type: 'EXAM_SCHEDULE',
    view: 'ALL',
    source: 'AUTO',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/lichthi all hethong' }), {
    type: 'EXAM_SCHEDULE',
    view: 'ALL',
    source: 'SYSTEM',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/capnhat_lichthi' }), {
    type: 'EXAM_REFRESH',
  });
  assert.deepEqual(parseChatbotCallback(`${CHATBOT_CALLBACK.EXAM_PREFIX}all:qldttx`), {
    type: 'EXAM_SCHEDULE',
    view: 'ALL',
    source: 'QLDTTX',
  });

  // Timetable triggers & callbacks
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/tkb' }), {
    type: 'TIMETABLE',
    view: 'DEFAULT',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '4' }), {
    type: 'TIMETABLE',
    view: 'DEFAULT',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: 'Lịch học hôm nay' }), {
    type: 'TIMETABLE',
    view: 'TODAY',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/tkb tuannay' }), {
    type: 'TIMETABLE',
    view: 'WEEK',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/tkb tuansau' }), {
    type: 'TIMETABLE',
    view: 'NEXT_WEEK',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/tkb mon' }), {
    type: 'TIMETABLE',
    view: 'SUBJECTS',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/capnhat_tkb' }), {
    type: 'TIMETABLE_REFRESH',
  });
  assert.deepEqual(parseChatbotCallback(CHATBOT_CALLBACK.TKB_WEEK), {
    type: 'TIMETABLE',
    view: 'WEEK',
  });

  // LMS Progress triggers & callbacks
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/lms' }), {
    type: 'LMS_PROGRESS',
    filter: 'ALL',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '5' }), {
    type: 'LMS_PROGRESS',
    filter: 'ALL',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/lms chuaxong' }), {
    type: 'LMS_PROGRESS',
    filter: 'INCOMPLETE',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: 'Môn chưa hoàn thành' }), {
    type: 'LMS_PROGRESS',
    filter: 'INCOMPLETE',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/refresh lms' }), {
    type: 'LMS_REFRESH',
  });
  assert.deepEqual(parseChatbotCallback(CHATBOT_CALLBACK.LMS_INCOMPLETE), {
    type: 'LMS_PROGRESS',
    filter: 'INCOMPLETE',
  });

  // Admin & Class Monitor academic lookup triggers & callbacks
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/lichthisv b25dtcn002 all hethong' }), {
    type: 'LOOKUP_STUDENT_EXAM',
    targetMaSV: 'B25DTCN002',
    view: 'ALL',
    source: 'SYSTEM',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/tkbsv b25dtcn002 tuannay' }), {
    type: 'LOOKUP_STUDENT_TIMETABLE',
    targetMaSV: 'B25DTCN002',
    view: 'WEEK',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/lmssv b25dtcn002 chuaxong' }), {
    type: 'LOOKUP_STUDENT_LMS',
    targetMaSV: 'B25DTCN002',
    filter: 'INCOMPLETE',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/lmssv' }), {
    type: 'LOOKUP_MISSING_MASV',
    action: 'LMS',
  });
  assert.deepEqual(
    parseChatbotCallback(`${CHATBOT_CALLBACK.LOOKUP_EXAM_PREFIX}B25DTCN002:all:qldttx`),
    {
      type: 'LOOKUP_STUDENT_EXAM',
      targetMaSV: 'B25DTCN002',
      view: 'ALL',
      source: 'QLDTTX',
    }
  );
});

test('commandParser: parses 017 role sub-menus, class member picker, prompt lookup, and cancel callbacks & text aliases', () => {
  // Callbacks
  assert.deepEqual(parseChatbotCallback(CHATBOT_CALLBACK.ROLE_MONITOR_MENU), {
    type: 'ROLE_MONITOR_MENU',
  });
  assert.deepEqual(parseChatbotCallback(CHATBOT_CALLBACK.ROLE_ADMIN_MENU), {
    type: 'ROLE_ADMIN_MENU',
  });
  assert.deepEqual(parseChatbotCallback(`${CHATBOT_CALLBACK.MONITOR_CLASS_PAGE_PREFIX}3`), {
    type: 'MONITOR_CLASS_MEMBERS',
    page: 3,
  });
  assert.deepEqual(parseChatbotCallback(`${CHATBOT_CALLBACK.MONITOR_PICK_SV_PREFIX}B25DTCN001:2`), {
    type: 'MONITOR_SELECT_STUDENT',
    targetMaSV: 'B25DTCN001',
    returnPage: 2,
  });
  assert.deepEqual(parseChatbotCallback(`${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}adm:profile`), {
    type: 'PROMPT_LOOKUP',
    scope: 'ADMIN',
    action: 'PROFILE',
  });
  assert.deepEqual(parseChatbotCallback(`${CHATBOT_CALLBACK.PROMPT_LOOKUP_PREFIX}mon:lms`), {
    type: 'PROMPT_LOOKUP',
    scope: 'MONITOR',
    action: 'LMS',
  });
  assert.deepEqual(parseChatbotCallback(CHATBOT_CALLBACK.CANCEL_PENDING), {
    type: 'CANCEL_PENDING',
  });

  // Text aliases (Telegram & Zalo parity)
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/menu_loptruong' }), {
    type: 'ROLE_MONITOR_MENU',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: 'Menu Quản trị viên' }), {
    type: 'ROLE_ADMIN_MENU',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/lop_sv 2' }), {
    type: 'MONITOR_CLASS_MEMBERS',
    page: 2,
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/chon_sv b25dtcn001' }), {
    type: 'MONITOR_SELECT_STUDENT',
    targetMaSV: 'B25DTCN001',
    returnPage: 1,
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/tim_sv' }), {
    type: 'PROMPT_LOOKUP',
    scope: 'ADMIN',
    action: 'PROFILE',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/tim_diem' }), {
    type: 'PROMPT_LOOKUP',
    scope: 'ADMIN',
    action: 'GRADES',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/tim_lichthi admin' }), {
    type: 'PROMPT_LOOKUP',
    scope: 'ADMIN',
    action: 'EXAM',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/tim_lms' }), {
    type: 'PROMPT_LOOKUP',
    scope: 'MONITOR',
    action: 'LMS',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: '/huy' }), {
    type: 'CANCEL_PENDING',
  });
  assert.deepEqual(parseChatbotInput({ messageType: 'TEXT', text: 'Hủy' }), {
    type: 'CANCEL_PENDING',
  });
});
