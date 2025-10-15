/*
  Warnings:

  - Changed the type of `faculty` on the `User` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `year` on the `User` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "public"."Faculty" AS ENUM ('AC', 'ETTI');

-- CreateEnum
CREATE TYPE "public"."StudyLevel" AS ENUM ('Y1', 'Y2', 'Y3', 'Y4', 'M1', 'M2', 'PhD');

-- AlterTable
ALTER TABLE "public"."User" DROP COLUMN "faculty",
ADD COLUMN     "faculty" "public"."Faculty" NOT NULL,
DROP COLUMN "year",
ADD COLUMN     "year" "public"."StudyLevel" NOT NULL;
