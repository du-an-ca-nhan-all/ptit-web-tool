import crypto from 'crypto';
import { prisma } from '@/src/lib/prisma';
import { CHATBOT_API_KEY_BYTE_LENGTH, CHATBOT_API_KEY_PREFIX } from './constants';
import type { ChatbotApiKeySummary, ChatbotChannelLinkSummary, ChatbotPlatform } from './types';

export function generateRawChatbotApiKey(): string {
  return `${CHATBOT_API_KEY_PREFIX}${crypto.randomBytes(CHATBOT_API_KEY_BYTE_LENGTH).toString('hex')}`;
}

export function hashChatbotApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey.trim()).digest('hex');
}

export function maskChatbotApiKey(rawKey: string): string {
  const clean = rawKey.trim();
  const body = clean.startsWith(CHATBOT_API_KEY_PREFIX)
    ? clean.slice(CHATBOT_API_KEY_PREFIX.length)
    : clean;
  if (body.length <= 8) {
    return `${CHATBOT_API_KEY_PREFIX}****`;
  }
  return `${CHATBOT_API_KEY_PREFIX}${body.slice(0, 4)}...${body.slice(-4)}`;
}

export function isValidChatbotApiKeyFormat(rawKey: string): boolean {
  const clean = (rawKey || '').trim();
  if (!clean.startsWith(CHATBOT_API_KEY_PREFIX)) return false;
  const suffix = clean.slice(CHATBOT_API_KEY_PREFIX.length);
  return /^[a-f0-9]{16,128}$/i.test(suffix);
}

export interface ApiKeyServiceDeps {
  createOrRotateTransaction: (params: {
    username: string;
    keyHash: string;
    keyPrefix: string;
    now: Date;
  }) => Promise<{
    apiKey: { id: number; keyPrefix: string; status: string; createdAt: Date; lastUsedAt: Date | null };
    revokedKeyCount: number;
    deactivatedChannelsCount: number;
  }>;
  revokeTransaction: (params: {
    username: string;
    now: Date;
  }) => Promise<{
    revokedKeyCount: number;
    deactivatedChannelsCount: number;
  }>;
}

const DEFAULT_API_KEY_DEPS: ApiKeyServiceDeps = {
  createOrRotateTransaction: async ({ username, keyHash, keyPrefix, now }) => {
    return prisma.$transaction(async (tx) => {
      const revokedKeys = await tx.chatbotApiKey.updateMany({
        where: { username, status: 'ACTIVE' },
        data: { status: 'REVOKED', revokedAt: now },
      });

      const deactivatedChannels = await tx.chatbotChannelLink.updateMany({
        where: { username, isActive: true },
        data: { isActive: false, unlinkedAt: now },
      });

      const apiKey = await tx.chatbotApiKey.create({
        data: {
          username,
          keyHash,
          keyPrefix,
          status: 'ACTIVE',
        },
        select: {
          id: true,
          keyPrefix: true,
          status: true,
          createdAt: true,
          lastUsedAt: true,
        },
      });

      return {
        apiKey,
        revokedKeyCount: revokedKeys.count,
        deactivatedChannelsCount: deactivatedChannels.count,
      };
    });
  },
  revokeTransaction: async ({ username, now }) => {
    return prisma.$transaction(async (tx) => {
      const revokedKeys = await tx.chatbotApiKey.updateMany({
        where: { username, status: 'ACTIVE' },
        data: { status: 'REVOKED', revokedAt: now },
      });

      const deactivatedChannels = await tx.chatbotChannelLink.updateMany({
        where: { username, isActive: true },
        data: { isActive: false, unlinkedAt: now },
      });

      return {
        revokedKeyCount: revokedKeys.count,
        deactivatedChannelsCount: deactivatedChannels.count,
      };
    });
  },
};

export interface CreateOrRotateApiKeyResult {
  rawApiKey: string;
  apiKey: ChatbotApiKeySummary;
  rotated: boolean;
  deactivatedChannelsCount: number;
}

/**
 * Generates a new personal chatbot API key (or rotates the existing active key).
 * Atomically revokes any previous active key and deactivates all channel links bound to it.
 */
export async function createOrRotateChatbotApiKey(
  username: string,
  deps?: Partial<ApiKeyServiceDeps>
): Promise<CreateOrRotateApiKeyResult> {
  const effectiveDeps: ApiKeyServiceDeps = { ...DEFAULT_API_KEY_DEPS, ...(deps || {}) };
  const cleanUsername = username.trim();
  const rawApiKey = generateRawChatbotApiKey();
  const keyHash = hashChatbotApiKey(rawApiKey);
  const keyPrefix = maskChatbotApiKey(rawApiKey);
  const now = new Date();

  const res = await effectiveDeps.createOrRotateTransaction({
    username: cleanUsername,
    keyHash,
    keyPrefix,
    now,
  });

  return {
    rawApiKey,
    apiKey: {
      id: res.apiKey.id,
      keyPrefix: res.apiKey.keyPrefix,
      status: res.apiKey.status,
      createdAt: res.apiKey.createdAt.toISOString(),
      lastUsedAt: res.apiKey.lastUsedAt ? res.apiKey.lastUsedAt.toISOString() : null,
    },
    rotated: res.revokedKeyCount > 0,
    deactivatedChannelsCount: res.deactivatedChannelsCount,
  };
}

/**
 * Revokes the user's active chatbot API key and immediately deactivates all linked channels.
 */
export async function revokeChatbotApiKey(
  username: string,
  deps?: Partial<ApiKeyServiceDeps>
): Promise<{ revokedKeyCount: number; deactivatedChannelsCount: number }> {
  const effectiveDeps: ApiKeyServiceDeps = { ...DEFAULT_API_KEY_DEPS, ...(deps || {}) };
  const cleanUsername = username.trim();
  return effectiveDeps.revokeTransaction({ username: cleanUsername, now: new Date() });
}

/**
 * Reads the user's active chatbot API key metadata (never raw secret) and active linked channels.
 */
export async function getUserChatbotStatus(username: string): Promise<{
  apiKey: ChatbotApiKeySummary | null;
  channels: ChatbotChannelLinkSummary[];
}> {
  const cleanUsername = username.trim();

  const [activeKey, activeLinks] = await Promise.all([
    prisma.chatbotApiKey.findFirst({
      where: { username: cleanUsername, status: 'ACTIVE' },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        keyPrefix: true,
        status: true,
        createdAt: true,
        lastUsedAt: true,
      },
    }),
    prisma.chatbotChannelLink.findMany({
      where: { username: cleanUsername, isActive: true },
      orderBy: { linkedAt: 'desc' },
      select: {
        id: true,
        platform: true,
        externalUserId: true,
        externalDisplayName: true,
        linkedAt: true,
        lastInteractionAt: true,
      },
    }),
  ]);

  return {
    apiKey: activeKey
      ? {
          id: activeKey.id,
          keyPrefix: activeKey.keyPrefix,
          status: activeKey.status,
          createdAt: activeKey.createdAt.toISOString(),
          lastUsedAt: activeKey.lastUsedAt ? activeKey.lastUsedAt.toISOString() : null,
        }
      : null,
    channels: activeLinks.map((link) => ({
      id: link.id,
      platform: link.platform as ChatbotPlatform,
      externalUserId: link.externalUserId,
      externalDisplayName: link.externalDisplayName,
      linkedAt: link.linkedAt.toISOString(),
      lastInteractionAt: link.lastInteractionAt ? link.lastInteractionAt.toISOString() : null,
    })),
  };
}
