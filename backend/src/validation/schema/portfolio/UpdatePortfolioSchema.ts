import { z } from 'zod';

import { PortfolioScopeSchema } from '../PortfolioScopeSchema';
import {
  PortfolioBaseCurrencySchema,
  PortfolioBenchmarkSchema,
  PortfolioColorSchema,
  PortfolioDescriptionSchema,
  PortfolioNameSchema
} from './CreatePortfolioSchema';

const PortfolioChangesSchema = z.object({
  name: PortfolioNameSchema.optional(),
  baseCurrency: PortfolioBaseCurrencySchema.optional(),
  description: PortfolioDescriptionSchema.optional(),
  color: PortfolioColorSchema.optional(),
  hideClosedPositions: z.boolean().optional(),
  includeInConsolidated: z.boolean().optional(),
  benchmark: PortfolioBenchmarkSchema.optional(),
  isMain: z
    .literal(
      true,
      'A portfolio stops being the main one only when another one becomes it'
    )
    .optional()
});

export const UpdatePortfolioSchema = z
  .object({
    ...PortfolioScopeSchema.shape,
    ...PortfolioChangesSchema.shape
  })
  .refine(
    ({
      name,
      baseCurrency,
      description,
      color,
      hideClosedPositions,
      includeInConsolidated,
      benchmark,
      isMain
    }) =>
      [
        name,
        baseCurrency,
        description,
        color,
        hideClosedPositions,
        includeInConsolidated,
        benchmark,
        isMain
      ].some((change) => change !== undefined),
    'At least one portfolio attribute must be provided'
  );
