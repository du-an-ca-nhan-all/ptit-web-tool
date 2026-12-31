import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isTelegramDryRunEnabled,
  maskTelegramBotToken,
} from '../../src/features/telegram/server/telegram-server-service/dryRun';
import {
  sendRawTelegramDocument,
  sendRawTelegramMessage,
} from '../../src/features/telegram/server/telegram-server-service/rawApi';
import {
  answerTelegramCallbackQuery,
  sendTelegramChatbotReply,
} from '../../src/features/chatbot/server/telegramAdapter';

function withEnv(
  overrides: Record<string, string | undefined>,
  fn: () => Promise<void> | void
): Promise<void> | void {
  const prev: Record<string, string | undefined> = {};
  for (const key of Object.keys(overrides)) {
    prev[key] = process.env[key];
    const nextVal = overrides[key];
    if (nextVal === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = nextVal;
    }
  }

  const restore = () => {
    for (const key of Object.keys(prev)) {
      if (prev[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = prev[key];
      }
    }
  };

  try {
    const result = fn();
    if (result && typeof (result as Promise<void>).finally === 'function') {
      return (result as Promise<void>).finally(restore);
    }
    restore();
  } catch (err) {
    restore();
    throw err;
  }
}

test('isTelegramDryRunEnabled: explicit TELEGRAM_DRY_RUN flag takes precedence over NODE_ENV', () => {
  assert.equal(isTelegramDryRunEnabled({ TELEGRAM_DRY_RUN: 'true', NODE_ENV: 'production' }), true);
  assert.equal(isTelegramDryRunEnabled({ TELEGRAM_DRY_RUN: '1', NODE_ENV: 'production' }), true);
  assert.equal(isTelegramDryRunEnabled({ TELEGRAM_DRY_RUN: 'YES', NODE_ENV: 'production' }), true);
  assert.equal(isTelegramDryRunEnabled({ TELEGRAM_DRY_RUN: 'on', NODE_ENV: 'production' }), true);

  assert.equal(isTelegramDryRunEnabled({ TELEGRAM_DRY_RUN: 'false', NODE_ENV: 'development' }), false);
  assert.equal(isTelegramDryRunEnabled({ TELEGRAM_DRY_RUN: '0', NODE_ENV: 'development' }), false);
  assert.equal(isTelegramDryRunEnabled({ TELEGRAM_DRY_RUN: 'NO', NODE_ENV: 'development' }), false);
  assert.equal(isTelegramDryRunEnabled({ TELEGRAM_DRY_RUN: 'off', NODE_ENV: 'development' }), false);
});

test('isTelegramDryRunEnabled: falls back to NODE_ENV === development when flag is unset', () => {
  assert.equal(isTelegramDryRunEnabled({ NODE_ENV: 'development' }), true);
  assert.equal(isTelegramDryRunEnabled({ TELEGRAM_DRY_RUN: '   ', NODE_ENV: 'development' }), true);
  assert.equal(isTelegramDryRunEnabled({ NODE_ENV: 'production' }), false);
  assert.equal(isTelegramDryRunEnabled({ NODE_ENV: 'test' }), false);
  assert.equal(isTelegramDryRunEnabled({}), false);
});

test('maskTelegramBotToken: hides middle portion of bot token', () => {
  assert.equal(maskTelegramBotToken('123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11'), '123456...ew11');
  assert.equal(maskTelegramBotToken('short'), '***');
});

test('sendRawTelegramMessage: logs instead of calling fetch when TELEGRAM_DRY_RUN=true', async () => {
  await withEnv({ TELEGRAM_DRY_RUN: 'true', NODE_ENV: 'production' }, async () => {
    const origFetch = globalThis.fetch;
    const origInfo = console.info;
    let fetchCalls = 0;
    const logged: string[] = [];

    globalThis.fetch = (async () => {
      fetchCalls += 1;
      throw new Error('fetch should not be called in dry-run mode');
    }) as typeof fetch;
    console.info = (...args: unknown[]) => {
      logged.push(args.map((a) => String(a)).join(' '));
    };

    try {
      const res = await sendRawTelegramMessage({
        botToken: '123456:SECRET_TOKEN_VALUE_9999',
        chatId: '-100123456789',
        text: '<b>Lịch thi ngày mai</b>\nMôn: Toán rời rạc',
        options: { threadId: 42, parseMode: 'HTML' },
      });

      assert.equal(fetchCalls, 0);
      assert.equal(res.success, true);
      assert.equal(typeof res.messageId, 'number');
      assert.equal(res.rawResponse?.dryRun, true);
      assert.equal(logged.length, 1);
      assert.ok(logged[0].includes('[TELEGRAM DRY-RUN] sendMessage'));
      assert.ok(logged[0].includes('-100123456789'));
      assert.ok(logged[0].includes('42'));
      assert.ok(logged[0].includes('Lịch thi ngày mai'));
      assert.ok(logged[0].includes('123456...9999'));
      assert.equal(logged[0].includes('SECRET_TOKEN_VALUE'), false);

      // Validation errors still fail fast in dry-run mode
      const invalidRes = await sendRawTelegramMessage({
        botToken: '123456:SECRET_TOKEN_VALUE_9999',
        chatId: '-100123456789',
        text: '   ',
      });
      assert.equal(invalidRes.success, false);
    } finally {
      globalThis.fetch = origFetch;
      console.info = origInfo;
    }
  });
});

test('sendRawTelegramMessage: calls real Telegram API when TELEGRAM_DRY_RUN=false even in development', async () => {
  await withEnv({ TELEGRAM_DRY_RUN: 'false', NODE_ENV: 'development' }, async () => {
    const origFetch = globalThis.fetch;
    let capturedUrl = '';
    let fetchCalls = 0;

    globalThis.fetch = (async (url: unknown) => {
      fetchCalls += 1;
      capturedUrl = String(url);
      return {
        ok: true,
        json: async () => ({ ok: true, result: { message_id: 777 } }),
      } as Response;
    }) as typeof fetch;

    try {
      const res = await sendRawTelegramMessage({
        botToken: '123456:REAL_TOKEN',
        chatId: '555555',
        text: 'Hello real Telegram',
      });

      assert.equal(fetchCalls, 1);
      assert.ok(capturedUrl.endsWith('/sendMessage'));
      assert.equal(res.success, true);
      assert.equal(res.messageId, 777);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});

test('sendRawTelegramDocument: logs instead of calling fetch in dry-run mode', async () => {
  await withEnv({ TELEGRAM_DRY_RUN: 'true' }, async () => {
    const origFetch = globalThis.fetch;
    const origInfo = console.info;
    let fetchCalls = 0;
    const logged: string[] = [];

    globalThis.fetch = (async () => {
      fetchCalls += 1;
      throw new Error('fetch should not be called in dry-run mode');
    }) as typeof fetch;
    console.info = (...args: unknown[]) => {
      logged.push(args.map((a) => String(a)).join(' '));
    };

    try {
      const res = await sendRawTelegramDocument({
        botToken: '123456:SECRET_TOKEN_VALUE_8888',
        chatId: '111222',
        fileBuffer: Buffer.from('col1,col2\n1,2'),
        filename: 'report.csv',
        options: { caption: '<b>Báo cáo</b>', threadId: 7 },
      });

      assert.equal(fetchCalls, 0);
      assert.equal(res.success, true);
      assert.equal(res.rawResponse?.dryRun, true);
      assert.equal(logged.length, 1);
      assert.ok(logged[0].includes('[TELEGRAM DRY-RUN] sendDocument'));
      assert.ok(logged[0].includes('report.csv'));
      assert.ok(logged[0].includes('<b>Báo cáo</b>'));
      assert.equal(logged[0].includes('SECRET_TOKEN_VALUE'), false);
    } finally {
      globalThis.fetch = origFetch;
      console.info = origInfo;
    }
  });
});

test('telegramAdapter: sendTelegramChatbotReply and answerTelegramCallbackQuery log instead of calling fetch in dry-run mode', async () => {
  await withEnv({ TELEGRAM_DRY_RUN: 'true' }, async () => {
    const origFetch = globalThis.fetch;
    const origInfo = console.info;
    let fetchCalls = 0;
    const logged: unknown[][] = [];

    globalThis.fetch = (async () => {
      fetchCalls += 1;
      throw new Error('fetch should not be called in dry-run mode');
    }) as typeof fetch;
    console.info = (...args: unknown[]) => {
      logged.push(args);
    };

    try {
      await answerTelegramCallbackQuery({
        botToken: '123456:SECRET_TOKEN_VALUE_7777',
        callbackQueryId: 'cq-1',
        text: 'Đang tải...',
      });

      const replyRes = await sendTelegramChatbotReply({
        botToken: '123456:SECRET_TOKEN_VALUE_7777',
        chatId: '999888',
        callbackQueryId: 'cq-2',
        reply: {
          text: '<b>Xin chào sinh viên</b>',
          callbackNotice: 'OK',
          buttons: [[{ label: 'Xem điểm', callbackData: 'cb:grades', commandHint: '/diem' }]],
        },
      });

      assert.equal(fetchCalls, 0);
      assert.deepEqual(replyRes, { ok: true, sentCount: 1 });
      assert.equal(logged.length, 3);
      assert.ok(String(logged[0][0]).includes('[TELEGRAM DRY-RUN] answerCallbackQuery'));
      assert.ok(String(logged[1][0]).includes('[TELEGRAM DRY-RUN] answerCallbackQuery'));
      assert.ok(String(logged[2][0]).includes('[TELEGRAM DRY-RUN] sendMessage (source=chatbot'));
      assert.ok(String(logged[2][0]).includes('Xin chào sinh viên'));
      assert.ok(String(logged[2][0]).includes('Xem điểm'));
    } finally {
      globalThis.fetch = origFetch;
      console.info = origInfo;
    }
  });
});
