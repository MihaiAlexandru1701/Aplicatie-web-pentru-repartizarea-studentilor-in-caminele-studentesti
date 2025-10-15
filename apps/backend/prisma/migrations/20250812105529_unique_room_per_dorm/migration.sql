/*
  Warnings:

  - A unique constraint covering the columns `[dormId,number]` on the table `Room` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "Room_dormId_number_key" ON "public"."Room"("dormId", "number");
