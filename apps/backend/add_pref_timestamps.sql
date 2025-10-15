-- Adaugă coloanele lipsă pe Preference cu default NOW(), astfel încât să fie compatibile cu schema Prisma
ALTER TABLE "Preference"
  ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
