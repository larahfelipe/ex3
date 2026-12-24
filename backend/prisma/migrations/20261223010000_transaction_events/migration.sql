-- CreateEnum
CREATE TYPE "TransactionEventType" AS ENUM ('CREATED', 'UPDATED', 'DELETED', 'IMPORTED', 'IMPORT_UNDONE');

-- CreateTable
CREATE TABLE "transaction_events" (
    "id" TEXT NOT NULL,
    "sequence" BIGSERIAL NOT NULL,
    "type" "TransactionEventType" NOT NULL,
    "transactionId" TEXT,
    "snapshot" JSONB,
    "changes" JSONB,
    "transactionCount" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "portfolioId" TEXT NOT NULL,
    "instrumentId" TEXT NOT NULL,
    "importId" TEXT,

    CONSTRAINT "transaction_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "transaction_events_sequence_key" ON "transaction_events"("sequence");

-- CreateIndex
CREATE INDEX "transaction_events_portfolioId_instrumentId_sequence_idx" ON "transaction_events"("portfolioId", "instrumentId", "sequence");

-- CreateIndex
CREATE INDEX "transaction_events_instrumentId_idx" ON "transaction_events"("instrumentId");

-- CreateIndex
CREATE INDEX "transaction_events_importId_idx" ON "transaction_events"("importId");

-- AddForeignKey
ALTER TABLE "transaction_events" ADD CONSTRAINT "transaction_events_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES "portfolios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_events" ADD CONSTRAINT "transaction_events_instrumentId_fkey" FOREIGN KEY ("instrumentId") REFERENCES "instruments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_events" ADD CONSTRAINT "transaction_events_importId_fkey" FOREIGN KEY ("importId") REFERENCES "transaction_imports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- AddCheckConstraint
ALTER TABLE "transaction_events" ADD CONSTRAINT "transaction_events_shape_check" CHECK (
  (
    "type" IN ('CREATED', 'UPDATED', 'DELETED')
    AND "transactionId" IS NOT NULL
    AND jsonb_typeof("snapshot") = 'object'
    AND CASE
      WHEN "type" = 'UPDATED' THEN jsonb_typeof("changes") = 'object' AND "changes" <> '{}'::jsonb
      ELSE "changes" IS NULL
    END
    AND "importId" IS NULL
    AND "transactionCount" IS NULL
  )
  OR (
    "type" IN ('IMPORTED', 'IMPORT_UNDONE')
    AND "importId" IS NOT NULL
    AND "transactionCount" > 0
    AND "transactionId" IS NULL
    AND "snapshot" IS NULL
    AND "changes" IS NULL
  )
);
