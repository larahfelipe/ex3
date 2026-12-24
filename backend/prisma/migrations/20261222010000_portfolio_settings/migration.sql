-- Per-portfolio settings: an optional description and colour, whether the
-- positions without units are listed, and whether the portfolio counts in the
-- consolidated view and the net worth. Existing portfolios keep today's
-- behaviour: closed positions listed and every portfolio consolidated.
ALTER TABLE "portfolios"
  ADD COLUMN "description" TEXT,
  ADD COLUMN "color" TEXT,
  ADD COLUMN "hideClosedPositions" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "includeInConsolidated" BOOLEAN NOT NULL DEFAULT true,
  ADD CONSTRAINT "portfolios_description_check" CHECK ("description" IS NULL OR char_length("description") BETWEEN 1 AND 280),
  ADD CONSTRAINT "portfolios_color_check" CHECK ("color" IS NULL OR "color" IN ('orange', 'sky', 'emerald', 'violet', 'amber', 'rose', 'teal', 'indigo', 'lime', 'fuchsia'));
