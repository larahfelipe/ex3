ALTER TYPE "CardBrand" ADD VALUE 'ELO';
ALTER TYPE "CardBrand" ADD VALUE 'AMEX';
ALTER TYPE "CardBrand" ADD VALUE 'HIPERCARD';

CREATE TYPE "PortfolioGoalKind" AS ENUM ('NET_VALUE', 'MONTHLY_INCOME');
CREATE TYPE "EconomicIndex" AS ENUM ('CDI', 'SELIC', 'IPCA');
CREATE TYPE "FixedIncomeIndex" AS ENUM ('PREFIXED', 'CDI_PERCENT', 'CDI_PLUS', 'IPCA_PLUS', 'SELIC_PLUS');
CREATE TYPE "IncomeCategory" AS ENUM ('SALARY', 'FREELANCE', 'BUSINESS', 'RENTAL', 'INVESTMENT_WITHDRAWAL', 'GIFT', 'REFUND', 'OTHER');

ALTER TABLE "users" ADD COLUMN "theme" TEXT;

ALTER TABLE "allocation_targets" ADD COLUMN "tolerance" DECIMAL(38,18);

-- Tolerance band is an optional fraction above 0 and at most 1 in 0.0001 steps (0.01 percentage point)
ALTER TABLE "allocation_targets"
  ADD CONSTRAINT "allocation_targets_tolerance_check" CHECK ("tolerance" IS NULL OR ("tolerance" > 0 AND "tolerance" <= 1 AND "tolerance" = round("tolerance", 4)));

ALTER TABLE "credit_cards"
  ADD COLUMN "creditLimit" DECIMAL(38,18),
  ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'BRL';

-- Credit limit is strictly positive when provided; currency must be an uppercase ISO 4217 3-letter code
ALTER TABLE "credit_cards"
  ADD CONSTRAINT "credit_cards_creditLimit_check" CHECK ("creditLimit" IS NULL OR "creditLimit" > 0),
  ADD CONSTRAINT "credit_cards_currency_check" CHECK ("currency" ~ '^[A-Z]{3}$');

CREATE TABLE "asset_allocation_targets" (
    "portfolioId" TEXT NOT NULL,
    "instrumentId" TEXT NOT NULL,
    "share" DECIMAL(38,18) NOT NULL,
    "tolerance" DECIMAL(38,18),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "asset_allocation_targets_pkey" PRIMARY KEY ("portfolioId","instrumentId")
);

CREATE INDEX "asset_allocation_targets_instrumentId_idx" ON "asset_allocation_targets"("instrumentId");

-- Target share and optional tolerance are fractions in (0, 1] quantized to 0.0001
ALTER TABLE "asset_allocation_targets"
  ADD CONSTRAINT "asset_allocation_targets_share_check" CHECK ("share" > 0 AND "share" <= 1 AND "share" = round("share", 4)),
  ADD CONSTRAINT "asset_allocation_targets_tolerance_check" CHECK ("tolerance" IS NULL OR ("tolerance" > 0 AND "tolerance" <= 1 AND "tolerance" = round("tolerance", 4)));

