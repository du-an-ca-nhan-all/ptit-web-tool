import { prisma } from '@/src/lib/prisma';
import { checkIsAdmin, checkIsMonitor } from '@/src/lib/auth';
import { hashChatbotApiKey, isValidChatbotApiKeyFormat } from './apiKeyService';
import type { ChatbotPlatform, ResolvedChatbotUser } from './types';

export interface ActiveApiKeyLookupRecord {
  id: number;
  username: string;
  status: string;
  user: {
    id: number;
    username: string;
    role: string;
    isActive: boolean;
    student?: { hoTen: string | null; maLop?: string | null } | null;
  };
}

export interface ChannelLinkRecord {
  id: number;
  username: string;
  platform: string;
  externalUserId: string;
  externalChatId: string;
  externalDisplayName: string | null;
  apiKeyId: number;
  isActive: boolean;
}

export interface ChannelLinkDeps {
  findApiKeyByHash: (keyHash: string) => Promise<ActiveApiKeyLookupRecord | null>;
  findActiveLinkByExternalUser: (
    platform: ChatbotPlatform,
    externalUserId: string
  ) => Promise<
    (ChannelLinkRecord & {
      apiKey?: { status: string };
      user?: {
        id: number;
        username: string;
        role: string;
        isActive: boolean;
        student?: { maLop: string | null } | null;
      };
    }) | null
  >;
  findActiveLinkByUserPlatform: (
    username: string,
    platform: ChatbotPlatform
  ) => Promise<ChannelLinkRecord | null>;
  createLinkAndTouchKey: (params: {
    username: string;
    platform: ChatbotPlatform;
    externalUserId: string;
    externalChatId: string;
    externalDisplayName?: string | null;
    apiKeyId: number;
    now: Date;
  }) => Promise<ChannelLinkRecord>;
  touchLinkAndKey: (params: {
    linkId: number;
    apiKeyId: number;
    externalChatId: string;
    externalDisplayName?: string | null;
    now: Date;
  }) => Promise<void>;
  touchInteraction: (linkId: number, now: Date) => Promise<void>;
  deactivateByChat: (platform: ChatbotPlatform, externalUserId: string, now: Date) => Promise<number>;
  deactivateByUserPlatform: (username: string, platform: ChatbotPlatform, now: Date) => Promise<number>;
}

const DEFAULT_CHANNEL_LINK_DEPS: ChannelLinkDeps = {
  findApiKeyByHash: async (keyHash) =>
    prisma.chatbotApiKey.findUnique({
      where: { keyHash },
      select: {
        id: true,
        username: true,
        status: true,
        user: {
          select: {
            id: true,
            username: true,
            role: true,
            isActive: true,
            student: { select: { hoTen: true, maLop: true } },
          },
        },
      },
    }),
  findActiveLinkByExternalUser: async (platform, externalUserId) =>
    prisma.chatbotChannelLink.findFirst({
      where: { platform, externalUserId, isActive: true },
      include: {
        apiKey: { select: { status: true } },
        user: {
          select: {
            id: true,
            username: true,
            role: true,
            isActive: true,
            student: { select: { maLop: true } },
          },
        },
      },
    }),
  findActiveLinkByUserPlatform: async (username, platform) =>
    prisma.chatbotChannelLink.findFirst({
      where: { username, platform, isActive: true },
    }),
  createLinkAndTouchKey: async ({
    username,
    platform,
    externalUserId,
    externalChatId,
    externalDisplayName,
    apiKeyId,
    now,
  }) =>
    prisma.$transaction(async (tx) => {
      const created = await tx.chatbotChannelLink.create({
        data: {
          username,
          platform,
          externalUserId,
          externalChatId,
          externalDisplayName: externalDisplayName || null,
          apiKeyId,
          isActive: true,
          linkedAt: now,
          lastInteractionAt: now,
        },
      });
      await tx.chatbotApiKey.update({
        where: { id: apiKeyId },
        data: { lastUsedAt: now },
      });
      return created;
    }),
  touchLinkAndKey: async ({ linkId, apiKeyId, externalChatId, externalDisplayName, now }) => {
    await prisma.$transaction([
      prisma.chatbotChannelLink.update({
        where: { id: linkId },
        data: {
          externalChatId,
          externalDisplayName: externalDisplayName || undefined,
          lastInteractionAt: now,
        },
      }),
      prisma.chatbotApiKey.update({
        where: { id: apiKeyId },
        data: { lastUsedAt: now },
      }),
    ]);
  },
  touchInteraction: async (linkId, now) => {
    await prisma.chatbotChannelLink
      .update({
        where: { id: linkId },
        data: { lastInteractionAt: now },
      })
      .catch(() => undefined);
  },
  deactivateByChat: async (platform, externalUserId, now) => {
    const res = await prisma.chatbotChannelLink.updateMany({
      where: { platform, externalUserId, isActive: true },
      data: { isActive: false, unlinkedAt: now },
    });
    return res.count;
  },
  deactivateByUserPlatform: async (username, platform, now) => {
    const res = await prisma.chatbotChannelLink.updateMany({
      where: { username, platform, isActive: true },
      data: { isActive: false, unlinkedAt: now },
    });
    return res.count;
  },
};

