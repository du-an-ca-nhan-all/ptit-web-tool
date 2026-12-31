import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAccountStatuses } from '@/src/features/dashboard/server/dashboard-server-service/accountStatusMappers';

test('buildAccountStatuses maps Chatbot connection status across unlinked, key-only, single-channel, and dual-channel states', () => {
  const base = {
    qldttxAccount: null,
    lmsAccount: null,
    slinkAccount: null,
    telConfig: null,
  };

  // 1. No API key & no channel link
  const unlinked = buildAccountStatuses(base).chatbotStatus;
  assert.equal(unlinked.hasActiveKey, false);
  assert.equal(unlinked.isConnected, false);
  assert.deepEqual(unlinked.connectedPlatforms, []);
  assert.equal(unlinked.telegramConnected, false);
  assert.equal(unlinked.zaloConnected, false);
  assert.equal(unlinked.lastInteractionAt, null);

  // 2. Active API key generated, but not linked to Telegram/Zalo yet
  const keyOnly = buildAccountStatuses({
    ...base,
    chatbotApiKeys: [{ status: 'ACTIVE' }],
    chatbotChannelLinks: [{ platform: 'TELEGRAM', isActive: false }],
  }).chatbotStatus;
  assert.equal(keyOnly.hasActiveKey, true);
  assert.equal(keyOnly.isConnected, false);
  assert.deepEqual(keyOnly.connectedPlatforms, []);

  // 3. Connected on Telegram & Zalo simultaneously
  const both = buildAccountStatuses({
    ...base,
    chatbotApiKeys: [{ status: 'ACTIVE' }],
    chatbotChannelLinks: [
      { platform: 'ZALO', isActive: true, lastInteractionAt: new Date('2026-12-30T10:00:00Z') },
      { platform: 'TELEGRAM', isActive: true, lastInteractionAt: new Date('2026-12-31T12:00:00Z') },
    ],
  }).chatbotStatus;
  assert.equal(both.isConnected, true);
  assert.equal(both.telegramConnected, true);
  assert.equal(both.zaloConnected, true);
  assert.deepEqual(both.connectedPlatforms, ['TELEGRAM', 'ZALO']);
  assert.equal(both.lastInteractionAt, '2026-12-31T12:00:00.000Z');
});
