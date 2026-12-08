ALTER TYPE "EventType" ADD VALUE 'NARRATIVE';

CREATE TABLE "NarrativeCampaign" (
  "eventId" TEXT NOT NULL,
  "showChapters" BOOLEAN NOT NULL DEFAULT true,
  "showGenerals" BOOLEAN NOT NULL DEFAULT true,
  "showMap" BOOLEAN NOT NULL DEFAULT false,
  "introduction" TEXT,
  "mapImageUrl" TEXT,
  CONSTRAINT "NarrativeCampaign_pkey" PRIMARY KEY ("eventId"),
  CONSTRAINT "NarrativeCampaign_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "NarrativeChapter" (
  "id" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "position" INTEGER NOT NULL DEFAULT 0,
  "published" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "NarrativeChapter_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "NarrativeChapter_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "NarrativeCampaign"("eventId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "NarrativeChapter_eventId_position_idx" ON "NarrativeChapter"("eventId", "position");

CREATE TABLE "NarrativeGeneral" (
  "id" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "registrationId" TEXT,
  "name" TEXT NOT NULL,
  "faction" TEXT,
  "imageUrl" TEXT,
  "background" TEXT,
  "evolution" TEXT,
  "mapX" DOUBLE PRECISION,
  "mapY" DOUBLE PRECISION,
  CONSTRAINT "NarrativeGeneral_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "NarrativeGeneral_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "NarrativeCampaign"("eventId") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "NarrativeGeneral_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "EventRegistration"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "NarrativeGeneral_eventId_idx" ON "NarrativeGeneral"("eventId");