export type LinkChannelResult =
  | {
      ok: true;
      alreadyLinked: boolean;
      username: string;
      fullName: string;
      role: string;
      isAdmin: boolean;
      maLop?: string | null;
      linkId: number;
      apiKeyId: number;
    }
  | {
      ok: false;
      reason:
        | 'INVALID_FORMAT'
        | 'INVALID_OR_REVOKED_KEY'
        | 'USER_INACTIVE'
        | 'CHAT_ALREADY_LINKED_OTHER_USER'
        | 'PLATFORM_ALREADY_LINKED_OTHER_CHAT';
      username?: string;
    };

/**
 * Links a private 1-1 Telegram or Zalo Bot chat to a system user via personal API key.
 * Strictly enforces 1-to-1 active binding per platform (FR-003): blocks duplicate links.
 */
export async function linkChatbotChannel(
  params: {
    platform: ChatbotPlatform;
    externalUserId: string;
    externalChatId: string;
    externalDisplayName?: string | null;
    rawApiKey: string;
  },
  deps?: Partial<ChannelLinkDeps>
): Promise<LinkChannelResult> {
  const d: ChannelLinkDeps = { ...DEFAULT_CHANNEL_LINK_DEPS, ...(deps || {}) };

  if (!isValidChatbotApiKeyFormat(params.rawApiKey)) {
    return { ok: false, reason: 'INVALID_FORMAT' };
  }

  const keyHash = hashChatbotApiKey(params.rawApiKey);
  const keyRecord = await d.findApiKeyByHash(keyHash);
  if (!keyRecord || keyRecord.status !== 'ACTIVE' || !keyRecord.user) {
    return { ok: false, reason: 'INVALID_OR_REVOKED_KEY' };
  }

  if (!keyRecord.user.isActive) {
    return { ok: false, reason: 'USER_INACTIVE', username: keyRecord.username };
  }

  const now = new Date();
  const existingForChat = await d.findActiveLinkByExternalUser(
    params.platform,
    params.externalUserId
  );

  if (existingForChat) {
    if (existingForChat.username === keyRecord.username) {
      await d.touchLinkAndKey({
        linkId: existingForChat.id,
        apiKeyId: keyRecord.id,
        externalChatId: params.externalChatId,
        externalDisplayName: params.externalDisplayName,
        now,
      });
      return {
        ok: true,
        alreadyLinked: true,
        username: keyRecord.username,
        fullName: keyRecord.user.student?.hoTen || keyRecord.username,
        role: keyRecord.user.role,
        isAdmin: checkIsAdmin(keyRecord.user.role),
        maLop: keyRecord.user.student?.maLop || null,
        linkId: existingForChat.id,
        apiKeyId: keyRecord.id,
      };
    }

    return { ok: false, reason: 'CHAT_ALREADY_LINKED_OTHER_USER' };
  }

  // Enforce max 1 active chat account per (username, platform) — reject second account
  const existingForUserPlatform = await d.findActiveLinkByUserPlatform(
    keyRecord.username,
    params.platform
  );
  if (
    existingForUserPlatform &&
    existingForUserPlatform.externalUserId !== params.externalUserId
  ) {
    return {
      ok: false,
      reason: 'PLATFORM_ALREADY_LINKED_OTHER_CHAT',
      username: keyRecord.username,
    };
  }

  try {
    const created = await d.createLinkAndTouchKey({
      username: keyRecord.username,
      platform: params.platform,
      externalUserId: params.externalUserId,
      externalChatId: params.externalChatId,
      externalDisplayName: params.externalDisplayName,
      apiKeyId: keyRecord.id,
      now,
    });

    return {
      ok: true,
      alreadyLinked: false,
      username: keyRecord.username,
      fullName: keyRecord.user.student?.hoTen || keyRecord.username,
      role: keyRecord.user.role,
      isAdmin: checkIsAdmin(keyRecord.user.role),
      maLop: keyRecord.user.student?.maLop || null,
      linkId: created.id,
      apiKeyId: keyRecord.id,
    };
  } catch (err: any) {
    // Handle PostgreSQL unique constraint race condition gracefully
    if (err?.code === 'P2002') {
      return {
        ok: false,
        reason: 'PLATFORM_ALREADY_LINKED_OTHER_CHAT',
        username: keyRecord.username,
      };
    }
    throw err;
  }
}

