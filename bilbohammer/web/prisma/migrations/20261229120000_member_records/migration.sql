CREATE TABLE "MemberRecord" (
  "userId" INTEGER PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "memberNumber" INTEGER UNIQUE CHECK ("memberNumber" > 0),
  "firstName" TEXT NOT NULL,
  "lastName" TEXT NOT NULL,
  "contactEmail" TEXT
);

CREATE TABLE "PasswordActivation" (
  "userId" INTEGER PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "digest" TEXT NOT NULL UNIQUE,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "email" TEXT NOT NULL
);
