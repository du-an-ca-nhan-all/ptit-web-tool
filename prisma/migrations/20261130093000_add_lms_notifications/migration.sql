-- AlterTable
ALTER TABLE "TelegramConfig" ADD COLUMN IF NOT EXISTS "notifyLmsAnnouncements" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "TelegramConfig" ADD COLUMN IF NOT EXISTS "lmsCheckInterval" INTEGER NOT NULL DEFAULT 2;
ALTER TABLE "TelegramConfig" ADD COLUMN IF NOT EXISTS "lastLmsCheckedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LmsAnnouncementLog" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "announcementId" TEXT NOT NULL,
    "title" TEXT,
    "publishDate" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LmsAnnouncementLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "LmsAnnouncementLog_username_announcementId_key" ON "LmsAnnouncementLog"("username", "announcementId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LmsAnnouncementLog_username_idx" ON "LmsAnnouncementLog"("username");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LmsAnnouncementLog_announcementId_idx" ON "LmsAnnouncementLog"("announcementId");
