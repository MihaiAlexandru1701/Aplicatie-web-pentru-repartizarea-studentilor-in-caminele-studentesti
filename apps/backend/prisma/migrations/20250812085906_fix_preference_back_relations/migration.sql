/*
  Warnings:

  - A unique constraint covering the columns `[name]` on the table `Dorm` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "public"."User" ADD COLUMN     "gpa" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "public"."Preference" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "desiredDormId" TEXT,
    "desiredFloor" INTEGER,
    "desiredRoomId" TEXT,
    "roommateEmails" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Preference_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Preference_studentId_key" ON "public"."Preference"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "Dorm_name_key" ON "public"."Dorm"("name");

-- AddForeignKey
ALTER TABLE "public"."Preference" ADD CONSTRAINT "Preference_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Preference" ADD CONSTRAINT "Preference_desiredDormId_fkey" FOREIGN KEY ("desiredDormId") REFERENCES "public"."Dorm"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Preference" ADD CONSTRAINT "Preference_desiredRoomId_fkey" FOREIGN KEY ("desiredRoomId") REFERENCES "public"."Room"("id") ON DELETE SET NULL ON UPDATE CASCADE;
