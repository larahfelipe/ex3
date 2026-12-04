import { z } from 'zod';

import { positiveDecimalSchema } from '../DecimalSchema';
import { PortfolioScopeSchema } from '../PortfolioScopeSchema';

export const GetAllocationContributionSchema = z.object({
  ...PortfolioScopeSchema.shape,
  amount: positiveDecimalSchema('Amount'),
  scope: z.enum(['type', 'asset']).default('type')
});
