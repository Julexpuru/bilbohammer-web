ALTER TABLE "NarrativeCampaign" ADD COLUMN "mapData" JSONB,
ADD COLUMN "mapRevision" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "NarrativeMapSnapshot" (
  "id" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "chapterId" TEXT,
  "title" TEXT NOT NULL,
  "state" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "NarrativeMapSnapshot_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "NarrativeMapSnapshot_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "NarrativeCampaign"("eventId") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "NarrativeMapSnapshot_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "NarrativeChapter"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "NarrativeMapSnapshot_eventId_createdAt_idx" ON "NarrativeMapSnapshot"("eventId", "createdAt");
