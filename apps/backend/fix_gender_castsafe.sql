BEGIN;

-- Setează female pentru toate valorile echivalente cu F/f/Femeie etc.
UPDATE "User"
SET "gender" = 'female'
WHERE ("gender")::text IN ('F','f','Female','FEMALE','Femeie','femeie');

-- Setează male pentru toate valorile echivalente cu M/m/Bărbat etc.
UPDATE "User"
SET "gender" = 'male'
WHERE ("gender")::text IN ('M','m','Male','MALE','B','b','Barbat','Bărbat','barbat');

-- Fallback: orice altă valoare (sau NULL) devine male (implicit)
UPDATE "User"
SET "gender" = 'male'
WHERE "gender" IS NULL OR ("gender")::text NOT IN ('male','female');

COMMIT;