export type ResolveLinkedUserResult =
  | { status: 'UNLINKED' }
  | { status: 'KEY_REVOKED'; username: string }
  | { status: 'USER_INACTIVE'; username: string }
  | { status: 'LINKED'; user: ResolvedChatbotUser };

/**
 * Resolves the active system account linked to a Telegram/Zalo user.
 */
export async function resolveLinkedChatbotUser(
  platform: ChatbotPlatform,
  externalUserId: string,
  deps?: Partial<ChannelLinkDeps>
): Promise<ResolveLinkedUserResult> {
  const d: ChannelLinkDeps = { ...DEFAULT_CHANNEL_LINK_DEPS, ...(deps || {}) };
  const link = await d.findActiveLinkByExternalUser(platform, externalUserId);

  if (!link || !link.isActive || !link.user) {
    return { status: 'UNLINKED' };
  }

  if (link.apiKey && link.apiKey.status !== 'ACTIVE') {
    return { status: 'KEY_REVOKED', username: link.username };
  }

  if (!link.user.isActive) {
    return { status: 'USER_INACTIVE', username: link.username };
  }

  await d.touchInteraction(link.id, new Date());

  return {
    status: 'LINKED',
    user: {
      id: link.user.id,
      username: link.user.username,
      role: link.user.role,
      isAdmin: checkIsAdmin(link.user.role),
      isMonitor: checkIsMonitor(link.user.role),
      maLop: link.user.student?.maLop || null,
      isActive: link.user.isActive,
      linkId: link.id,
      apiKeyId: link.apiKeyId,
    },
  };
}

export async function unlinkChatbotChannelByChat(
  platform: ChatbotPlatform,
  externalUserId: string,
  deps?: Partial<ChannelLinkDeps>
): Promise<number> {
  const d: ChannelLinkDeps = { ...DEFAULT_CHANNEL_LINK_DEPS, ...(deps || {}) };
  return d.deactivateByChat(platform, externalUserId, new Date());
}

export async function unlinkChatbotChannelByUser(
  username: string,
  platform: ChatbotPlatform,
  deps?: Partial<ChannelLinkDeps>
): Promise<number> {
  const d: ChannelLinkDeps = { ...DEFAULT_CHANNEL_LINK_DEPS, ...(deps || {}) };
  return d.deactivateByUserPlatform(username.trim(), platform, new Date());
}
