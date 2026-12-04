-- The target allocation of a portfolio: the share of its value each asset class should hold. Adds one table: no existing row changes.

-- CreateTable
CREATE TABLE "allocation_targets" (
    "portfolioId" TEXT NOT NULL,
    "type" "InstrumentType" NOT NULL,
    "share" DECIMAL(38,18) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "allocation_targets_pkey" PRIMARY KEY ("portfolioId","type")
);


-- A target is a fraction above 0 and at most 1, in steps of 0.0001 (a hundredth of a percentage point); that a plan's targets add up to 1 is checked by the application, which replaces a plan as a whole
ALTER TABLE "allocation_targets"
  ADD CONSTRAINT "allocation_targets_share_check" CHECK ("share" > 0 AND "share" <= 1 AND "share" = round("share", 4));
