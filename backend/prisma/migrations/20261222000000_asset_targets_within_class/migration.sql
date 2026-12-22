-- An asset target becomes the asset's share of its class instead of its share of
-- the whole portfolio. Each portfolio's targets are rescaled within each class
-- (by the instrument's current type) so that they add up to exactly 1 there,
-- keeping their proportions: share / class sum, quantized to 0.0001 with the
-- leftover units going to the largest remainders (ties by instrument id).
-- A tolerance is rescaled the same way and capped at 1.
WITH "scoped" AS (
  SELECT
    t."portfolioId",
    t."instrumentId",
    t."share",
    t."tolerance",
    SUM(t."share") OVER (PARTITION BY t."portfolioId", i."type") AS "classSum",
    i."type"
  FROM "asset_allocation_targets" t
  JOIN "instruments" i ON i."id" = t."instrumentId"
), "floored" AS (
  SELECT
    *,
    floor("share" * 10000 / "classSum") AS "units",
    "share" * 10000 / "classSum" - floor("share" * 10000 / "classSum") AS "remainder"
  FROM "scoped"
), "ranked" AS (
  SELECT
    *,
    10000 - SUM("units") OVER (PARTITION BY "portfolioId", "type") AS "leftover",
    ROW_NUMBER() OVER (
      PARTITION BY "portfolioId", "type"
      ORDER BY "remainder" DESC, "instrumentId"
    ) AS "rank"
  FROM "floored"
)
UPDATE "asset_allocation_targets" t
SET
  "share" = (r."units" + CASE WHEN r."rank" <= r."leftover" THEN 1 ELSE 0 END) / 10000,
  "tolerance" = CASE
    WHEN r."tolerance" IS NULL THEN NULL
    ELSE LEAST(1, round(r."tolerance" / r."classSum", 4))
  END,
  "updatedAt" = CURRENT_TIMESTAMP
FROM "ranked" r
WHERE t."portfolioId" = r."portfolioId"
  AND t."instrumentId" = r."instrumentId"
  AND r."classSum" <> 1;
