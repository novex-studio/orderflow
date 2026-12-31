ALTER TABLE "OrderEvent"
ADD COLUMN IF NOT EXISTS "telegramUpdateId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "OrderEvent_telegramUpdateId_key"
ON "OrderEvent" ("telegramUpdateId");
