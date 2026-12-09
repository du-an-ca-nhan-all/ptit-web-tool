-- CreateTable
CREATE TABLE IF NOT EXISTS "WaterSupportReminderLog" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "reminderType" TEXT NOT NULL,
    "targetDate" TEXT NOT NULL,
    "roomInfo" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WaterSupportReminderLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "WaterSupportReminderLog_username_sessionId_reminderType_key" ON "WaterSupportReminderLog"("username", "sessionId", "reminderType");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "WaterSupportReminderLog_username_idx" ON "WaterSupportReminderLog"("username");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "WaterSupportReminderLog_sessionId_idx" ON "WaterSupportReminderLog"("sessionId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "WaterSupportReminderLog_targetDate_idx" ON "WaterSupportReminderLog"("targetDate");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "WaterSupportReminderLog_reminderType_idx" ON "WaterSupportReminderLog"("reminderType");
