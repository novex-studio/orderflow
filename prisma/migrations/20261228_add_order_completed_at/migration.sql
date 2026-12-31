ALTER TABLE "Order"
ADD COLUMN IF NOT EXISTS "completedAt" TIMESTAMP(3);

-- Preserve historical completed orders with the best available timestamp.
-- New completions are timestamped exactly by the status transition action.
UPDATE "Order"
SET "completedAt" = "updatedAt"
WHERE "status" = 'COMPLETED' AND "completedAt" IS NULL;

CREATE INDEX IF NOT EXISTS "Order_organizationId_status_completedAt_idx"
ON "Order" ("organizationId", "status", "completedAt");
