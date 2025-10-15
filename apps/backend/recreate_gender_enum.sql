BEGIN;

-- 1) Scoatem temporar coloana din ENUM, ca să putem modifica tipul
ALTER TABLE "User"
  ALTER COLUMN "gender" TYPE text USING "gender"::text;

-- 2) Ștergem și recreăm tipul ENUM cu valorile corecte
DROP TYPE IF EXISTS "Gender";
CREATE TYPE "Gender" AS ENUM ('male','female');

-- 3) Normalizăm valorile existente în text (orice altceva/NULL -> 'male')
UPDATE "User"
SET "gender" = 'female'
WHERE "gender" IN ('F','f','Female','FEMALE','Femeie','femeie');

UPDATE "User"
SET "gender" = 'male'
WHERE "gender" IN ('M','m','Male','MALE','B','b','Barbat','Bărbat','barbat') OR "gender" IS NULL OR "gender" NOT IN ('male','female');

-- 4) Convertim înapoi coloana la noul ENUM și setăm default
ALTER TABLE "User"
  ALTER COLUMN "gender" TYPE "Gender" USING (
    CASE WHEN "gender" = 'female' THEN 'female'::"Gender" ELSE 'male'::"Gender" END
  ),
  ALTER COLUMN "gender" SET DEFAULT 'male';

COMMIT;
