BEGIN;
-- CreateEnum
CREATE TYPE "KeyState" AS ENUM ('available', 'held', 'due', 'external', 'lost', 'notified', 'replaced', 'retired', 'review');

-- CreateTable
CREATE TABLE "ClubKey" (
    "id" SERIAL NOT NULL,
    "reference" TEXT NOT NULL,
    "state" "KeyState" NOT NULL,
    "holderId" INTEGER,
    "external" TEXT,
    "since" DATE,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ClubKey_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KeyMovement" (
    "id" SERIAL NOT NULL,
    "requestId" TEXT NOT NULL,
    "keyId" INTEGER,
    "actorId" INTEGER NOT NULL,
    "userId" INTEGER,
    "action" TEXT NOT NULL,
    "reference" TEXT,
    "state" "KeyState",
    "external" TEXT,
    "effective" DATE,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT,

    CONSTRAINT "KeyMovement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ClubKey_reference_key" ON "ClubKey"("reference");

-- CreateIndex
CREATE INDEX "ClubKey_holderId_idx" ON "ClubKey"("holderId");

-- CreateIndex
CREATE UNIQUE INDEX "KeyMovement_requestId_key" ON "KeyMovement"("requestId");

-- CreateIndex
CREATE INDEX "KeyMovement_userId_id_idx" ON "KeyMovement"("userId", "id");

-- CreateIndex
CREATE INDEX "KeyMovement_keyId_id_idx" ON "KeyMovement"("keyId", "id");

-- AddForeignKey
ALTER TABLE "ClubKey" ADD CONSTRAINT "ClubKey_holderId_fkey" FOREIGN KEY ("holderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KeyMovement" ADD CONSTRAINT "KeyMovement_keyId_fkey" FOREIGN KEY ("keyId") REFERENCES "ClubKey"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KeyMovement" ADD CONSTRAINT "KeyMovement_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KeyMovement" ADD CONSTRAINT "KeyMovement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ClubKey" ADD CONSTRAINT "ClubKey_custody" CHECK (
  ("holderId" IS NULL OR "external" IS NULL) AND
  CASE
    WHEN "state" IN ('held','due') THEN "holderId" IS NOT NULL
    WHEN "state" = 'external' THEN "external" IS NOT NULL
    WHEN "state" IN ('lost','notified','replaced') THEN TRUE
    ELSE "holderId" IS NULL AND "external" IS NULL AND "since" IS NULL
  END
);
COMMIT;
