CREATE TABLE "PtgRoster" (
  "id" TEXT NOT NULL, "eventId" TEXT NOT NULL, "registrationId" TEXT NOT NULL,
  "data" JSONB NOT NULL, "revision" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PtgRoster_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PtgRoster_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "PtgRoster_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "EventRegistration"("id") ON DELETE NO ACTION ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PtgRoster_registrationId_key" ON "PtgRoster"("registrationId");
CREATE INDEX "PtgRoster_eventId_idx" ON "PtgRoster"("eventId");
CREATE TABLE "PtgGloryEntry" (
  "id" TEXT NOT NULL, "rosterId" TEXT NOT NULL, "amount" INTEGER NOT NULL, "concept" TEXT NOT NULL,
  "notes" TEXT, "actorId" INTEGER NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PtgGloryEntry_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PtgGloryEntry_rosterId_fkey" FOREIGN KEY ("rosterId") REFERENCES "PtgRoster"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "PtgGloryEntry_rosterId_createdAt_idx" ON "PtgGloryEntry"("rosterId", "createdAt");
CREATE TABLE "PtgBattle" (
  "id" TEXT NOT NULL, "eventId" TEXT NOT NULL, "playerRegistrationId" TEXT NOT NULL, "rivalRegistrationId" TEXT NOT NULL,
  "battlePlan" TEXT NOT NULL, "playedAt" TIMESTAMP(3) NOT NULL, "outcome" TEXT NOT NULL, "data" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING', "submittedById" INTEGER NOT NULL, "reviewedById" INTEGER,
  "reviewedAt" TIMESTAMP(3), "rejectionReason" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PtgBattle_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PtgBattle_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "PtgBattle_playerRegistrationId_fkey" FOREIGN KEY ("playerRegistrationId") REFERENCES "EventRegistration"("id") ON DELETE NO ACTION ON UPDATE CASCADE,
  CONSTRAINT "PtgBattle_rivalRegistrationId_fkey" FOREIGN KEY ("rivalRegistrationId") REFERENCES "EventRegistration"("id") ON DELETE NO ACTION ON UPDATE CASCADE
);
CREATE INDEX "PtgBattle_eventId_status_playedAt_idx" ON "PtgBattle"("eventId", "status", "playedAt");
CREATE TABLE "PtgPostBattle" (
  "id" TEXT NOT NULL, "battleId" TEXT NOT NULL, "registrationId" TEXT NOT NULL, "data" JSONB NOT NULL, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PtgPostBattle_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PtgPostBattle_battleId_fkey" FOREIGN KEY ("battleId") REFERENCES "PtgBattle"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "PtgPostBattle_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "EventRegistration"("id") ON DELETE NO ACTION ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PtgPostBattle_battleId_registrationId_key" ON "PtgPostBattle"("battleId", "registrationId");
