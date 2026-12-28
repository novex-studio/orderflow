ALTER TABLE "Customer"
ADD COLUMN IF NOT EXISTS "telegramUserId" TEXT;

ALTER TABLE "Customer"
ADD COLUMN IF NOT EXISTS "telegramUsername" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Customer_organizationId_telegramUserId_key"
ON "Customer" ("organizationId", "telegramUserId");
