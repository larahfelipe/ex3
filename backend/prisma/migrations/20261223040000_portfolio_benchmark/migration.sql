ALTER TABLE "portfolios"
  ADD COLUMN "benchmark" TEXT,
  ADD CONSTRAINT "portfolios_benchmark_check" CHECK ("benchmark" IS NULL OR char_length("benchmark") BETWEEN 1 AND 16);
