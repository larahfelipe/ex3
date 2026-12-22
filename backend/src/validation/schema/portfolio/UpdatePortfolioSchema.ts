import { z } from 'zod';

import { PortfolioScopeSchema } from '../PortfolioScopeSchema';
import {
  PortfolioBaseCurrencySchema,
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
  includeInConsolidated: z.boolean().optional()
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
      includeInConsolidated
    }) =>
      [
        name,
        baseCurrency,
        description,
        color,
        hideClosedPositions,
        includeInConsolidated
      ].some((change) => change !== undefined),
    'At least one portfolio attribute must be provided'
  );
