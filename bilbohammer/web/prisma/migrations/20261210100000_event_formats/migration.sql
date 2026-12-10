ALTER TABLE "Event" ADD COLUMN "format" TEXT NOT NULL DEFAULT 'GENERAL';

-- Únicamente la liga en curso identificada por el club; no inferir por nombre.
UPDATE "Event" AS e
SET "format" = 'PALADIN'
FROM "Game" AS g
WHERE e."id" = 'cmpzhic5l000pn53sc6hwy9k6'
  AND e."type" = 'LEAGUE'
  AND e."gameId" = g."id"
  AND (lower(g."slug") = 'w40k' OR upper(g."legacyEnumKey") = 'W40K');
