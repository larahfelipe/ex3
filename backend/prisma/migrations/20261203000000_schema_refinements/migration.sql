-- Schema refinements for fixed-income specifications, economic series sync metadata, goal expected return, income receipts, and budget negative rollover control.

ALTER TYPE "FinanceRecordType" ADD VALUE 'INCOME_ENTRY';
ALTER TYPE "FinanceRecordType" ADD VALUE 'RECURRING_INCOME';

ALTER TYPE "FinanceEventType" ADD VALUE 'RECEIPT_RECORDED';
ALTER TYPE "FinanceEventType" ADD VALUE 'RECEIPT_VOIDED';

-- Drop index covered by the leading (series, date) prefix of economic_series_points_series_date_source_key
DROP INDEX "economic_series_points_series_date_idx";

CREATE TABLE "economic_series_sync" (
    "series" "EconomicIndex" NOT NULL,
    "source" TEXT NOT NULL,
    "fetchedThrough" DATE NOT NULL,
    "checkedAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "economic_series_sync_pkey" PRIMARY KEY ("series")
);

ALTER TABLE "fixed_income_specs"
  ADD COLUMN "applicationDate" DATE;

ALTER TABLE "fixed_income_specs"
  DROP CONSTRAINT "fixed_income_specs_rate_check",
  DROP CONSTRAINT "fixed_income_specs_maturity_check";

UPDATE "fixed_income_specs"
  SET "rate" = CASE WHEN "indexer" = 'CDI_PERCENT' THEN 100 ELSE 0.01 END
  WHERE "rate" <= 0;

UPDATE "fixed_income_specs"
  SET "maturityDate" = NULL
  WHERE "maturityDate" IS NOT NULL AND "maturityDate" <= "issueDate";

-- Contracted fixed-income rate must be strictly positive, maturity strictly after issue date, and optional applicationDate on or after issue date
ALTER TABLE "fixed_income_specs"
  ADD CONSTRAINT "fixed_income_specs_rate_check" CHECK ("rate" > 0),
  ADD CONSTRAINT "fixed_income_specs_maturity_check" CHECK ("maturityDate" IS NULL OR "maturityDate" > "issueDate"),
  ADD CONSTRAINT "fixed_income_specs_application_check" CHECK ("applicationDate" IS NULL OR "applicationDate" >= "issueDate");

ALTER TABLE "portfolio_goals"
  ADD COLUMN "expectedAnnualReturn" DECIMAL(38,18);

-- Optional expected annual return rate stored as a decimal fraction in [0, 10] (0% to 1000% p.a.)
ALTER TABLE "portfolio_goals"
  ADD CONSTRAINT "portfolio_goals_expectedAnnualReturn_check" CHECK ("expectedAnnualReturn" IS NULL OR ("expectedAnnualReturn" >= 0 AND "expectedAnnualReturn" <= 10));

CREATE TABLE "income_receipts" (
    "id" TEXT NOT NULL,
    "amount" DECIMAL(38,18) NOT NULL,
    "receivedOn" DATE NOT NULL,
    "notes" TEXT,
    "voidedAt" TIMESTAMP(3),
    "incomeEntryId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "income_receipts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "income_receipts_incomeEntryId_idx" ON "income_receipts"("incomeEntryId");
CREATE INDEX "income_receipts_userId_receivedOn_idx" ON "income_receipts"("userId", "receivedOn");

-- Each individual receipt must record a strictly positive monetary amount
ALTER TABLE "income_receipts"
  ADD CONSTRAINT "income_receipts_amount_check" CHECK ("amount" > 0);

-- Backfill existing partial or full receipts recorded before income_receipts existed
INSERT INTO "income_receipts" ("id", "amount", "receivedOn", "incomeEntryId", "userId", "createdAt", "updatedAt")
SELECT
    md5("id" || ':backfill')::uuid::text,
    "receivedAmount",
    COALESCE("receivedOn", "expectedDate"),
    "id",
    "userId",
    "updatedAt",
    "updatedAt"
FROM "income_entries"
WHERE "receivedAmount" > 0;

ALTER TABLE "category_budgets"
  ADD COLUMN "rolloverNegative" BOOLEAN NOT NULL DEFAULT true;
