import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTelegramInlineKeyboard,
  parseTelegramWebhookUpdate,
  verifyTelegramWebhookSecret,
} from '../../src/features/chatbot/server/telegramAdapter';
import {
  formatZaloReplyText,
  parseZaloWebhookPayload,
  verifyZaloWebhookSecret,
} from '../../src/features/chatbot/server/zaloAdapter';
import { CHATBOT_CALLBACK } from '../../src/features/chatbot/server/constants';

test('telegramAdapter: constant-time secret verification and update parsing (private, group, callback, attachment)', () => {
  assert.equal(verifyTelegramWebhookSecret('my-secret-1234', 'my-secret-1234'), true);
  assert.equal(verifyTelegramWebhookSecret('wrong-secret', 'my-secret-1234'), false);
  assert.equal(verifyTelegramWebhookSecret(null, 'my-secret-1234'), false);

  const privateMsg = parseTelegramWebhookUpdate({
    update_id: 1,
    message: {
      message_id: 10,
      date: 1735550000,
      text: '/info',
      from: { id: 111, is_bot: false, first_name: 'An', username: 'an_ptit' },
      chat: { id: 111, type: 'private' },
    },
  });
  assert.ok(privateMsg);
  assert.equal(privateMsg.platform, 'TELEGRAM');
  assert.equal(privateMsg.isPrivateChat, true);
  assert.equal(privateMsg.externalDisplayName, '@an_ptit');
  assert.equal(privateMsg.text, '/info');

  const groupMsg = parseTelegramWebhookUpdate({
    update_id: 2,
    message: {
      message_id: 11,
      text: '/diem',
      from: { id: 222, is_bot: false, first_name: 'Bình' },
      chat: { id: -100999, type: 'supergroup' },
    },
  });
  assert.ok(groupMsg);
  assert.equal(groupMsg.isPrivateChat, false);

  const callbackEvent = parseTelegramWebhookUpdate({
    update_id: 3,
    callback_query: {
      id: 'cq-99',
      data: CHATBOT_CALLBACK.GRADES_QLDTTX,
      from: { id: 111, first_name: 'An' },
      message: { message_id: 12, chat: { id: 111, type: 'private' } },
    },
  });
  assert.ok(callbackEvent);
  assert.equal(callbackEvent.messageType, 'CALLBACK');
  assert.equal(callbackEvent.callbackData, CHATBOT_CALLBACK.GRADES_QLDTTX);
  assert.equal(callbackEvent.callbackQueryId, 'cq-99');

  const stickerEvent = parseTelegramWebhookUpdate({
    update_id: 4,
    message: {
      message_id: 13,
      sticker: { file_id: 'abc' },
      from: { id: 111, is_bot: false, first_name: 'An' },
      chat: { id: 111, type: 'private' },
    },
  });
  assert.ok(stickerEvent);
  assert.equal(stickerEvent.messageType, 'UNSUPPORTED');

  const keyboard = buildTelegramInlineKeyboard([
    [{ label: 'Xem điểm', callbackData: CHATBOT_CALLBACK.GRADES_QLDTTX, commandHint: '/diem' }],
  ]);
  assert.deepEqual(keyboard, {
    inline_keyboard: [[{ text: 'Xem điểm', callback_data: CHATBOT_CALLBACK.GRADES_QLDTTX }]],
  });
});

test('zaloAdapter: constant-time secret verification, payload normalization (PRIVATE & GROUP), and plain-text menu formatting', () => {
  assert.equal(verifyZaloWebhookSecret('zalo-secret-9999', 'zalo-secret-9999'), true);
  assert.equal(verifyZaloWebhookSecret('bad', 'zalo-secret-9999'), false);

  const privateZalo = parseZaloWebhookPayload({
    event_name: 'message.text.received',
    message: {
      message_id: 'zm-1',
      date: 1735550000000,
      text: '/diem',
      chat: { id: 'zchat-1', chat_type: 'PRIVATE' },
      from: { id: 'zuser-1', display_name: 'Nguyễn Văn A', is_bot: false },
    },
  });
  assert.ok(privateZalo);
  assert.equal(privateZalo.platform, 'ZALO');
  assert.equal(privateZalo.isPrivateChat, true);
  assert.equal(privateZalo.externalUserId, 'zuser-1');
  assert.equal(privateZalo.externalDisplayName, 'Nguyễn Văn A');
  assert.equal(privateZalo.text, '/diem');

  const groupZalo = parseZaloWebhookPayload({
    result: {
      event_name: 'message.text.received',
      message: {
        text: '/info',
        chat: { id: 'zgrp-1', chat_type: 'GROUP' },
        from: { id: 'zuser-2', display_name: 'Lê B' },
      },
    },
  });
  assert.ok(groupZalo);
  assert.equal(groupZalo.isPrivateChat, false);

  const imageZalo = parseZaloWebhookPayload({
    event_name: 'message.image.received',
    message: {
      chat: { id: 'zchat-1', chat_type: 'PRIVATE' },
      from: { id: 'zuser-1', display_name: 'Nguyễn Văn A' },
    },
  });
  assert.ok(imageZalo);
  assert.equal(imageZalo.messageType, 'UNSUPPORTED');

  const formatted = formatZaloReplyText({
    text: '<b>Xin chào</b> <code>B25DTCN001</code>',
    buttons: [
      [
        { label: 'Thông tin cá nhân', callbackData: CHATBOT_CALLBACK.PROFILE, commandHint: '/info' },
        { label: 'Xem điểm', callbackData: CHATBOT_CALLBACK.GRADES_QLDTTX, commandHint: '/diem' },
      ],
    ],
  });
  assert.equal(formatted.includes('<b>'), false);
  assert.ok(formatted.includes('Xin chào B25DTCN001'));
  assert.ok(formatted.includes('• Thông tin cá nhân: /info'));
  assert.ok(formatted.includes('• Xem điểm: /diem'));
});

test('platformAdapters: Telegram inline keyboard and Zalo quick-command hints expose all 5 primary menu features', async () => {
  const { buildMainMenuButtons } = await import('../../src/features/chatbot/server/menuRenderer');
  const menuButtons = buildMainMenuButtons();
  const keyboard = buildTelegramInlineKeyboard(menuButtons);
  assert.ok(keyboard);
  const cbValues = keyboard.inline_keyboard.flat().map((b) => b.callback_data);
  assert.ok(cbValues.includes(CHATBOT_CALLBACK.PROFILE));
  assert.ok(cbValues.includes(CHATBOT_CALLBACK.GRADES_QLDTTX));
  assert.ok(cbValues.includes(CHATBOT_CALLBACK.EXAM_NEAREST_AUTO));
  assert.ok(cbValues.includes(CHATBOT_CALLBACK.TKB_DEFAULT));
  assert.ok(cbValues.includes(CHATBOT_CALLBACK.LMS_ALL));

  const zaloText = formatZaloReplyText({ text: '<b>Menu</b>', buttons: menuButtons });
  assert.ok(zaloText.includes('/lichthi'));
  assert.ok(zaloText.includes('/tkb'));
  assert.ok(zaloText.includes('/lms'));
});
