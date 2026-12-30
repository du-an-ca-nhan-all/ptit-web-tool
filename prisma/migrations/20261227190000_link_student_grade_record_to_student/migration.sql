-- DropForeignKey
ALTER TABLE "StudentGradeRecord" DROP CONSTRAINT IF EXISTS "StudentGradeRecord_username_fkey";

-- AddForeignKey
ALTER TABLE "StudentGradeRecord" ADD CONSTRAINT "StudentGradeRecord_username_fkey" FOREIGN KEY ("username") REFERENCES "Student"("maSV") ON DELETE CASCADE ON UPDATE CASCADE;