CREATE TABLE "portfolio_goals" (
    "id" TEXT NOT NULL,
    "portfolioId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "PortfolioGoalKind" NOT NULL,
    "targetAmount" DECIMAL(38,18) NOT NULL,
    "currency" TEXT NOT NULL,
    "targetDate" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "portfolio_goals_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "portfolio_goals_portfolioId_idx" ON "portfolio_goals"("portfolioId");

-- Goal target amount must be positive and currency must be an ISO 4217 3-letter code
ALTER TABLE "portfolio_goals"
  ADD CONSTRAINT "portfolio_goals_targetAmount_check" CHECK ("targetAmount" > 0),
  ADD CONSTRAINT "portfolio_goals_currency_check" CHECK ("currency" ~ '^[A-Z]{3}$');

CREATE TABLE "economic_series_points" (
    "id" TEXT NOT NULL,
    "series" "EconomicIndex" NOT NULL,
    "date" DATE NOT NULL,
    "value" DECIMAL(38,18) NOT NULL,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "economic_series_points_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "economic_series_points_series_date_source_key" ON "economic_series_points"("series", "date", "source");
CREATE INDEX "economic_series_points_series_date_idx" ON "economic_series_points"("series", "date");

CREATE TABLE "fixed_income_specs" (
    "instrumentId" TEXT NOT NULL,
    "indexer" "FixedIncomeIndex" NOT NULL,
    "rate" DECIMAL(38,18) NOT NULL,
    "issueDate" DATE NOT NULL,
    "maturityDate" DATE,
    "liquidity" TEXT,
    "isTaxExempt" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fixed_income_specs_pkey" PRIMARY KEY ("instrumentId")
);

-- Fixed-income contracted rate cannot be negative and maturity cannot precede issue date
ALTER TABLE "fixed_income_specs"
  ADD CONSTRAINT "fixed_income_specs_rate_check" CHECK ("rate" >= 0),
  ADD CONSTRAINT "fixed_income_specs_maturity_check" CHECK ("maturityDate" IS NULL OR "maturityDate" >= "issueDate");

CREATE TABLE "instrument_aliases" (
    "id" TEXT NOT NULL,
    "oldSymbol" TEXT NOT NULL,
    "instrumentId" TEXT NOT NULL,
    "userId" TEXT,
    "effectiveAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "instrument_aliases_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "instrument_aliases_userId_oldSymbol_instrumentId_key" ON "instrument_aliases" ("userId", "oldSymbol", "instrumentId") NULLS NOT DISTINCT;
CREATE INDEX "instrument_aliases_instrumentId_idx" ON "instrument_aliases"("instrumentId");
CREATE INDEX "instrument_aliases_userId_oldSymbol_idx" ON "instrument_aliases"("userId", "oldSymbol");

CREATE TABLE "income_entries" (
    "id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "IncomeCategory" NOT NULL,
    "subcategory" TEXT,
    "amount" DECIMAL(38,18) NOT NULL,
    "currency" TEXT NOT NULL,
    "expectedDate" DATE NOT NULL,
    "receivedAmount" DECIMAL(38,18) NOT NULL DEFAULT 0,
    "receivedOn" DATE,
    "account" TEXT,
    "notes" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "recurringIncomeId" TEXT,
    "occurrenceDate" DATE,
    "isCustomized" BOOLEAN NOT NULL DEFAULT false,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "income_entries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "income_entries_recurringIncomeId_occurrenceDate_key" ON "income_entries"("recurringIncomeId", "occurrenceDate");
CREATE INDEX "income_entries_userId_expectedDate_idx" ON "income_entries"("userId", "expectedDate");

-- Income amount is strictly positive, received amount stays within [0, amount], and currency is ISO 4217
ALTER TABLE "income_entries"
  ADD CONSTRAINT "income_entries_amount_check" CHECK ("amount" > 0),
  ADD CONSTRAINT "income_entries_receivedAmount_check" CHECK ("receivedAmount" >= 0 AND "receivedAmount" <= "amount"),
  ADD CONSTRAINT "income_entries_currency_check" CHECK ("currency" ~ '^[A-Z]{3}$');

CREATE TABLE "recurring_incomes" (
    "id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "IncomeCategory" NOT NULL,
    "subcategory" TEXT,
    "amount" DECIMAL(38,18) NOT NULL,
    "isVariable" BOOLEAN NOT NULL DEFAULT false,
    "currency" TEXT NOT NULL,
    "frequency" "RecurrenceFrequency" NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE,
    "account" TEXT,
    "notes" TEXT,
    "generatedThrough" DATE NOT NULL,
    "cancelledAt" TIMESTAMP(3),
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recurring_incomes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "recurring_incomes_userId_idx" ON "recurring_incomes"("userId");

-- Recurring income amount must be positive, currency ISO 4217, and endDate not before startDate
ALTER TABLE "recurring_incomes"
  ADD CONSTRAINT "recurring_incomes_amount_check" CHECK ("amount" > 0),
  ADD CONSTRAINT "recurring_incomes_currency_check" CHECK ("currency" ~ '^[A-Z]{3}$'),
  ADD CONSTRAINT "recurring_incomes_dates_check" CHECK ("endDate" IS NULL OR "endDate" >= "startDate");

CREATE TABLE "category_budgets" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "category" "ExpenseCategory" NOT NULL,
    "currency" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "amount" DECIMAL(38,18) NOT NULL,
    "rollover" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "category_budgets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "category_budgets_userId_category_currency_month_key" ON "category_budgets"("userId", "category", "currency", "month");
CREATE INDEX "category_budgets_userId_month_idx" ON "category_budgets"("userId", "month");

-- Budget limit must be positive, currency ISO 4217, and month formatted as YYYY-MM
ALTER TABLE "category_budgets"
  ADD CONSTRAINT "category_budgets_amount_check" CHECK ("amount" > 0),
  ADD CONSTRAINT "category_budgets_currency_check" CHECK ("currency" ~ '^[A-Z]{3}$'),
  ADD CONSTRAINT "category_budgets_month_check" CHECK ("month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');
