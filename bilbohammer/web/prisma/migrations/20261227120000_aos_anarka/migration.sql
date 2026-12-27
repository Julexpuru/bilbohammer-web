BEGIN;
ALTER TABLE "CompetitiveMatch" ADD COLUMN "directWtc" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CompetitiveMatchReport" ADD COLUMN "directWtc" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CompetitiveMatchPlayer" ADD COLUMN "fullyPainted" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CompetitiveMatchReportPlayer" ADD COLUMN "fullyPainted" BOOLEAN NOT NULL DEFAULT false;

UPDATE "Event" SET "format" = 'AOS_ANARKA_26_27'
WHERE "id" = 'cmvfj9gdl00hule3spp763bvf' AND "type" = 'LEAGUE';

UPDATE "CompetitiveMatchPlayer" p SET "fullyPainted" = true
FROM "CompetitiveMatch" m
WHERE p."matchId" = m."id" AND m."eventId" = 'cmvfj9gdl00hule3spp763bvf';

UPDATE "CompetitiveMatchReportPlayer" p SET "fullyPainted" = true
FROM "CompetitiveMatchReport" r
WHERE p."reportId" = r."id" AND r."eventId" = 'cmvfj9gdl00hule3spp763bvf';
COMMIT;
