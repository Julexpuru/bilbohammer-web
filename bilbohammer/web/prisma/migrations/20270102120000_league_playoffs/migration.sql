CREATE TABLE "LeagueLink" (
  "fromId" TEXT NOT NULL REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "toId" TEXT NOT NULL REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  PRIMARY KEY ("fromId", "toId"),
  CHECK ("fromId" <> "toId")
);
CREATE TABLE "LeagueSeason" (
  "eventId" TEXT PRIMARY KEY REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "version" INTEGER NOT NULL DEFAULT 1,
  "state" JSONB NOT NULL
);
CREATE TABLE "LeagueRevision" (
  "eventId" TEXT NOT NULL REFERENCES "LeagueSeason"("eventId") ON DELETE CASCADE ON UPDATE CASCADE,
  "version" INTEGER NOT NULL,
  "actorId" INTEGER NOT NULL,
  "reason" TEXT NOT NULL,
  "state" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("eventId", "version")
);
ALTER TABLE "CompetitiveMatch" ADD COLUMN "fixtureId" TEXT;
ALTER TABLE "CompetitiveMatchReport" ADD COLUMN "fixtureId" TEXT, ADD COLUMN "submissionId" TEXT;
CREATE UNIQUE INDEX "CompetitiveMatchReport_submissionId_eventId_key" ON "CompetitiveMatchReport" ("submissionId", "eventId");
CREATE UNIQUE INDEX "one_approved_per_fixture" ON "CompetitiveMatch" ("eventId", "fixtureId") WHERE "status" = 'APPROVED' AND "fixtureId" IS NOT NULL;
CREATE UNIQUE INDEX "one_pending_per_fixture" ON "CompetitiveMatchReport" ("eventId", "fixtureId") WHERE "status" = 'PENDING' AND "fixtureId" IS NOT NULL;
