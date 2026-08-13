ALTER TABLE "submissions" ADD COLUMN "idempotencyKey" TEXT;

CREATE UNIQUE INDEX "submissions_userId_widgetId_idempotencyKey_key"
ON "submissions"("userId", "widgetId", "idempotencyKey");
