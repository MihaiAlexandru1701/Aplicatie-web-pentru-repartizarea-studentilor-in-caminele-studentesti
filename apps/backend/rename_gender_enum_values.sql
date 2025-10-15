DO $$
BEGIN
  -- Dacă ENUM "Gender" conține valoarea 'M', o redenumim în 'male'
  IF EXISTS (
    SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'Gender' AND e.enumlabel = 'M'
  ) THEN
    ALTER TYPE "Gender" RENAME VALUE 'M' TO 'male';
  END IF;

  -- Dacă ENUM "Gender" conține valoarea 'F', o redenumim în 'female'
  IF EXISTS (
    SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'Gender' AND e.enumlabel = 'F'
  ) THEN
    ALTER TYPE "Gender" RENAME VALUE 'F' TO 'female';
  END IF;
END $$;

-- Asigură default-ul corect pe coloană
ALTER TABLE "User" ALTER COLUMN "gender" SET DEFAULT 'male';
