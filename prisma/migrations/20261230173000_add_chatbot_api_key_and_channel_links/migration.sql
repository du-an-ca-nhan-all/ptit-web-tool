-- CreateTable: ChatbotApiKey (Personal Chatbot API Key - stores SHA-256 hash only)
CREATE TABLE "ChatbotApiKey" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "keyPrefix" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "lastUsedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChatbotApiKey_pkey" PRIMARY KEY ("id")
);

-- CreateTable: ChatbotChannelLink (1-to-1 per-platform channel binding)
CREATE TABLE "ChatbotChannelLink" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "externalUserId" TEXT NOT NULL,
    "externalChatId" TEXT NOT NULL,
    "externalDisplayName" TEXT,
    "apiKeyId" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "linkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unlinkedAt" TIMESTAMP(3),
    "lastInteractionAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChatbotChannelLink_pkey" PRIMARY KEY ("id")
);

-- Indexes for ChatbotApiKey
CREATE UNIQUE INDEX "ChatbotApiKey_keyHash_key" ON "ChatbotApiKey"("keyHash");
CREATE INDEX "ChatbotApiKey_username_idx" ON "ChatbotApiKey"("username");
CREATE INDEX "ChatbotApiKey_status_idx" ON "ChatbotApiKey"("status");
CREATE INDEX "ChatbotApiKey_username_status_idx" ON "ChatbotApiKey"("username", "status");
-- Guarantee at most 1 ACTIVE personal API key per user
CREATE UNIQUE INDEX "ChatbotApiKey_active_username_key" ON "ChatbotApiKey"("username") WHERE "status" = 'ACTIVE';

-- Indexes for ChatbotChannelLink
CREATE INDEX "ChatbotChannelLink_username_idx" ON "ChatbotChannelLink"("username");
CREATE INDEX "ChatbotChannelLink_platform_idx" ON "ChatbotChannelLink"("platform");
CREATE INDEX "ChatbotChannelLink_apiKeyId_idx" ON "ChatbotChannelLink"("apiKeyId");
CREATE INDEX "ChatbotChannelLink_isActive_idx" ON "ChatbotChannelLink"("isActive");
CREATE INDEX "ChatbotChannelLink_platform_externalUserId_isActive_idx" ON "ChatbotChannelLink"("platform", "externalUserId", "isActive");
CREATE INDEX "ChatbotChannelLink_username_platform_isActive_idx" ON "ChatbotChannelLink"("username", "platform", "isActive");
-- Guarantee strict 1-to-1 active channel links per platform (FR-003)
CREATE UNIQUE INDEX "ChatbotChannelLink_active_user_platform_key" ON "ChatbotChannelLink"("username", "platform") WHERE "isActive" = true;
CREATE UNIQUE INDEX "ChatbotChannelLink_active_platform_ext_user_key" ON "ChatbotChannelLink"("platform", "externalUserId") WHERE "isActive" = true;

-- Foreign Keys
ALTER TABLE "ChatbotApiKey" ADD CONSTRAINT "ChatbotApiKey_username_fkey" FOREIGN KEY ("username") REFERENCES "User"("username") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ChatbotChannelLink" ADD CONSTRAINT "ChatbotChannelLink_username_fkey" FOREIGN KEY ("username") REFERENCES "User"("username") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ChatbotChannelLink" ADD CONSTRAINT "ChatbotChannelLink_apiKeyId_fkey" FOREIGN KEY ("apiKeyId") REFERENCES "ChatbotApiKey"("id") ON DELETE CASCADE ON UPDATE CASCADE;
