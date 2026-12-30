import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createOrRotateChatbotApiKey,
  generateRawChatbotApiKey,
  hashChatbotApiKey,
  isValidChatbotApiKeyFormat,
  maskChatbotApiKey,
  revokeChatbotApiKey,
} from '../../src/features/chatbot/server/apiKeyService';
import {
  linkChatbotChannel,
  resolveLinkedChatbotUser,
  unlinkChatbotChannelByUser,
  type ActiveApiKeyLookupRecord,
  type ChannelLinkDeps,
  type ChannelLinkRecord,
} from '../../src/features/chatbot/server/channelLinkService';

test('apiKeyService: generates cryptographically formatted key, SHA-256 hash, and masked preview', () => {
  const raw = generateRawChatbotApiKey();
  assert.ok(raw.startsWith('ptit_cb_'));
  assert.equal(isValidChatbotApiKeyFormat(raw), true);
  assert.equal(isValidChatbotApiKeyFormat('invalid_key'), false);

  const hash = hashChatbotApiKey(raw);
  assert.equal(hash.length, 64);
  assert.notEqual(hash, raw);

  const masked = maskChatbotApiKey(raw);
  assert.ok(masked.startsWith('ptit_cb_'));
  assert.ok(masked.includes('...'));
  assert.notEqual(masked, raw);
});

test('apiKeyService: rotate and revoke cascade channel deactivation atomically and preserve exact User.username casing', async () => {
  let txCalledWith: any = null;
  const created = await createOrRotateChatbotApiKey('admin', {
    createOrRotateTransaction: async (params) => {
      txCalledWith = params;
      return {
        apiKey: {
          id: 99,
          keyPrefix: params.keyPrefix,
          status: 'ACTIVE',
          createdAt: params.now,
          lastUsedAt: null,
        },
        revokedKeyCount: 1,
        deactivatedChannelsCount: 2,
      };
    },
  });

  assert.equal(txCalledWith.username, 'admin');
  assert.equal(txCalledWith.keyHash, hashChatbotApiKey(created.rawApiKey));
  assert.equal(created.rotated, true);
  assert.equal(created.deactivatedChannelsCount, 2);

  const revoked = await revokeChatbotApiKey('admin', {
    revokeTransaction: async () => ({
      revokedKeyCount: 1,
      deactivatedChannelsCount: 2,
    }),
  });
  assert.equal(revoked.revokedKeyCount, 1);
  assert.equal(revoked.deactivatedChannelsCount, 2);
});

test('channelLinkService: supports 1 Telegram + 1 Zalo per account and blocks second chat on same platform (FR-003)', async () => {
  const rawKey = generateRawChatbotApiKey();
  const keyHash = hashChatbotApiKey(rawKey);
  const links: ChannelLinkRecord[] = [];
  let keyStatus: 'ACTIVE' | 'REVOKED' = 'ACTIVE';
  let userActive = true;

  const keyRecord: ActiveApiKeyLookupRecord = {
    id: 1,
    username: 'B25DTCN001',
    status: 'ACTIVE',
    user: {
      id: 10,
      username: 'B25DTCN001',
      role: 'sinh_vien',
      isActive: true,
      student: { hoTen: 'Nguyễn Văn A' },
    },
  };

  const deps: ChannelLinkDeps = {
    findApiKeyByHash: async (h) =>
      h === keyHash
        ? {
            ...keyRecord,
            status: keyStatus,
            user: { ...keyRecord.user, isActive: userActive },
          }
        : null,
    findActiveLinkByExternalUser: async (platform, externalUserId) => {
      const found = links.find(
        (l) => l.platform === platform && l.externalUserId === externalUserId && l.isActive
      );
      if (!found) return null;
      return {
        ...found,
        apiKey: { status: keyStatus },
        user: {
          id: 10,
          username: found.username,
          role: 'sinh_vien',
          isActive: userActive,
        },
      };
    },
    findActiveLinkByUserPlatform: async (username, platform) =>
      links.find((l) => l.username === username && l.platform === platform && l.isActive) || null,
    createLinkAndTouchKey: async (p) => {
      const rec: ChannelLinkRecord = {
        id: links.length + 1,
        username: p.username,
        platform: p.platform,
        externalUserId: p.externalUserId,
        externalChatId: p.externalChatId,
        externalDisplayName: p.externalDisplayName || null,
        apiKeyId: p.apiKeyId,
        isActive: true,
      };
      links.push(rec);
      return rec;
    },
    touchLinkAndKey: async () => undefined,
    touchInteraction: async () => undefined,
    deactivateByChat: async (platform, externalUserId) => {
      let count = 0;
      for (const l of links) {
        if (l.platform === platform && l.externalUserId === externalUserId && l.isActive) {
          l.isActive = false;
          count++;
        }
      }
      return count;
    },
    deactivateByUserPlatform: async (username, platform) => {
      let count = 0;
      for (const l of links) {
        if (l.username === username && l.platform === platform && l.isActive) {
          l.isActive = false;
          count++;
        }
      }
      return count;
    },
  };

  // 1. Link Telegram #1 -> succeeds
  const tg1 = await linkChatbotChannel(
    { platform: 'TELEGRAM', externalUserId: 'tg-1', externalChatId: 'tg-1', rawApiKey: rawKey },
    deps
  );
  assert.equal(tg1.ok, true);

  // 2. Link Zalo #1 with SAME API key -> succeeds (both channels active)
  const zl1 = await linkChatbotChannel(
    { platform: 'ZALO', externalUserId: 'zl-1', externalChatId: 'zl-1', rawApiKey: rawKey },
    deps
  );
  assert.equal(zl1.ok, true);

  // 3. Second Telegram account tries same API key -> REJECTED (FR-003 1-to-1 per platform)
  const tg2 = await linkChatbotChannel(
    { platform: 'TELEGRAM', externalUserId: 'tg-2', externalChatId: 'tg-2', rawApiKey: rawKey },
    deps
  );
  assert.equal(tg2.ok, false);
  if (!tg2.ok) assert.equal(tg2.reason, 'PLATFORM_ALREADY_LINKED_OTHER_CHAT');

  // 4. Unlink Zalo only -> Zalo becomes UNLINKED while Telegram stays LINKED
  const unlinkedCount = await unlinkChatbotChannelByUser('B25DTCN001', 'ZALO', deps);
  assert.equal(unlinkedCount, 1);
  assert.equal((await resolveLinkedChatbotUser('ZALO', 'zl-1', deps)).status, 'UNLINKED');
  assert.equal((await resolveLinkedChatbotUser('TELEGRAM', 'tg-1', deps)).status, 'LINKED');

  // 5. Revoke API key -> Telegram immediately reports KEY_REVOKED
  keyStatus = 'REVOKED';
  assert.equal((await resolveLinkedChatbotUser('TELEGRAM', 'tg-1', deps)).status, 'KEY_REVOKED');

  // 6. Locked user -> immediately reports USER_INACTIVE
  keyStatus = 'ACTIVE';
  userActive = false;
  assert.equal((await resolveLinkedChatbotUser('TELEGRAM', 'tg-1', deps)).status, 'USER_INACTIVE');
});
