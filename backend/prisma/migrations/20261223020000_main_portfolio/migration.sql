ALTER TABLE "portfolios" ADD COLUMN "isMain" BOOLEAN NOT NULL DEFAULT false;

UPDATE "portfolios"
SET "isMain" = true
WHERE "id" IN (
  SELECT DISTINCT ON ("userId") "id"
  FROM "portfolios"
  ORDER BY "userId", "createdAt" ASC, "id" ASC
);

CREATE UNIQUE INDEX "portfolios_one_main_per_user" ON "portfolios" ("userId") WHERE "isMain";
