BEGIN;
CREATE TABLE "MembershipPeriod" (
  id SERIAL PRIMARY KEY,
  "userId" INTEGER NOT NULL REFERENCES "User"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  "memberNumber" INTEGER NOT NULL CHECK ("memberNumber" > 0),
  started DATE,
  ended DATE,
  legacy BOOLEAN NOT NULL DEFAULT false,
  voided BOOLEAN NOT NULL DEFAULT false,
  reason TEXT,
  note TEXT,
  CHECK (started IS NULL OR ended IS NULL OR started <= ended)
);
CREATE INDEX "MembershipPeriod_userId_id_idx" ON "MembershipPeriod"("userId",id);
CREATE INDEX "MembershipPeriod_memberNumber_idx" ON "MembershipPeriod"("memberNumber");
CREATE UNIQUE INDEX "current_user" ON "MembershipPeriod"("userId") WHERE ended IS NULL AND NOT voided;
CREATE UNIQUE INDEX "current_number" ON "MembershipPeriod"("memberNumber") WHERE ended IS NULL AND NOT voided;

CREATE TABLE "MembershipMovement" (
  id SERIAL PRIMARY KEY,
  "requestId" TEXT UNIQUE NOT NULL,
  "periodId" INTEGER NOT NULL REFERENCES "MembershipPeriod"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  "actorId" INTEGER NOT NULL REFERENCES "User"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  action TEXT NOT NULL,
  "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  effective DATE,
  "priorDate" DATE,
  "memberNumber" INTEGER NOT NULL,
  "priorNumber" INTEGER,
  detail TEXT,
  removed "Rol"[] NOT NULL
);
CREATE INDEX "MembershipMovement_periodId_id_idx" ON "MembershipMovement"("periodId",id);

-- Solo se traslada el censo vigente. Las fechas heredadas no acreditan el día.
INSERT INTO "MembershipPeriod" ("userId","memberNumber",started,legacy)
SELECT u.id, r."memberNumber", u."membershipSince"::date, true
FROM "MemberRecord" r JOIN "User" u ON r."userId" = u.id
WHERE r."memberNumber" IS NOT NULL AND u."membershipUntil" IS NULL
  AND 'SOCIO' = ANY(u.roles) AND NOT ('AMIGO' = ANY(u.roles))
  AND lower(u.email) NOT IN ('admin@bilbohammer.es','admin@bilbohammer.eus');
COMMIT;
