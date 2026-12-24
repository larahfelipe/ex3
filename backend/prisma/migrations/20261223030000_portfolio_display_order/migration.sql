ALTER TABLE "portfolios" ADD COLUMN "displayOrder" INTEGER NOT NULL DEFAULT 0;

UPDATE "portfolios" AS "p"
SET "displayOrder" = "ranked"."place"
FROM (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "userId" ORDER BY "createdAt" ASC, "id" ASC) - 1 AS "place"
  FROM "portfolios"
) AS "ranked"
WHERE "p"."id" = "ranked"."id";
