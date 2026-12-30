-- CreateTable
CREATE TABLE "public"."BloodBowlLeague" (
    "eventId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "state" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BloodBowlLeague_pkey" PRIMARY KEY ("eventId")
);

-- CreateTable
CREATE TABLE "public"."BloodBowlChange" (
    "eventId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "actorId" INTEGER,
    "action" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BloodBowlChange_pkey" PRIMARY KEY ("eventId","revision")
);

-- CreateIndex
CREATE INDEX "BloodBowlChange_actorId_idx" ON "public"."BloodBowlChange"("actorId");

-- AddForeignKey
ALTER TABLE "public"."BloodBowlLeague" ADD CONSTRAINT "BloodBowlLeague_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "public"."Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BloodBowlChange" ADD CONSTRAINT "BloodBowlChange_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "public"."BloodBowlLeague"("eventId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."BloodBowlChange" ADD CONSTRAINT "BloodBowlChange_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
