-- CreateTable
CREATE TABLE "Lecturer" (
    "id" SERIAL NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "maGV" TEXT,
    "hoTen" TEXT NOT NULL,
    "hoTenNormalized" TEXT NOT NULL,
    "soDienThoai" TEXT,
    "subjectsJson" TEXT NOT NULL DEFAULT '[]',
    "ghiChu" TEXT,
    "isManuallyEdited" BOOLEAN NOT NULL DEFAULT false,
    "lastEditedBy" TEXT,
    "lastSyncedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lecturer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Lecturer_dedupeKey_key" ON "Lecturer"("dedupeKey");

-- CreateIndex
CREATE UNIQUE INDEX "Lecturer_maGV_key" ON "Lecturer"("maGV");

-- CreateIndex
CREATE INDEX "Lecturer_maGV_idx" ON "Lecturer"("maGV");

-- CreateIndex
CREATE INDEX "Lecturer_hoTenNormalized_idx" ON "Lecturer"("hoTenNormalized");

-- CreateIndex
CREATE INDEX "Lecturer_soDienThoai_idx" ON "Lecturer"("soDienThoai");

-- CreateIndex
CREATE INDEX "Lecturer_updatedAt_idx" ON "Lecturer"("updatedAt");
