-- 1) Normalizează valorile (în caz că nu ai rulat fixul rapid)
UPDATE "User" SET "gender" = 'male'
WHERE "gender" IN ('M','m','Male','MALE','B','b','Barbat','Bărbat','barbat') OR "gender" IS NULL;

UPDATE "User" SET "gender" = 'female'
WHERE "gender" IN ('F','f','Female','FEMALE','Femeie','femeie');

-- 2) Creează tipul enum dacă nu există deja
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'Gender') THEN
    CREATE TYPE "Gender" AS ENUM ('male','female');
  END IF;
END $$;

-- 3) Convertește coloana la enum-ul "Gender" și setează default
ALTER TABLE "User"
  ALTER COLUMN "gender" TYPE "Gender" USING (
    CASE WHEN "gender" = 'female' THEN 'female' ELSE 'male' END::"Gender"
  ),
  ALTER COLUMN "gender" SET DEFAULT 'male';
