-- AlterTable
ALTER TABLE "GlobalSyncBatch" ADD COLUMN IF NOT EXISTS "forceRescan" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE IF NOT EXISTS "ScannedCourseGroup" (
    "id" SERIAL NOT NULL,
    "idToHoc" TEXT NOT NULL,
    "hocKy" INTEGER,
    "maMon" TEXT,
    "tenMon" TEXT,
    "nhomTo" TEXT,
    "studentCount" INTEGER NOT NULL DEFAULT 0,
    "contactsAddedCount" INTEGER NOT NULL DEFAULT 0,
    "scannedByUsername" TEXT,
    "scannedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ScannedCourseGroup_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ScannedCourseGroup_idToHoc_key" ON "ScannedCourseGroup"("idToHoc");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ScannedCourseGroup_hocKy_idx" ON "ScannedCourseGroup"("hocKy");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ScannedCourseGroup_scannedAt_idx" ON "ScannedCourseGroup"("scannedAt");
