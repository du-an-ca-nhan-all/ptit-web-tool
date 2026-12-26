-- AlterTable
ALTER TABLE "Student"
  ADD COLUMN IF NOT EXISTS "qldttxDefaultPwdStatus" TEXT NOT NULL DEFAULT 'UNCHECKED',
  ADD COLUMN IF NOT EXISTS "qldttxDefaultPwdCheckedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "qldttxDefaultPwdError" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Student_qldttxDefaultPwdStatus_idx" ON "Student"("qldttxDefaultPwdStatus");
